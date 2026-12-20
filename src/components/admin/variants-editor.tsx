"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, ImagePlus, Layers, Plus, Search, Trash2, Undo2, X } from "lucide-react";
import {
  addVariantAction,
  deleteVariantPhotoAction,
  saveBulkVariantsAction,
} from "@/app/admin/catalogue/build-your-brand/variants/actions";
import { MultiSelectFilter } from "@/components/admin/list-filters";
import { RefreshButton } from "@/components/admin/refresh-button";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { brandVariantsBulk as copy } from "@/content/brand-variants-bulk";
import { MAX_BRAND_VARIANTS, MAX_VARIANT_NAME, type BrandThemeKey } from "@/lib/brand-theme";
import { MAX_BULK_SAVE, type VariantOption, type VariantProduct } from "@/lib/brand-variants-bulk";
import { defaultPhotoAlt } from "@/lib/bulk-photos";
import { productImageSrc, productImageUpload } from "@/lib/catalogue";
import { cn } from "@/lib/cn";
import { formatFileSize } from "@/lib/verification";

// Every Build Your Brand product as one dense row: its details, then one
// column per variant (name box on top, its photos below). Filtering and
// searching happen on the page, and unsaved variant edits are kept while you
// filter (and across a reload of the tab), so nothing needs saving before
// the next search. "Save changes" writes every edited product; photos are
// added and deleted at once.

type Row = { key: string; name: string; style: BrandThemeKey; removed: boolean };
type Rows = Record<number, Row[]>;
export type VariantFilters = { system: string; forms: string[]; areas: string[]; q: string };

const DRAFTS_KEY = "admin.variantDrafts";
const norm = (name: string) => name.trim().toLowerCase();
const toRows = (product: VariantProduct): Row[] => product.variants.map((variant) => ({ ...variant, removed: false }));
const same = (a: Row[], b: Row[]) =>
  a.length === b.length && a.every((row, i) => row.key === b[i].key && row.name === b[i].name && row.style === b[i].style && row.removed === b[i].removed);

/** Problems of one product's rows, by row index, and whether the list can be saved. */
function check(rows: Row[]) {
  const live = rows.filter((row) => !row.removed);
  const errors: Record<number, string> = {};
  rows.forEach((row, i) => {
    if (row.removed) return;
    const name = row.name.trim();
    if (name.length < 1 || name.length > MAX_VARIANT_NAME) errors[i] = copy.errors.name(MAX_VARIANT_NAME);
    else if (live.some((other) => other !== row && norm(other.name) === norm(name))) errors[i] = copy.errors.duplicate;
  });
  return { errors, none: live.length === 0, valid: live.length > 0 && Object.keys(errors).length === 0 };
}

export function VariantsEditor({
  products,
  forms,
  areas,
  initialFilters,
}: {
  products: VariantProduct[];
  forms: VariantOption[];
  areas: VariantOption[];
  initialFilters: VariantFilters;
}) {
  const router = useRouter();
  const toast = useToast();
  const [saving, startSaving] = useTransition();
  const [drafts, setDrafts] = useState<Rows>({});
  const [loaded, setLoaded] = useState(false);
  const [filters, setFilters] = useState<VariantFilters>(initialFilters);
  const [changedOnly, setChangedOnly] = useState(false);
  const [massOpen, setMassOpen] = useState(false);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [failed, setFailed] = useState<Record<number, string>>({});
  const [massNote, setMassNote] = useState("");

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const rowsOf = (product: VariantProduct) => drafts[product.id] ?? toRows(product);

  // Unsaved edits live in this tab's session storage, so a reload keeps them.
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(DRAFTS_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the saved drafts once, after mount
      if (saved) setDrafts(JSON.parse(saved) as Rows);
    } catch {
      /* unreadable: start clean */
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    window.sessionStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
  }, [drafts, loaded]);
  // After a reload of the data: drop drafts that are now the same as the saved list, or whose product is gone.
  useEffect(() => {
    if (!loaded) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- prunes drafts when the products change
    setDrafts((current) => {
      const next: Rows = {};
      for (const [id, rows] of Object.entries(current)) {
        const product = byId.get(Number(id));
        if (product && !same(rows, toRows(product))) next[Number(id)] = rows;
      }
      return Object.keys(next).length === Object.keys(current).length ? current : next;
    });
  }, [byId, loaded]);

  // The filters stay in the address, so a reload or a shared link keeps them.
  useEffect(() => {
    const query = new URLSearchParams();
    if (filters.system) query.set("system", filters.system);
    filters.forms.forEach((key) => query.append("form", key));
    filters.areas.forEach((key) => query.append("area", key));
    if (filters.q.trim()) query.set("q", filters.q.trim());
    const text = query.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${text ? `?${text}` : ""}`);
  }, [filters]);

  const terms = useMemo(
    () => filters.q.split(/[,\n]/).map((term) => term.trim().toLowerCase()).filter(Boolean),
    [filters.q],
  );
  const changedIds = useMemo(
    () => products.filter((p) => drafts[p.id] && !same(drafts[p.id], toRows(p))).map((p) => p.id),
    [products, drafts],
  );
  const visible = useMemo(
    () =>
      products.filter(
        (p) =>
          (!filters.system || p.system === filters.system) &&
          (filters.forms.length === 0 || filters.forms.includes(p.formKey)) &&
          (filters.areas.length === 0 || p.areaKeys.some((key) => filters.areas.includes(key))) &&
          (terms.length === 0 || terms.some((term) => p.name.toLowerCase().includes(term))) &&
          (!changedOnly || changedIds.includes(p.id)),
      ),
    [products, filters, terms, changedOnly, changedIds],
  );
  const hidden = changedIds.filter((id) => !visible.some((p) => p.id === id)).length;
  const checks = useMemo(() => new Map(products.map((p) => [p.id, check(drafts[p.id] ?? toRows(p))])), [products, drafts]);
  const blocked = changedIds.some((id) => !checks.get(id)?.valid);
  const removing = changedIds.reduce((sum, id) => sum + (drafts[id]?.filter((r) => r.removed).length ?? 0), 0);
  const filtering = Boolean(filters.system || filters.forms.length || filters.areas.length || filters.q.trim());

  // Leaving with edits that aren't saved asks first.
  useEffect(() => {
    if (changedIds.length === 0) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changedIds.length]);

  const setRows = (product: VariantProduct, rows: Row[]) =>
    setDrafts((current) => {
      const next = { ...current };
      if (same(rows, toRows(product))) delete next[product.id];
      else next[product.id] = rows;
      return next;
    });
  const patchRow = (product: VariantProduct, index: number, patch: Partial<Row>) =>
    setRows(product, rowsOf(product).map((row, i) => (i === index ? { ...row, ...patch } : row)));

  function save() {
    const ids = changedIds.slice(0, MAX_BULK_SAVE);
    const payload = ids.map((id) => ({
      productId: id,
      variants: (drafts[id] ?? []).filter((row) => !row.removed).map(({ key, name, style }) => ({ key, name: name.trim(), style })),
    }));
    startSaving(async () => {
      const reply = await saveBulkVariantsAction(JSON.stringify(payload)).catch(() => ({ ok: false as const }));
      if (!reply.ok) return toast({ title: copy.result.failed, tone: "error" });
      const okIds = reply.results.filter((r) => r.status === "ok").map((r) => r.productId);
      const problems: Record<number, string> = {};
      for (const r of reply.results) {
        if (r.status === "notFound") problems[r.productId] = copy.result.notFound;
        else if (r.status === "stale") problems[r.productId] = copy.result.stale;
        else if (r.status === "invalid") problems[r.productId] = copy.result.productFailed;
      }
      // Saved products are no longer drafts; failed ones stay for another try. The filters stay as they are.
      setDrafts((current) => {
        const next = { ...current };
        okIds.forEach((id) => delete next[id]);
        return next;
      });
      setFailed(problems);
      const failCount = Object.keys(problems).length;
      toast({
        title: failCount > 0 ? copy.result.partial(okIds.length, failCount) : copy.result.saved(okIds.length),
        tone: failCount > 0 ? "error" : "success",
      });
      router.refresh();
    });
  }

  function cancel() {
    if (changedIds.length > 0 && !window.confirm(copy.bar.confirmCancel)) return;
    setDrafts({});
    setFailed({});
  }

  // Ctrl or Cmd + S saves.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s" && changedIds.length > 0 && !blocked && !saving) {
        event.preventDefault();
        save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function applyMass(mode: "remove" | "rename", name: string, next: string) {
    let done = 0;
    let missing = 0;
    let skipped = 0;
    const nextDrafts: Rows = { ...drafts };
    for (const id of picked) {
      const product = byId.get(id);
      if (!product) continue;
      const list = nextDrafts[id] ?? toRows(product);
      const target = list.find((row) => !row.removed && norm(row.name) === norm(name));
      if (!target) {
        missing += 1;
        continue;
      }
      const live = list.filter((row) => !row.removed);
      const change = (patch: Partial<Row>) => {
        const rows = list.map((row) => (row === target ? { ...row, ...patch } : row));
        if (same(rows, toRows(product))) delete nextDrafts[id];
        else nextDrafts[id] = rows;
        done += 1;
      };
      if (mode === "remove") {
        if (live.length < 2) skipped += 1;
        else change({ removed: true });
      } else if (live.some((row) => row !== target && norm(row.name) === norm(next))) skipped += 1;
      else change({ name: next.trim() });
    }
    setDrafts(nextDrafts);
    setMassNote(copy.mass.result(done, missing, skipped));
  }

  const allShownPicked = visible.length > 0 && visible.every((p) => picked.has(p.id));

  return (
    <div className="mt-2 flex flex-col gap-2">
      <div
        role="search"
        aria-label={copy.filters.label}
        className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-alt py-2 md:sticky md:top-32 md:z-30 md:-mx-5 md:px-5 lg:top-16 lg:-mx-6 lg:px-6"
      >
        <div role="group" aria-label={copy.filters.system} className="inline-flex h-9 overflow-hidden rounded-md border border-line bg-surface text-sm font-bold">
          {[["", copy.filters.systemAll], ...Object.entries(copy.filters.systems)].map(([value, label]) => (
            <button
              key={value || "all"}
              type="button"
              aria-pressed={filters.system === value}
              onClick={() => setFilters((current) => ({ ...current, system: value }))}
              className={cn("min-w-14 px-3 transition", filters.system === value ? "bg-brand text-white" : "text-ink hover:bg-brand-soft")}
            >
              {label}
            </button>
          ))}
        </div>
        <MultiSelectFilter
          label={copy.filters.form}
          allLabel={copy.filters.all}
          options={forms.map((o) => ({ value: o.key, label: o.name }))}
          value={filters.forms}
          onChange={(next) => setFilters((current) => ({ ...current, forms: next }))}
        />
        <MultiSelectFilter
          label={copy.filters.area}
          allLabel={copy.filters.all}
          options={areas.map((o) => ({ value: o.key, label: o.name }))}
          value={filters.areas}
          onChange={(next) => setFilters((current) => ({ ...current, areas: next }))}
        />
        <label className="relative block min-w-52 flex-1">
          <span className="sr-only">{copy.filters.search}</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={filters.q}
            maxLength={300}
            placeholder={copy.filters.searchPlaceholder}
            onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))}
            className={cn(inputClasses, "h-9 pl-9 text-sm")}
          />
        </label>
        <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 text-sm font-bold text-ink">
          <input type="checkbox" checked={changedOnly} onChange={(event) => setChangedOnly(event.target.checked)} className="size-4 accent-brand" />
          {copy.filters.changedOnly}
        </label>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          aria-pressed={massOpen}
          icon={<Layers aria-hidden className="size-4" />}
          onClick={() => setMassOpen((open) => !open)}
          className="md:min-h-9"
        >
          {copy.mass.button}
        </Button>
        <RefreshButton className="md:min-h-9" />
        {filtering && (
          <button
            type="button"
            onClick={() => setFilters({ system: "", forms: [], areas: [], q: "" })}
            className="min-h-9 text-sm font-bold text-brand underline-offset-4 hover:underline"
          >
            {copy.filters.reset}
          </button>
        )}
        <p role="status" className="ml-auto text-[13px] font-bold text-muted">
          {copy.filters.count(visible.length, products.length)}
        </p>
      </div>

      {massOpen && (
        <MassPanel
          visible={visible}
          picked={picked}
          setPicked={setPicked}
          allShownPicked={allShownPicked}
          note={massNote}
          apply={applyMass}
        />
      )}

      {visible.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface p-6 text-center text-muted">{copy.noResults}</p>
      ) : (
        <ul className="overflow-hidden rounded-lg border border-line bg-surface shadow-card">
          {visible.map((product) => {
            const list = rowsOf(product);
            const { errors, none } = checks.get(product.id) ?? { errors: {} as Record<number, string>, none: false };
            const changed = changedIds.includes(product.id);
            const general = product.images.filter((image) => image.variant === null);
            return (
              <li
                key={product.id}
                className={cn(
                  "flex flex-col gap-2 border-b border-line px-2 py-2 last:border-b-0 md:flex-row md:gap-3",
                  failed[product.id] && "border-l-4 border-l-danger",
                )}
              >
                <div className="flex shrink-0 flex-col gap-1 md:w-56">
                  <div className="flex items-start gap-2">
                    {massOpen && (
                      <input
                        type="checkbox"
                        aria-label={copy.group.select(product.name)}
                        checked={picked.has(product.id)}
                        onChange={(event) =>
                          setPicked((current) => {
                            const next = new Set(current);
                            if (event.target.checked) next.add(product.id);
                            else next.delete(product.id);
                            return next;
                          })
                        }
                        className="mt-1 size-4 shrink-0 accent-brand"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="flex items-start gap-1.5 text-[13px] leading-snug font-extrabold text-ink">
                        {changed && (
                          <span title={copy.group.changed} className="mt-1.5 size-2 shrink-0 rounded-full bg-brand">
                            <span className="sr-only">{copy.group.changed}</span>
                          </span>
                        )}
                        <span className="break-words">{product.name}</span>
                      </p>
                      <p className="text-small text-muted">
                        {product.packSize} · {product.formName}
                      </p>
                    </div>
                    <Link
                      href={`/admin/catalogue/${product.id}/edit`}
                      target="_blank"
                      rel="noopener"
                      aria-label={copy.group.edit(product.name)}
                      title={copy.group.edit(product.name)}
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-brand hover:bg-brand-soft"
                    >
                      <ExternalLink aria-hidden className="size-4" />
                    </Link>
                  </div>
                  {/* Every photo belongs to a template now; only older leftovers show here. */}
                  {general.length > 0 && <PhotoStrip
                    size="sm"
                    label={copy.group.general}
                    productId={product.id}
                    productName={product.name}
                    variant={null}
                    variantName={null}
                    images={general}
                    addLabel={copy.group.addGeneral(product.name)}
                  />}
                  {failed[product.id] && (
                    <p role="alert" className="text-small font-bold text-danger">
                      {failed[product.id]}
                    </p>
                  )}
                  {none && changed && (
                    <p role="alert" className="text-small font-bold text-danger">
                      {copy.errors.none}
                    </p>
                  )}
                </div>
                <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
                  {list.map((row, index) => {
                    const stored = product.variants.find((variant) => variant.key === row.key);
                    const edited = !stored || stored.name !== row.name || row.removed;
                    const photos = product.images.filter((image) => image.variant === row.key);
                    return (
                      <li
                        key={row.key}
                        className={cn(
                          "w-40 shrink-0 rounded-md border border-line p-1.5",
                          edited && "border-l-2 border-l-brand bg-brand-soft",
                          row.removed && "opacity-70",
                        )}
                      >
                        <div className="flex items-center gap-1">
                          <input
                            value={row.name}
                            maxLength={MAX_VARIANT_NAME}
                            disabled={row.removed || saving}
                            aria-label={copy.group.variantName(index + 1, product.name)}
                            aria-invalid={errors[index] ? true : undefined}
                            title={errors[index] ?? (row.removed ? copy.group.removed : undefined)}
                            onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
                            onChange={(event) => patchRow(product, index, { name: event.target.value })}
                            className={cn(inputClasses, "h-8 min-w-0 flex-1 px-2 text-[13px]", row.removed && "line-through")}
                          />
                          {row.removed ? (
                            <button
                              type="button"
                              aria-label={copy.group.undo(row.name)}
                              title={copy.group.undo(row.name)}
                              onClick={() => patchRow(product, index, { removed: false })}
                              className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-line-strong text-brand hover:bg-surface"
                            >
                              <Undo2 aria-hidden className="size-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={saving}
                              aria-label={copy.group.remove(row.name || row.key, product.name)}
                              title={copy.group.remove(row.name || row.key, product.name)}
                              onClick={() => patchRow(product, index, { removed: true })}
                              className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-danger text-danger hover:bg-danger-soft disabled:opacity-60"
                            >
                              <Trash2 aria-hidden className="size-4" />
                            </button>
                          )}
                        </div>
                        {errors[index] && <p role="alert" className="mt-0.5 text-small text-danger">{errors[index]}</p>}
                        {row.removed ? (
                          <p className="mt-1 text-small font-bold text-danger">{copy.group.removed}</p>
                        ) : (
                          <PhotoStrip
                            size="md"
                            label={null}
                            productId={product.id}
                            productName={product.name}
                            variant={row.key}
                            variantName={row.name.trim() || row.key}
                            images={photos}
                            addLabel={copy.group.addPhotoFor(row.name || row.key, product.name)}
                          />
                        )}
                      </li>
                    );
                  })}
                  <li className="w-40 shrink-0">
                    <NewVariant
                      product={product}
                      full={product.variants.length >= MAX_BRAND_VARIANTS}
                      onAdded={(added) =>
                        setDrafts((current) =>
                          current[product.id]
                            ? { ...current, [product.id]: [...current[product.id], { ...added, removed: false }] }
                            : current,
                        )
                      }
                    />
                  </li>
                </ul>
              </li>
            );
          })}
        </ul>
      )}

      <div
        role="region"
        aria-label={copy.bar.save}
        className="sticky bottom-0 z-40 flex flex-wrap items-center gap-2 rounded-lg border border-brand bg-surface px-3 py-2 shadow-card"
      >
        <p role="status" className="mr-auto text-sm font-bold text-ink">
          {changedIds.length === 0 ? copy.bar.nothing : copy.bar.changed(changedIds.length, hidden)}
          {removing > 0 && <span className="ml-2 text-small font-normal text-muted">{copy.bar.removing(removing)}</span>}
          {blocked && <span className="ml-2 text-small font-normal text-danger">{copy.bar.fixErrors}</span>}
          {changedIds.length > MAX_BULK_SAVE && <span className="ml-2 text-small font-normal text-danger">{copy.bar.tooMany(MAX_BULK_SAVE)}</span>}
        </p>
        <Button type="button" variant="secondary" size="sm" disabled={changedIds.length === 0 || saving} onClick={cancel}>
          {copy.bar.cancel}
        </Button>
        <Button type="button" size="sm" loading={saving} disabled={changedIds.length === 0 || blocked || saving} onClick={save}>
          {copy.bar.save}
        </Button>
      </div>
    </div>
  );
}

/** Choose products, then remove or rename a variant by name in all of them. */
function MassPanel({
  visible,
  picked,
  setPicked,
  allShownPicked,
  note,
  apply,
}: {
  visible: VariantProduct[];
  picked: Set<number>;
  setPicked: (next: Set<number>) => void;
  allShownPicked: boolean;
  note: string;
  apply: (mode: "remove" | "rename", name: string, next: string) => void;
}) {
  const [mode, setMode] = useState<"remove" | "rename">("remove");
  const [name, setName] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const names = useMemo(() => [...new Set(visible.flatMap((p) => p.variants.map((v) => v.name)))].sort(), [visible]);

  function submit() {
    if (!name.trim()) return setError(copy.mass.needName);
    if (mode === "rename") {
      if (!next.trim()) return setError(copy.mass.needNewName);
      if (next.trim().length > MAX_VARIANT_NAME) return setError(copy.mass.nameTooLong(MAX_VARIANT_NAME));
    }
    setError("");
    apply(mode, name, next);
  }

  return (
    <section aria-label={copy.mass.title} className="flex flex-wrap items-end gap-2 rounded-lg border border-line bg-surface p-2">
      <label className="inline-flex min-h-9 items-center gap-1.5 text-sm font-bold text-ink">
        <input
          type="checkbox"
          checked={allShownPicked}
          onChange={(event) => setPicked(event.target.checked ? new Set([...picked, ...visible.map((p) => p.id)]) : new Set())}
          className="size-4 accent-brand"
        />
        {copy.group.selectAll}
      </label>
      <p role="status" className="min-h-9 py-2 text-[13px] font-bold text-muted">
        {copy.mass.selected(picked.size)}
      </p>
      {picked.size > 0 && (
        <button type="button" onClick={() => setPicked(new Set())} className="inline-flex min-h-9 items-center gap-1 text-sm font-bold text-brand hover:underline">
          <X aria-hidden className="size-4" />
          {copy.mass.clear}
        </button>
      )}
      <label className="text-xs font-extrabold text-ink">
        {copy.mass.action}
        <select value={mode} onChange={(event) => setMode(event.target.value as "remove" | "rename")} className={cn(inputClasses, "mt-0.5 h-9 cursor-pointer text-sm font-normal")}>
          {(Object.keys(copy.mass.actions) as ("remove" | "rename")[]).map((key) => (
            <option key={key} value={key}>{copy.mass.actions[key]}</option>
          ))}
        </select>
      </label>
      <label className="text-xs font-extrabold text-ink">
        {copy.mass.variantName}
        <input
          list="variant-names"
          value={name}
          maxLength={MAX_VARIANT_NAME}
          placeholder={copy.mass.variantNamePlaceholder}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), submit())}
          className={cn(inputClasses, "mt-0.5 h-9 text-sm font-normal")}
        />
        <datalist id="variant-names">
          {names.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </label>
      {mode === "rename" && (
        <label className="text-xs font-extrabold text-ink">
          {copy.mass.newName}
          <input value={next} maxLength={MAX_VARIANT_NAME} onChange={(event) => setNext(event.target.value)} onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), submit())} className={cn(inputClasses, "mt-0.5 h-9 text-sm font-normal")} />
        </label>
      )}
      <Button type="button" variant="dark" size="sm" onClick={submit} className="md:min-h-9">
        {copy.mass.apply}
      </Button>
      {error && <p role="alert" className="w-full text-small font-bold text-danger">{error}</p>}
      <p aria-live="polite" className="w-full text-small font-bold text-brand-dark empty:hidden">{note}</p>
    </section>
  );
}

/** The last tile of a product's row: a name and an image make one more variant, added at once. */
function NewVariant({
  product,
  full,
  onAdded,
}: {
  product: VariantProduct;
  full: boolean;
  onAdded: (variant: { key: string; name: string; style: BrandThemeKey }) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  async function add() {
    if (file && file.size > productImageUpload.maxBytes) {
      return toast({ title: copy.group.tooLarge(formatFileSize(productImageUpload.maxBytes)), tone: "error" });
    }
    setBusy(true);
    try {
      const reply = await addVariantAction(product.id, name).catch(() => null);
      if (!reply) return toast({ title: copy.group.photoFailed, tone: "error" });
      if (!reply.ok) return toast({ title: copy.group.newFailed[reply.reason], tone: "error" });
      let photoOk = true;
      if (file) {
        const form = new FormData();
        form.set("file", file);
        form.set("alt", defaultPhotoAlt(product.name, reply.name));
        form.set("variant", reply.key);
        try {
          const response = await fetch(`/api/admin/products/${product.id}/images`, { method: "POST", body: form });
          photoOk = ((await response.json()) as { ok: boolean }).ok;
        } catch {
          photoOk = false;
        }
      }
      onAdded({ key: reply.key, name: reply.name, style: reply.style });
      toast({ title: photoOk ? copy.group.newAdded : copy.group.newAddedNoPhoto, tone: photoOk ? "success" : "error" });
      setName("");
      setFile(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (full) return <p className="p-1.5 text-small text-muted">{copy.group.newFull(MAX_BRAND_VARIANTS)}</p>;
  return (
    <div className="rounded-md border border-dashed border-line-strong p-1.5" aria-busy={busy || undefined}>
      <input
        value={name}
        maxLength={MAX_VARIANT_NAME}
        disabled={busy}
        placeholder={copy.group.newVariant}
        aria-label={copy.group.newName(product.name)}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            if (name.trim() && !busy) void add();
          }
        }}
        className={cn(inputClasses, "h-8 w-full min-w-0 px-2 text-[13px]")}
      />
      <div className="mt-1 flex items-center gap-1.5">
        <label
          title={file?.name ?? copy.group.newImage(product.name)}
          className="inline-flex h-14 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md border border-dashed border-line-strong px-1 text-brand hover:bg-brand-soft has-disabled:cursor-not-allowed has-disabled:opacity-60"
        >
          <ImagePlus aria-hidden className="size-4" />
          <span className="max-w-full truncate text-xs font-bold">{file ? file.name : copy.group.newPickImage}</span>
          <input
            type="file"
            accept={productImageUpload.accept}
            disabled={busy}
            aria-label={copy.group.newImage(product.name)}
            className="sr-only"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />
        </label>
        <Button
          type="button"
          size="sm"
          loading={busy}
          disabled={!name.trim() || busy}
          aria-label={copy.group.newAddFor(product.name)}
          onClick={() => void add()}
          icon={<Plus aria-hidden className="size-4" />}
        >
          {copy.group.newAdd}
        </Button>
      </div>
    </div>
  );
}

/** Photos of one variant (or the general ones): thumbnails with delete, and an add tile. */
function PhotoStrip({
  size,
  label,
  productId,
  productName,
  variant,
  variantName,
  images,
  addLabel,
}: {
  size: "sm" | "md";
  label: string | null;
  productId: number;
  productName: string;
  variant: string | null;
  variantName: string | null;
  images: { id: number; alt: string }[];
  addLabel: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const box = size === "md" ? "size-14" : "size-8";

  async function add(file: File) {
    if (file.size > productImageUpload.maxBytes) {
      return toast({ title: copy.group.tooLarge(formatFileSize(productImageUpload.maxBytes)), tone: "error" });
    }
    setBusy(true);
    const form = new FormData();
    form.set("file", file);
    form.set("alt", defaultPhotoAlt(productName, variantName));
    form.set("variant", variant ?? "");
    try {
      const response = await fetch(`/api/admin/products/${productId}/images`, { method: "POST", body: form });
      const reply = (await response.json()) as { ok: boolean; message?: string };
      toast({ title: reply.ok ? copy.group.photoAdded : (reply.message ?? copy.group.photoFailed), tone: reply.ok ? "success" : "error" });
      if (reply.ok) router.refresh();
    } catch {
      toast({ title: copy.group.photoFailed, tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!window.confirm(copy.group.confirmDeletePhoto)) return;
    setBusy(true);
    const ok = await deleteVariantPhotoAction(id).catch(() => false);
    toast({ title: ok ? copy.group.photoDeleted : copy.group.photoFailed, tone: ok ? "success" : "error" });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5" aria-busy={busy || undefined}>
      {label && <span className="text-small font-bold text-muted">{label}</span>}
      {images.map((image) => (
        <span key={image.id} className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail from the product-images route */}
          <img src={productImageSrc(image.id)} alt={image.alt} loading="lazy" className={cn(box, "rounded-md border border-line bg-surface-alt object-contain")} />
          <button
            type="button"
            disabled={busy}
            aria-label={copy.group.deletePhoto(image.alt)}
            title={copy.group.deletePhoto(image.alt)}
            onClick={() => remove(image.id)}
            className="absolute -top-1.5 -right-1.5 inline-flex size-5 items-center justify-center rounded-full border border-danger bg-surface text-danger hover:bg-danger-soft disabled:opacity-60"
          >
            <X aria-hidden className="size-3" />
          </button>
        </span>
      ))}
      <label
        title={addLabel}
        className={cn(
          box,
          "inline-flex cursor-pointer items-center justify-center rounded-md border border-dashed border-line-strong text-brand hover:bg-brand-soft has-disabled:cursor-not-allowed has-disabled:opacity-60",
        )}
      >
        <ImagePlus aria-hidden className="size-4" />
        <span className="sr-only">{copy.group.addPhoto}</span>
        <input
          type="file"
          accept={productImageUpload.accept}
          disabled={busy}
          aria-label={addLabel}
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void add(file);
          }}
        />
      </label>
    </div>
  );
}
