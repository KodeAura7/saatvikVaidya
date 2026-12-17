"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, ImagePlus, Trash2, Undo2, X } from "lucide-react";
import {
  deleteVariantPhotoAction,
  saveBulkVariantsAction,
} from "@/app/admin/catalogue/build-your-brand/variants/actions";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { brandVariantsBulk as copy } from "@/content/brand-variants-bulk";
import { brand as brandCopy } from "@/content/brand";
import { brandThemes, MAX_VARIANT_NAME, type BrandThemeKey } from "@/lib/brand-theme";
import { defaultPhotoAlt } from "@/lib/bulk-photos";
import { productImageSrc, productImageUpload } from "@/lib/catalogue";
import { cn } from "@/lib/cn";
import { formatFileSize } from "@/lib/verification";
import { MAX_BULK_SAVE, type VariantProduct } from "@/lib/brand-variants-bulk";

// Product groups with their variants and photos. Variant edits are staged in
// the browser and written by "Save changes"; photos are added and deleted at once.

type Row = { key: string; name: string; style: BrandThemeKey; removed: boolean };
type Rows = Record<number, Row[]>;
type Mode = "remove" | "rename" | "colour";

const themeNames = brandCopy.customise.themes;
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

export function VariantsEditor({ products }: { products: VariantProduct[] }) {
  const router = useRouter();
  const toast = useToast();
  const [saving, startSaving] = useTransition();
  const [base, setBase] = useState<Rows>(() => Object.fromEntries(products.map((p) => [p.id, toRows(p)])));
  const [rows, setRows] = useState<Rows>(base);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [failed, setFailed] = useState<Record<number, string>>({});
  const [massNote, setMassNote] = useState("");

  const changedIds = useMemo(
    () => products.filter((p) => !same(rows[p.id], base[p.id])).map((p) => p.id),
    [products, rows, base],
  );
  const checks = useMemo(() => Object.fromEntries(products.map((p) => [p.id, check(rows[p.id])])), [products, rows]);
  const blocked = changedIds.some((id) => !checks[id].valid);
  const removing = changedIds.reduce((sum, id) => sum + rows[id].filter((r) => r.removed).length, 0);

  // Leaving with edits that aren't saved asks first.
  useEffect(() => {
    if (changedIds.length === 0) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changedIds.length]);

  const patchRow = (productId: number, index: number, patch: Partial<Row>) =>
    setRows((current) => ({ ...current, [productId]: current[productId].map((row, i) => (i === index ? { ...row, ...patch } : row)) }));

  function save() {
    const ids = changedIds.slice(0, MAX_BULK_SAVE);
    const payload = ids.map((id) => ({
      productId: id,
      variants: rows[id].filter((row) => !row.removed).map(({ key, name, style }) => ({ key, name: name.trim(), style })),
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
      const saved = Object.fromEntries(
        okIds.map((id) => [id, rows[id].filter((row) => !row.removed).map((row) => ({ ...row, name: row.name.trim() }))]),
      );
      setBase((current) => ({ ...current, ...saved }));
      setRows((current) => ({ ...current, ...saved }));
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
    setRows(base);
    setFailed({});
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <MassPanel
        products={products}
        picked={picked}
        setPicked={setPicked}
        note={massNote}
        apply={(mode, name, next, colour) => {
          let done = 0;
          let missing = 0;
          let skipped = 0;
          const nextRows: Rows = { ...rows };
          for (const id of picked) {
            const list = nextRows[id];
            if (!list) continue;
            const at = list.findIndex((row) => !row.removed && norm(row.name) === norm(name));
            if (at < 0) {
              missing += 1;
              continue;
            }
            const live = list.filter((row) => !row.removed);
            const at0 = list[at];
            const apply1 = (patch: Partial<Row>) => {
              nextRows[id] = list.map((row) => (row === at0 ? { ...row, ...patch } : row));
              done += 1;
            };
            if (mode === "remove") {
              if (live.length < 2) skipped += 1;
              else apply1({ removed: true });
            } else if (mode === "rename") {
              if (live.some((row) => row !== at0 && norm(row.name) === norm(next))) skipped += 1;
              else apply1({ name: next.trim() });
            } else {
              apply1({ style: colour });
            }
          }
          setRows(nextRows);
          setMassNote(copy.mass.result(done, missing, skipped));
        }}
      />
      {products.map((product) => {
        const list = rows[product.id];
        const { errors, none } = checks[product.id];
        const changed = changedIds.includes(product.id);
        return (
          <details
            key={product.id}
            open
            className={cn("rounded-xl border bg-surface shadow-card", changed ? "border-brand" : "border-line", failed[product.id] && "border-danger")}
          >
            <summary className="flex min-h-14 cursor-pointer flex-wrap items-center gap-3 p-3">
              <input
                type="checkbox"
                aria-label={copy.group.select(product.name)}
                checked={picked.has(product.id)}
                onClick={(event) => event.stopPropagation()}
                onChange={(event) =>
                  setPicked((current) => {
                    const next = new Set(current);
                    if (event.target.checked) next.add(product.id);
                    else next.delete(product.id);
                    return next;
                  })
                }
                className="size-5 accent-brand"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold break-words text-ink">{product.name}</span>
                <span className="block text-small text-muted">
                  {product.packSize} · {copy.group.summary(list.filter((r) => !r.removed).length, product.images.length)}
                </span>
              </span>
              {changed && <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-extrabold text-brand-dark">{copy.group.changed}</span>}
              <Link
                href={`/admin/catalogue/${product.id}/edit`}
                target="_blank"
                rel="noopener"
                onClick={(event) => event.stopPropagation()}
                className="inline-flex min-h-11 items-center gap-1 px-1 text-sm font-bold text-brand hover:underline"
              >
                <ExternalLink aria-hidden className="size-4" />
                {copy.group.edit}
              </Link>
            </summary>
            <div className="flex flex-col gap-3 border-t border-line p-3">
              {failed[product.id] && <p role="alert" className="text-sm font-bold text-danger">{failed[product.id]}</p>}
              <PhotoStrip
                label={copy.group.general}
                empty={copy.group.noGeneral}
                productId={product.id}
                productName={product.name}
                variant={null}
                variantName={null}
                images={product.images.filter((image) => image.variant === null)}
                addLabel={copy.group.addGeneral(product.name)}
              />
              <ul className="flex flex-col gap-3">
                {list.map((row, index) => {
                  const theme = brandThemes.find((t) => t.key === row.style) ?? brandThemes[0];
                  const photos = product.images.filter((image) => image.variant === row.key);
                  return (
                    <li key={row.key} className={cn("rounded-lg border border-line p-3", row.removed && "bg-surface-alt opacity-80")}>
                      <div className="grid gap-3 md:grid-cols-[auto_1fr_14rem_auto] md:items-start">
                        <span
                          aria-hidden
                          className={cn("hidden size-12 shrink-0 rounded-md border border-line md:block", theme.pack)}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail from the product-images route */}
                          {photos[0] && <img src={productImageSrc(photos[0].id)} alt="" className="size-full rounded-md object-contain" />}
                        </span>
                        <div>
                          <label className="mb-1 block text-xs font-extrabold text-ink md:sr-only">
                            {copy.group.nameLabel}
                            <input
                              value={row.name}
                              maxLength={MAX_VARIANT_NAME}
                              disabled={row.removed || saving}
                              aria-label={copy.group.variantName(product.name)}
                              aria-invalid={errors[index] ? true : undefined}
                              onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
                              onChange={(event) => patchRow(product.id, index, { name: event.target.value })}
                              className={cn(inputClasses, "mt-1 h-11 text-sm font-normal", row.removed && "line-through")}
                            />
                          </label>
                          {errors[index] && <p role="alert" className="text-small text-danger">{errors[index]}</p>}
                        </div>
                        <label className="block text-xs font-extrabold text-ink md:[&>span]:sr-only">
                          <span>{copy.group.colourLabel}</span>
                          <select
                            value={row.style}
                            disabled={row.removed || saving}
                            aria-label={copy.group.variantColour(product.name)}
                            onChange={(event) => patchRow(product.id, index, { style: event.target.value as BrandThemeKey })}
                            className={cn(inputClasses, "mt-1 h-11 cursor-pointer text-sm font-normal md:mt-0")}
                          >
                            {brandThemes.map((t) => (
                              <option key={t.key} value={t.key}>
                                {themeNames[t.key] ?? t.key}
                              </option>
                            ))}
                          </select>
                        </label>
                        {row.removed ? (
                          <Button type="button" variant="secondary" size="sm" icon={<Undo2 aria-hidden className="size-4" />} onClick={() => patchRow(product.id, index, { removed: false })}>
                            {copy.group.undo}
                          </Button>
                        ) : (
                          <button
                            type="button"
                            disabled={saving}
                            aria-label={copy.group.remove(row.name || row.key, product.name)}
                            title={copy.group.remove(row.name || row.key, product.name)}
                            onClick={() => patchRow(product.id, index, { removed: true })}
                            className="inline-flex size-11 items-center justify-center rounded-lg border border-danger text-danger hover:bg-danger-soft disabled:opacity-60"
                          >
                            <Trash2 aria-hidden className="size-4.5" />
                          </button>
                        )}
                      </div>
                      {row.removed ? (
                        <p className="mt-2 text-small font-bold text-danger">{copy.group.willRemove}</p>
                      ) : (
                        <PhotoStrip
                          label={null}
                          empty={copy.group.noPhotos}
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
              </ul>
              {none && changed && <p role="alert" className="text-sm font-bold text-danger">{copy.errors.none}</p>}
            </div>
          </details>
        );
      })}
      <div
        role="region"
        aria-label={copy.bar.save}
        className="sticky bottom-0 z-40 flex flex-wrap items-center gap-3 rounded-xl border border-brand bg-surface p-3 shadow-card"
      >
        <p role="status" className="mr-auto text-sm font-bold text-ink">
          {changedIds.length === 0 ? copy.bar.nothing : copy.bar.changed(changedIds.length)}
          {removing > 0 && <span className="block text-small font-normal text-muted">{copy.bar.removing(removing)}</span>}
          {blocked && <span className="block text-small font-normal text-danger">{copy.bar.fixErrors}</span>}
          {changedIds.length > MAX_BULK_SAVE && <span className="block text-small font-normal text-danger">{copy.bar.tooMany(MAX_BULK_SAVE)}</span>}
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

/** Choose products, then remove, rename or recolour a variant by name in all of them. */
function MassPanel({
  products,
  picked,
  setPicked,
  note,
  apply,
}: {
  products: VariantProduct[];
  picked: Set<number>;
  setPicked: (next: Set<number>) => void;
  note: string;
  apply: (mode: Mode, name: string, next: string, colour: BrandThemeKey) => void;
}) {
  const [mode, setMode] = useState<Mode>("remove");
  const [name, setName] = useState("");
  const [next, setNext] = useState("");
  const [colour, setColour] = useState<BrandThemeKey>(brandThemes[0].key);
  const [error, setError] = useState("");
  const all = products.length > 0 && products.every((p) => picked.has(p.id));
  const names = useMemo(() => [...new Set(products.flatMap((p) => p.variants.map((v) => v.name)))].sort(), [products]);

  function submit() {
    if (!name.trim()) return setError(copy.mass.needName);
    if (mode === "rename") {
      if (!next.trim()) return setError(copy.mass.needNewName);
      if (next.trim().length > MAX_VARIANT_NAME) return setError(copy.mass.nameTooLong(MAX_VARIANT_NAME));
    }
    setError("");
    apply(mode, name, next, colour);
  }

  return (
    <section aria-label={copy.mass.title} className="rounded-xl border border-line bg-surface p-3 shadow-card">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-h-11 items-center gap-2 text-sm font-bold text-ink">
          <input
            type="checkbox"
            checked={all}
            onChange={(event) => setPicked(event.target.checked ? new Set(products.map((p) => p.id)) : new Set())}
            className="size-5 accent-brand"
          />
          {copy.group.selectAll}
        </label>
        <p role="status" className="text-sm font-bold text-muted">{copy.mass.selected(picked.size)}</p>
        {picked.size > 0 && (
          <Button type="button" variant="link" onClick={() => setPicked(new Set())}>
            <X aria-hidden className="size-4" />
            {copy.mass.clear}
          </Button>
        )}
      </div>
      {picked.size > 0 && (
        <div className="mt-3 flex flex-col gap-3 border-t border-line pt-3">
          <p className="text-small text-muted">{copy.mass.hint}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-extrabold text-ink">
              {copy.mass.action}
              <select value={mode} onChange={(event) => setMode(event.target.value as Mode)} className={cn(inputClasses, "mt-1 h-11 cursor-pointer text-sm font-normal")}>
                {(Object.keys(copy.mass.actions) as Mode[]).map((key) => (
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
                className={cn(inputClasses, "mt-1 h-11 text-sm font-normal")}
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
                <input value={next} maxLength={MAX_VARIANT_NAME} onChange={(event) => setNext(event.target.value)} onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), submit())} className={cn(inputClasses, "mt-1 h-11 text-sm font-normal")} />
              </label>
            )}
            {mode === "colour" && (
              <label className="text-xs font-extrabold text-ink">
                {copy.mass.colour}
                <select value={colour} onChange={(event) => setColour(event.target.value as BrandThemeKey)} className={cn(inputClasses, "mt-1 h-11 cursor-pointer text-sm font-normal")}>
                  {brandThemes.map((t) => (
                    <option key={t.key} value={t.key}>{themeNames[t.key] ?? t.key}</option>
                  ))}
                </select>
              </label>
            )}
            <div className="flex items-end">
              <Button type="button" variant="dark" size="sm" onClick={submit}>
                {copy.mass.apply}
              </Button>
            </div>
          </div>
          {error && <p role="alert" className="text-small font-bold text-danger">{error}</p>}
        </div>
      )}
      <p aria-live="polite" className="mt-2 text-small font-bold text-brand-dark empty:hidden">{note}</p>
    </section>
  );
}

/** Photos of one variant (or the general ones): thumbnails with delete, and an add button. */
function PhotoStrip({
  label,
  empty,
  productId,
  productName,
  variant,
  variantName,
  images,
  addLabel,
}: {
  label: string | null;
  empty: string;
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
    <div className="mt-2 flex flex-wrap items-center gap-2" aria-busy={busy || undefined}>
      {label && <span className="text-xs font-extrabold text-ink">{label}</span>}
      {images.length === 0 && <span className="text-small text-muted">{empty}</span>}
      {images.map((image) => (
        <span key={image.id} className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail from the product-images route */}
          <img src={productImageSrc(image.id)} alt={image.alt} className="size-14 rounded-md border border-line bg-surface-alt object-contain" />
          <button
            type="button"
            disabled={busy}
            aria-label={copy.group.deletePhoto(image.alt)}
            title={copy.group.deletePhoto(image.alt)}
            onClick={() => remove(image.id)}
            className="absolute -top-2 -right-2 inline-flex size-6 items-center justify-center rounded-full border border-danger bg-surface text-danger hover:bg-danger-soft disabled:opacity-60"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        </span>
      ))}
      <label
        title={addLabel}
        className={cn(
          "inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-lg border border-dashed border-line-strong px-3 text-sm font-bold text-brand hover:bg-brand-soft has-disabled:cursor-not-allowed has-disabled:opacity-60",
        )}
      >
        <ImagePlus aria-hidden className="size-4" />
        {copy.group.addPhoto}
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
