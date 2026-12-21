"use client";

import { useActionState, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { inputClasses } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { admin as copy } from "@/content/admin";
import { courseBuilder } from "@/content/course-builder";
import { courses as coursesCopy } from "@/content/courses";
import { cn } from "@/lib/cn";
import {
  badgePresets,
  courseBuilderLimits,
  courseOfferStates,
  keyFromTitle,
  sectionBlocks,
  sectionTitle,
  type SectionInput,
} from "@/lib/course-sections";
import { gstRates } from "@/lib/catalogue";
import { idleForm, type FormState } from "@/server/admin/form";
import { uploadToCourse } from "./course-upload";
import { CourseSectionEditor, type SectionDraft } from "./course-section-editor";
import { PlacementFields } from "./content-fields";
import {
  FormActions,
  FormError,
  FormSection,
  SelectField,
  TextAreaField,
  TextField,
  useFormValues,
  type FieldValues,
} from "./form-fields";

const text = copy.courses;
const sale = coursesCopy.admin;
const form = text.form;
const b = courseBuilder.basic;
const tabsText = courseBuilder.tabs;

export type CourseFormProps = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  initial: FieldValues;
  mode: "new" | "edit";
  /** The tabs already saved (or made from the old course fields). */
  initialSections?: SectionInput[];
};

let draftCounter = 0;
const draft = (section: SectionInput): SectionDraft => ({ ...section, uid: `s${(draftCounter += 1)}` });

const blankSection = (): SectionInput => ({
  kind: "audience",
  customName: "",
  bodyHtml: "",
  media: null,
  active: true,
  inSidebar: false,
  layout: [...sectionBlocks],
  items: [],
  buttons: [],
});

export function CourseForm({ action, initial, mode, initialSections = [] }: CourseFormProps) {
  const [state, formAction, pending] = useActionState(action, idleForm);
  const values = useFormValues(initial, state);
  const [sections, setSections] = useState<SectionDraft[]>(() => initialSections.map(draft));
  const [tab, setTab] = useState("basic");
  const [title, setTitle] = useState(values.text("title"));

  const patchSection = (uid: string, patch: Partial<SectionInput>) =>
    setSections((all) => all.map((section) => (section.uid === uid ? { ...section, ...patch } : section)));
  const addSection = () => {
    const next = draft(blankSection());
    setSections((all) => [...all, next]);
    setTab(next.uid);
  };
  const removeSection = (uid: string) => {
    setSections((all) => all.filter((section) => section.uid !== uid));
    setTab("basic");
  };
  const moveSection = (uid: string, by: -1 | 1) =>
    setSections((all) => {
      const index = all.findIndex((section) => section.uid === uid);
      const target = index + by;
      if (index < 0 || target < 0 || target >= all.length) return all;
      const copyList = [...all];
      [copyList[index], copyList[target]] = [copyList[target]!, copyList[index]!];
      return copyList;
    });

  const sent = JSON.stringify(sections.map((section) => { const { uid, ...rest } = section; void uid; return rest; }));
  const keyPreview = mode === "edit" ? values.text("key") : title.trim() ? keyFromTitle(title) : "";

  return (
    <form action={formAction} noValidate className="mt-6 flex flex-col gap-5">
      <FormError state={state} />
      <input type="hidden" name="sections" value={sent} />
      <Tabs value={tab} onValueChange={setTab}>
        <div className="flex items-end gap-3 border-b border-line">
          <TabsList className="min-w-0 border-b-0">
            <TabsTrigger value="basic">{tabsText.basic}</TabsTrigger>
            {sections.map((section) => (
              <TabsTrigger key={section.uid} value={section.uid}>
                {sectionTitle(section, courseBuilder.section.kinds)}
                {!section.active && <span className="ml-1 text-small font-semibold text-muted">({tabsText.hiddenMark})</span>}
              </TabsTrigger>
            ))}
          </TabsList>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mb-1 shrink-0"
            disabled={sections.length >= courseBuilderLimits.sections}
            onClick={addSection}
          >
            <Plus aria-hidden className="size-4" />
            {tabsText.addTab}
          </Button>
        </div>

        <TabsContent value="basic" forceMount className="mt-5 flex flex-col gap-5 data-[state=inactive]:hidden">
          <FormSection title={form.sections.basics}>
            <TextField
              name="title"
              label={b.title}
              values={values}
              maxLength={160}
              required
              className="sm:col-span-2"
              onChange={(event) => setTitle(event.target.value)}
            />
            <Input
              label={b.key}
              help={mode === "edit" ? copy.common.keyLocked : b.keyAuto}
              value={keyPreview || b.keyPending}
              readOnly
              wrapperClassName="sm:col-span-2"
              className="font-mono"
            />
            <TextAreaField name="body" label={b.body} values={values} maxLength={300} optional className="sm:col-span-2" />
            <TextField name="instructor" label={b.instructor} values={values} maxLength={80} optional />
            <TextField name="duration" label={b.duration} help={b.durationHelp} values={values} maxLength={40} optional />
            <CourseImages
              initialTile={values.text("imageSrc")}
              initialPage={values.text("pageImageSrc")}
              initialSame={values.checked("sameImage")}
              initialShow={values.checked("showPageImage")}
              error={values.error("imageSrc") ?? values.error("pageImageSrc")}
            />
            <SelectField
              name="offerState"
              label={b.state}
              help={b.stateHelp[(values.text("offerState") || "OPEN") as keyof typeof b.stateHelp]}
              values={values}
              required
              options={courseOfferStates.map((value) => ({ value, label: b.stateLabels[value] }))}
            />
            <TextField name="contactNumber" label={b.contact} help={b.contactHelp} values={values} inputMode="tel" maxLength={20} optional />
            <BadgeField initial={values.text("badge")} error={values.error("badge")} />
          </FormSection>

          <FormSection title={sale.sectionTitle}>
            <p className="text-sm text-muted sm:col-span-2">{b.saleHelp}</p>
            <TextField name="price" label={sale.price} help={sale.priceHelp} values={values} inputMode="decimal" optional />
            <SelectField
              name="gstRate"
              label={sale.gstRate}
              values={values}
              options={gstRates.map((rate) => ({ value: String(rate), label: `${rate}%` }))}
            />
            <TextAreaField name="details" label={sale.details} values={values} maxLength={5000} optional className="sm:col-span-2" />
            <TextAreaField
              name="accessDetails"
              label={sale.accessDetails}
              help={sale.accessDetailsHelp}
              values={values}
              maxLength={2000}
              optional
              className="sm:col-span-2"
            />
          </FormSection>

          <FormSection title={b.card} foldable={{ open: false, hint: b.cardHelp }}>
            <TextField name="tag" label={form.tag} help={form.tagHelp} values={values} maxLength={60} optional className="sm:col-span-2" />
            <TextField name="metaLabel" label={form.metaLabel} help={form.metaLabelHelp} values={values} maxLength={40} optional />
            <TextField name="metaValue" label={form.metaValue} help={form.metaValueHelp} values={values} maxLength={80} optional />
            <TextField name="linkLabel" label={copy.common.linkLabel} values={values} maxLength={80} optional />
            <TextField name="linkHref" label={copy.common.linkHref} help={copy.common.linkHrefHelp} values={values} maxLength={200} optional />
            <TextField
              name="videoUrl"
              type="url"
              label={form.videoUrl}
              help={form.videoUrlHelp}
              values={values}
              maxLength={300}
              optional
              className="sm:col-span-2"
            />
          </FormSection>

          <FormSection title={form.sections.placement}>
            <PlacementFields values={values} />
          </FormSection>
        </TabsContent>

        {sections.map((section, index) => (
          <TabsContent key={section.uid} value={section.uid} forceMount className="mt-5 data-[state=inactive]:hidden">
            <div className="flex flex-col gap-5 rounded-xl border border-line bg-surface p-5 shadow-card sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-h3 text-ink">{sectionTitle(section, courseBuilder.section.kinds)}</h2>
                <div className="flex flex-wrap gap-1">
                  <Button type="button" variant="link" disabled={index === 0} onClick={() => moveSection(section.uid, -1)}>
                    <ArrowLeft aria-hidden className="size-4" /> {tabsText.moveLeft}
                  </Button>
                  <Button type="button" variant="link" disabled={index === sections.length - 1} onClick={() => moveSection(section.uid, 1)}>
                    <ArrowRight aria-hidden className="size-4" /> {tabsText.moveRight}
                  </Button>
                  <Button type="button" variant="link" onClick={() => removeSection(section.uid)}>
                    <Trash2 aria-hidden className="size-4" /> {tabsText.removeTab}
                  </Button>
                </div>
              </div>
              <CourseSectionEditor
                section={section}
                error={undefined}
                onChange={(patch) => patchSection(section.uid, patch)}
              />
            </div>
          </TabsContent>
        ))}
      </Tabs>
      {state.status === "error" && state.fieldErrors?.sections && (
        <p role="alert" className="text-sm font-semibold text-danger">{state.fieldErrors.sections}</p>
      )}
      <FormActions submitLabel={mode === "new" ? text.add : copy.common.save} cancelHref="/admin/content/courses" pending={pending} />
    </form>
  );
}

/** One picture: choose a file, preview it and remove it. */
function ImagePicker({ label, help, src, onChange }: { label: string; help: string; src: string; onChange: (src: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  async function choose(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMessage(null);
    const result = await uploadToCourse("image", file, courseBuilder.upload.failed);
    if (result.ok) onChange(result.file.href);
    else setMessage(result.message);
    setBusy(false);
  }
  return (
    <div className="flex flex-col gap-2">
      <span id={id} className="text-xs font-extrabold text-ink">{label}</span>
      {src && (
        // eslint-disable-next-line @next/next/no-img-element -- our own file route
        <img src={src} alt="" className="h-28 w-44 rounded-md border border-line object-cover" />
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" size="sm" loading={busy} onClick={() => input.current?.click()}>
          {courseBuilder.upload.choose}
        </Button>
        {src && (
          <Button type="button" variant="link" onClick={() => onChange("")}>
            {courseBuilder.section.mediaRemove}
          </Button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-labelledby={id}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          void choose(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <p className="text-small text-muted">{help}</p>
      {message && <p role="alert" className="text-small font-semibold text-danger">{message}</p>}
    </div>
  );
}

/**
 * The course card's image and, optionally, the course page's image. Sends
 * "imageSrc", "pageImageSrc", "sameImage" and "showPageImage".
 */
function CourseImages({
  initialTile,
  initialPage,
  initialSame,
  initialShow,
  error,
}: {
  initialTile: string;
  initialPage: string;
  initialSame: boolean;
  initialShow: boolean;
  error?: string;
}) {
  const [tile, setTile] = useState(initialTile);
  const [page, setPage] = useState(initialPage);
  const [same, setSame] = useState(initialSame);
  const [show, setShow] = useState(initialShow);
  const tick = "inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-ink";
  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      <input type="hidden" name="imageSrc" value={tile} />
      <input type="hidden" name="pageImageSrc" value={same ? "" : page} />
      <input type="hidden" name="sameImage" value={same ? "on" : "false"} />
      <input type="hidden" name="showPageImage" value={show ? "on" : "false"} />
      <ImagePicker label={b.image} help={b.imageHelp} src={tile} onChange={setTile} />
      <label className={tick}>
        <input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} className="size-5 accent-brand" />
        {b.showPageImage}
      </label>
      {show && (
        <>
          <label className={tick}>
            <input type="checkbox" checked={same} onChange={(event) => setSame(event.target.checked)} className="size-5 accent-brand" />
            {b.sameImage}
          </label>
          {!same && <ImagePicker label={b.pageImage} help={b.pageImageHelp} src={page} onChange={setPage} />}
        </>
      )}
      {error && <p role="alert" className="text-small font-semibold text-danger">{error}</p>}
    </div>
  );
}

/** A badge from the list, or typed in under "Other"; sent as "badge". */
function BadgeField({ initial, error }: { initial: string; error?: string }) {
  const preset = (badgePresets as readonly string[]).includes(initial);
  const [choice, setChoice] = useState(initial === "" ? "" : preset ? initial : "__other");
  const [custom, setCustom] = useState(preset ? "" : initial);
  const id = useId();
  const value = choice === "__other" ? custom.trim() : choice;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-xs font-extrabold text-ink">{b.badge}</label>
      <input type="hidden" name="badge" value={value} />
      <select id={id} value={choice} onChange={(event) => setChoice(event.target.value)} className={cn(inputClasses, "cursor-pointer")}>
        <option value="">{b.badgeNone}</option>
        {badgePresets.map((badge) => (
          <option key={badge} value={badge}>{badge}</option>
        ))}
        <option value="__other">{b.badgeOther}</option>
      </select>
      {choice === "__other" && (
        <Input label={b.badgeCustom} value={custom} maxLength={40} onChange={(event) => setCustom(event.target.value)} />
      )}
      <p className="text-small text-muted">{b.badgeHelp}</p>
      {error && <p role="alert" className="text-small font-semibold text-danger">{error}</p>}
    </div>
  );
}
