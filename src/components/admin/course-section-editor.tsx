"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, FileText, ImageIcon, Link2, Plus, Trash2, Video } from "lucide-react";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { inputClasses } from "@/components/ui/field";
import { courseBuilder } from "@/content/course-builder";
import {
  courseBuilderLimits,
  courseUploadRules,
  newItemId,
  normaliseBlockOrder,
  sectionKinds,
  type CourseUploadKind,
  type ItemType,
  type SectionInput,
} from "@/lib/course-sections";
import { cn } from "@/lib/cn";
import { uploadToCourse } from "./course-upload";
import { RichTextEditor } from "./rich-text-editor";

const t = courseBuilder.section;

/** A tab being edited: the saved shape plus a stable key for React. */
export type SectionDraft = SectionInput & { uid: string };

/** A hidden file picker, opened by a button through its ref. */
function HiddenFile({
  inputRef,
  kind,
  multiple,
  label,
  onFiles,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  kind: CourseUploadKind;
  multiple: boolean;
  label: string;
  onFiles: (files: FileList | null) => void;
}) {
  return (
    <input
      ref={inputRef}
      type="file"
      multiple={multiple}
      accept={courseUploadRules[kind].accept}
      aria-label={label}
      className="sr-only"
      tabIndex={-1}
      onChange={(event) => {
        onFiles(event.target.files);
        event.target.value = "";
      }}
    />
  );
}

const itemIcon: Record<ItemType, typeof FileText> = {
  document: FileText,
  video: Video,
  link: Link2,
  photo: ImageIcon,
};

type Props = {
  section: SectionDraft;
  error?: string;
  onChange: (patch: Partial<SectionInput>) => void;
};

export function CourseSectionEditor({ section, error, onChange }: Props) {
  const base = useId();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const documentInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const mediaInput = useRef<HTMLInputElement>(null);

  // The newest section, for uploads that finish after the user kept typing.
  const latest = useRef(section);
  useEffect(() => {
    latest.current = section;
  });

  async function upload(kind: CourseUploadKind, files: FileList | null): Promise<{ name: string; href: string }[]> {
    if (!files?.length) return [];
    setBusy(true);
    setMessage(null);
    const done: { name: string; href: string }[] = [];
    for (const file of Array.from(files)) {
      const result = await uploadToCourse(kind, file, courseBuilder.upload.failed);
      if (result.ok) done.push(result.file);
      else setMessage(`${file.name}: ${result.message}`);
    }
    setBusy(false);
    return done;
  }

  async function addUploaded(type: ItemType, kind: CourseUploadKind, files: FileList | null) {
    const uploaded = await upload(kind, files);
    if (uploaded.length === 0) return;
    const room = courseBuilderLimits.items - latest.current.items.length;
    const added = uploaded.slice(0, Math.max(0, room)).map((file) => ({ id: newItemId(), type, label: file.name, src: file.href }));
    onChange({ items: [...latest.current.items, ...added] });
  }

  const addLinkItem = () => {
    if (section.items.length >= courseBuilderLimits.items) return;
    onChange({ items: [...section.items, { id: newItemId(), type: "link", label: "", src: "https://" }] });
  };
  const patchItem = (id: string, patch: { label?: string; src?: string }) =>
    onChange({ items: section.items.map((item) => (item.id === id ? { ...item, ...patch } : item)) });
  const removeItem = (id: string) =>
    onChange({
      items: section.items.filter((item) => item.id !== id),
      buttons: section.buttons.filter((button) => button.itemId !== id),
    });

  const order = normaliseBlockOrder(section.layout);
  const moveBlock = (index: number, by: -1 | 1) => {
    const next = [...order];
    const target = index + by;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target]!, next[index]!];
    onChange({ layout: next });
  };

  return (
    <div className="flex flex-col gap-5" data-section-uid={section.uid}>
      {error && <FormAlert tone="error">{error}</FormAlert>}
      {message && <FormAlert tone="error">{message}</FormAlert>}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${base}-kind`} className="text-xs font-extrabold text-ink">
            {t.heading}
          </label>
          <select
            id={`${base}-kind`}
            value={section.kind}
            onChange={(event) => onChange({ kind: event.target.value as SectionInput["kind"] })}
            className={cn(inputClasses, "cursor-pointer")}
          >
            {sectionKinds.map((kind) => (
              <option key={kind} value={kind}>
                {t.kinds[kind]}
              </option>
            ))}
          </select>
          <p className="text-small text-muted">{t.headingHelp}</p>
        </div>
        <div className="flex flex-col justify-end gap-1.5">
          <button
            type="button"
            role="switch"
            aria-checked={section.active}
            onClick={() => onChange({ active: !section.active })}
            className={cn(
              "inline-flex min-h-11 w-fit items-center gap-2 rounded-full border px-4 text-sm font-extrabold",
              section.active ? "border-brand bg-brand text-white" : "border-line bg-surface text-muted",
            )}
          >
            <span aria-hidden className={cn("size-2.5 rounded-full", section.active ? "bg-white" : "bg-muted")} />
            {section.active ? t.active : t.inactive}
          </button>
          <p className="text-small text-muted">{t.activeHelp}</p>
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-ink">
            <input
              type="checkbox"
              checked={section.inSidebar}
              onChange={(event) => onChange({ inSidebar: event.target.checked })}
              className="size-5 accent-brand"
            />
            {t.sidebar}
          </label>
          <p className="text-small text-muted">{t.sidebarHelp}</p>
        </div>
        {section.kind === "other" && (
          <Input
            label={t.customName}
            help={t.customNameHelp}
            value={section.customName}
            maxLength={courseBuilderLimits.customName}
            onChange={(event) => onChange({ customName: event.target.value })}
            wrapperClassName="sm:col-span-2"
          />
        )}
      </div>

      <fieldset className="flex flex-col gap-2 rounded-lg border border-line p-4">
        <legend className="px-1 text-xs font-extrabold text-ink">{t.layout}</legend>
        <p className="text-small text-muted">{t.layoutHelp}</p>
        <ol className="flex flex-col gap-2">
          {order.map((block, index) => (
            <li key={block} className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface-alt px-3 py-2">
              <span className="text-sm font-bold text-ink">
                {index + 1}. {t.blocks[block]}
              </span>
              <span className="flex gap-1">
                <Button type="button" variant="link" disabled={index === 0} onClick={() => moveBlock(index, -1)} aria-label={t.blockUp(t.blocks[block])}>
                  <ArrowUp aria-hidden className="size-4" />
                </Button>
                <Button type="button" variant="link" disabled={index === order.length - 1} onClick={() => moveBlock(index, 1)} aria-label={t.blockDown(t.blocks[block])}>
                  <ArrowDown aria-hidden className="size-4" />
                </Button>
              </span>
            </li>
          ))}
        </ol>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${base}-text`} className="text-xs font-extrabold text-ink">
          {t.text}
        </label>
        <RichTextEditor
          id={`${base}-text`}
          label={t.text}
          initialHtml={section.bodyHtml}
          onChange={(html) => onChange({ bodyHtml: html })}
        />
        <p className="text-small text-muted">{t.textHelp}</p>
      </div>

      <fieldset className="flex flex-col gap-3 rounded-lg border border-line p-4">
        <legend className="px-1 text-xs font-extrabold text-ink">{t.media}</legend>
        <div className="flex flex-wrap gap-2">
          {(["none", "image", "video"] as const).map((choice) => {
            const current = section.media?.kind ?? "none";
            return (
              <button
                key={choice}
                type="button"
                aria-pressed={current === choice}
                onClick={() => onChange({ media: choice === "none" ? null : { kind: choice, src: "" } })}
                className={cn(
                  "min-h-11 rounded-full border px-4 text-sm font-bold",
                  current === choice ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink",
                )}
              >
                {choice === "none" ? t.mediaNone : choice === "image" ? t.mediaImage : t.mediaVideo}
              </button>
            );
          })}
        </div>
        {section.media && (
          <div className="flex flex-col gap-3">
            {section.media.src.startsWith("/api/course-files/") && section.media.kind === "image" && (
              // eslint-disable-next-line @next/next/no-img-element -- our own file route
              <img src={section.media.src} alt="" className="max-h-40 w-fit rounded-md border border-line" />
            )}
            {section.media.src.startsWith("/api/course-files/") && section.media.kind === "video" && (
              <video src={section.media.src} controls className="max-h-48 w-fit rounded-md border border-line" />
            )}
            {section.media.kind === "video" && section.media.src !== "" && (
              <div className="flex flex-col gap-1">
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-ink">
                  <input
                    type="checkbox"
                    checked={section.media.autoplay === true}
                    onChange={(event) => onChange({ media: { ...section.media!, autoplay: event.target.checked } })}
                    className="size-5 accent-brand"
                  />
                  {t.autoplay}
                </label>
                <p className="text-small text-muted">{t.autoplayHelp}</p>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="secondary" loading={busy} onClick={() => mediaInput.current?.click()}>
                {t.mediaUpload}
              </Button>
              <HiddenFile inputRef={mediaInput} kind={section.media.kind === "video" ? "video" : "image"} multiple={false} label={t.mediaUpload} onFiles={(files) => {
                const kind = section.media?.kind ?? "image";
                void upload(kind === "video" ? "video" : "image", files).then(([file]) => {
                  if (file) onChange({ media: { kind, src: file.href, autoplay: section.media?.autoplay } });
                });
              }} />
              <Button type="button" variant="link" onClick={() => onChange({ media: null })}>
                {t.mediaRemove}
              </Button>
            </div>
            <Input
              label={`${t.mediaLink}: ${t.mediaLinkLabel}`}
              type="url"
              value={section.media.src.startsWith("/api/") ? "" : section.media.src}
              onChange={(event) => onChange({ media: { ...section.media!, src: event.target.value } })}
            />
          </div>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-3 rounded-lg border border-line p-4">
        <legend className="px-1 text-xs font-extrabold text-ink">{t.attachments}</legend>
        <p className="text-small text-muted">{t.attachmentsHelp}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" loading={busy} onClick={() => documentInput.current?.click()}>
            <FileText aria-hidden className="size-4" /> {t.addDocument}
          </Button>
          <Button type="button" variant="secondary" loading={busy} onClick={() => videoInput.current?.click()}>
            <Video aria-hidden className="size-4" /> {t.addVideo}
          </Button>
          <Button type="button" variant="secondary" loading={busy} onClick={() => photoInput.current?.click()}>
            <ImageIcon aria-hidden className="size-4" /> {t.addPhoto}
          </Button>
          <Button type="button" variant="secondary" onClick={addLinkItem}>
            <Link2 aria-hidden className="size-4" /> {t.addLink}
          </Button>
        </div>
        <HiddenFile inputRef={documentInput} kind="document" multiple label={t.addDocument} onFiles={(files) => void addUploaded("document", "document", files)} />
        <HiddenFile inputRef={videoInput} kind="video" multiple={false} label={t.addVideo} onFiles={(files) => void addUploaded("video", "video", files)} />
        <HiddenFile inputRef={photoInput} kind="image" multiple label={t.addPhoto} onFiles={(files) => void addUploaded("photo", "image", files)} />
        <ul className="flex flex-col gap-3">
          {section.items.map((item) => {
            const Icon = itemIcon[item.type];
            return (
              <li key={item.id} className="grid gap-3 rounded-md border border-line bg-surface-alt p-3 sm:grid-cols-[auto_1fr_auto] sm:items-end">
                <span className="inline-flex items-center gap-1.5 text-small font-bold text-muted">
                  <Icon aria-hidden className="size-4" />
                  {t.itemTypes[item.type]}
                </span>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label={t.itemLabel} value={item.label} maxLength={courseBuilderLimits.label} onChange={(event) => patchItem(item.id, { label: event.target.value })} />
                  {item.type === "link" && (
                    <Input label={t.itemLink} type="url" value={item.src} onChange={(event) => patchItem(item.id, { src: event.target.value })} />
                  )}
                </div>
                <Button type="button" variant="link" onClick={() => removeItem(item.id)} aria-label={`${t.itemRemove}: ${item.label || t.itemTypes[item.type]}`}>
                  <Trash2 aria-hidden className="size-4" /> {t.itemRemove}
                </Button>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <fieldset className="flex flex-col gap-3 rounded-lg border border-line p-4">
        <legend className="px-1 text-xs font-extrabold text-ink">{t.buttons}</legend>
        <p className="text-small text-muted">{t.buttonsHelp}</p>
        <ul className="flex flex-col gap-3">
          {section.buttons.map((button, index) => {
            const patch = (next: Partial<typeof button>) =>
              onChange({ buttons: section.buttons.map((b, i) => (i === index ? { ...b, ...next } : b)) });
            return (
              <li key={index} className="grid gap-3 rounded-md border border-line bg-surface-alt p-3 sm:grid-cols-4 sm:items-end">
                <Input label={t.buttonLabel} value={button.label} maxLength={60} onChange={(event) => patch({ label: event.target.value })} />
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-extrabold text-ink" htmlFor={`${base}-act-${index}`}>{t.buttonAction}</label>
                  <select id={`${base}-act-${index}`} value={button.action} onChange={(event) => patch({ action: event.target.value as typeof button.action })} className={cn(inputClasses, "cursor-pointer")}>
                    <option value="download">{t.buttonActions.download}</option>
                    <option value="preview">{t.buttonActions.preview}</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-extrabold text-ink" htmlFor={`${base}-tgt-${index}`}>{t.buttonTarget}</label>
                  <select id={`${base}-tgt-${index}`} value={button.itemId} onChange={(event) => patch({ itemId: event.target.value })} className={cn(inputClasses, "cursor-pointer")}>
                    {section.items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label || t.itemTypes[item.type]}
                      </option>
                    ))}
                  </select>
                </div>
                <Button type="button" variant="link" onClick={() => onChange({ buttons: section.buttons.filter((_, i) => i !== index) })}>
                  <Trash2 aria-hidden className="size-4" /> {t.buttonRemove}
                </Button>
              </li>
            );
          })}
        </ul>
        {section.items.length === 0 ? (
          <p className="text-small text-muted">{t.noItemsForButton}</p>
        ) : (
          <Button
            type="button"
            variant="secondary"
            className="w-fit"
            disabled={section.buttons.length >= courseBuilderLimits.buttons}
            onClick={() =>
              onChange({
                buttons: [...section.buttons, { label: "", action: "download", itemId: section.items[0]!.id }],
              })
            }
          >
            <Plus aria-hidden className="size-4" /> {t.addButton}
          </Button>
        )}
      </fieldset>
    </div>
  );
}
