"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  Copy,
  ImagePlus,
  LayoutGrid,
  List,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import {
  DataTable,
  TBody,
  THead,
  Td,
  Th,
  Tr,
} from "@/components/admin/data-table";
import { inputClasses, useFieldIds } from "@/components/ui/field";
import { admin as copy } from "@/content/admin";
import { adminBulk } from "@/content/admin-bulk";
import {
  defaultPhotoAlt,
  rowsOverLimit,
  searchPhotoProducts,
  type PhotoProduct,
} from "@/lib/bulk-photos";
import {
  matchProductByFileName,
  matchVariantByFileName,
} from "@/lib/photo-names";
import { MAX_VARIANT_NAME } from "@/lib/brand-theme";
import { MAX_PRODUCT_IMAGES, productImageUpload } from "@/lib/catalogue";
import { cn } from "@/lib/cn";
import { formatFileSize } from "@/lib/verification";

const text = copy.catalogue.bulkPhotos;
const viewText = adminBulk.view;
const VIEW_KEY = "admin.bulkPhotoView";

type View = "image" | "record";
const imageErrors = copy.catalogue.images.errors;
const maxSize = formatFileSize(productImageUpload.maxBytes);

/** Rows shown at first, and added by "Add 10 rows". */
const START_ROWS = 10;
const MORE_ROWS = 10;

type RowField = "product" | "variant" | "file" | "alt";
type RowStatus = "ready" | "uploading" | "done" | "error";

type Row = {
  id: string;
  productId: number | null;
  /** "" for a general photo, else a variant key of the product. */
  variant: string;
  /** Build Your Brand products: any variant name, typed or read from the file name. */
  variantName: string;
  file: File | null;
  /** An object URL for the thumbnail. */
  preview: string | null;
  alt: string;
  status: RowStatus;
  message?: string;
  field?: RowField;
};

const statusBadge: Record<RowStatus, BadgeVariant> = {
  ready: "brand",
  uploading: "blue",
  done: "success",
  error: "live",
};

/**
 * Many product photos at once: one row per photo with the medicine (a
 * searchable list), its label variant and the image. Upload sends the rows
 * one by one to the same route as the product page's single upload, so each
 * photo gets the same checks; rows that fail stay to be fixed and retried.
 */
export function BulkPhotoUpload({
  products: initialProducts,
  initialProductId,
}: {
  products: PhotoProduct[];
  initialProductId?: number;
}) {
  const nextId = useRef(START_ROWS);
  const newId = () => `row-${++nextId.current}`;
  const [products, setProducts] = useState(initialProducts);
  const byId = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );
  const start =
    initialProductId !== undefined && byId.has(initialProductId)
      ? initialProductId
      : null;
  const [rows, setRows] = useState<Row[]>(() => [
    blankRow("row-0", start),
    ...Array.from({ length: START_ROWS - 1 }, (_, i) =>
      blankRow(`row-${i + 1}`, null),
    ),
  ]);
  const [view, setView] = useState<View>("record");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [summary, setSummary] = useState<{
    done: number;
    failed: number;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const many = useRef<HTMLInputElement>(null);

  // Free the thumbnails when the page is left.
  const previews = useRef(new Set<string>());
  useEffect(() => {
    // After mount, so the server and first client render agree.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the saved choice once
    setView(
      window.localStorage.getItem(VIEW_KEY) === "image" ? "image" : "record",
    );
  }, []);

  function chooseView(next: View) {
    setView(next);
    window.localStorage.setItem(VIEW_KEY, next);
  }

  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  const previewOf = (file: File) => {
    const url = URL.createObjectURL(file);
    previews.current.add(url);
    return url;
  };
  const dropPreview = (url: string | null) => {
    if (!url) return;
    URL.revokeObjectURL(url);
    previews.current.delete(url);
  };

  const pending = rows.filter((row) => row.status !== "done");
  const over = rowsOverLimit(pending, products);

  function update(id: string, change: Partial<Row>) {
    setRows((current) =>
      current.map((row) =>
        row.id === id
          ? {
              ...row,
              ...change,
              // An edit clears the row's last error.
              ...(change.status
                ? {}
                : {
                    status: "ready" as const,
                    message: undefined,
                    field: undefined,
                  }),
            }
          : row,
      ),
    );
    setSummary(null);
    setFormError(null);
  }

  /** The variant after `key` in the product's list (for the next row). */
  function nextVariant(productId: number | null, key: string) {
    const variants =
      productId === null ? [] : (byId.get(productId)?.variants ?? []);
    if (!key || variants.length === 0) return "";
    const index = variants.findIndex((variant) => variant.key === key);
    return variants[(index + 1) % variants.length]?.key ?? "";
  }

  function addRow() {
    const last = rows.at(-1);
    const productId = last?.productId ?? null;
    setRows((current) => [
      ...current,
      {
        ...blankRow(newId(), productId),
        variant: nextVariant(productId, last?.variant ?? ""),
      },
    ]);
    setSummary(null);
  }

  function addRows(count: number) {
    setRows((current) => [
      ...current,
      ...Array.from({ length: count }, () => blankRow(newId(), null)),
    ]);
    setSummary(null);
  }

  function addFiles(files: FileList | File[] | null) {
    if (!files || files.length === 0) return;
    const list = [...files].filter(
      (file) => !file.type || file.type in productImageUpload.types,
    );
    if (list.length === 0) return;
    setRows((current) => {
      const last = current.at(-1);
      const productId = last?.productId ?? null;
      // Fill an empty last row first, then add one row per file.
      const reuse = last && !last.file && last.status !== "done" ? last : null;
      const base = reuse ? current.slice(0, -1) : current;
      let variant = reuse
        ? reuse.variant
        : nextVariant(productId, last?.variant ?? "");
      // The file name picks the product ("Triphala Churna.jpg"): the export's
      // naming. If any file in the batch matches, the ones that don't are left
      // without a product to choose by hand; otherwise the old behaviour holds
      // (every file goes to the last chosen medicine).
      const matches = list.map((file) =>
        matchProductByFileName(file.name, products),
      );
      // Build Your Brand variant photos: "PRODUCT_VARIANT.webp" picks the
      // product and fills the variant name.
      const brandProducts = products.filter((p) => p.brandEligible);
      const variantMatches = list.map((file, index) =>
        matches[index]
          ? null
          : matchVariantByFileName(file.name, brandProducts),
      );
      const anyMatch = matches.some(Boolean) || variantMatches.some(Boolean);
      const added = list.map((file, index) => {
        const matched =
          matches[index] ?? variantMatches[index]?.product ?? null;
        const rowProduct = anyMatch ? (matched?.id ?? null) : productId;
        if (!anyMatch && index > 0) variant = nextVariant(productId, variant);
        const row: Row = {
          ...(index === 0 && reuse ? reuse : blankRow(newId(), rowProduct)),
          productId: rowProduct,
          variant: anyMatch ? "" : variant,
          variantName: variantMatches[index]?.variantName ?? "",
          file,
          preview: previewOf(file),
          status: "ready",
          message: undefined,
          field: undefined,
        };
        return row;
      });
      return [...base, ...added];
    });
    setSummary(null);
    setFormError(null);
    if (many.current) many.current.value = "";
  }

  function removeRow(id: string) {
    const row = rows.find((r) => r.id === id);
    dropPreview(row?.preview ?? null);
    setRows((current) => {
      const left = current.filter((r) => r.id !== id);
      return left.length > 0 ? left : [blankRow(newId(), null)];
    });
  }

  /** A copy of the row right below it: same medicine, variant and description, no image yet. */
  function cloneRow(id: string) {
    setRows((current) => {
      const index = current.findIndex((r) => r.id === id);
      if (index < 0) return current;
      const { productId, variant, variantName, alt } = current[index];
      const copy: Row = {
        ...blankRow(newId(), productId),
        variant,
        variantName,
        alt,
      };
      return [
        ...current.slice(0, index + 1),
        copy,
        ...current.slice(index + 1),
      ];
    });
    setSummary(null);
  }

  function clearDone() {
    rows
      .filter((row) => row.status === "done")
      .forEach((row) => dropPreview(row.preview));
    setRows((current) => {
      const left = current.filter((row) => row.status !== "done");
      return left.length > 0
        ? left
        : [blankRow(newId(), current.at(-1)?.productId ?? null)];
    });
    setSummary(null);
  }

  /** A row's problem before sending it, if any. */
  function check(row: Row): Pick<Row, "message" | "field"> | null {
    if (row.productId === null || !byId.has(row.productId)) {
      return { field: "product", message: text.errors.product };
    }
    if (!row.file || row.file.size === 0)
      return { field: "file", message: text.errors.file };
    if (row.file.size > productImageUpload.maxBytes) {
      return { field: "file", message: imageErrors.tooLarge(maxSize) };
    }
    if (row.file.type && !(row.file.type in productImageUpload.types)) {
      return { field: "file", message: imageErrors.fileType };
    }
    if (over.has(row.id))
      return {
        field: "product",
        message: text.errors.full(MAX_PRODUCT_IMAGES),
      };
    return null;
  }

  async function uploadAll() {
    // A row with nothing chosen at all is ignored (unless it's the only one).
    const queue = pending.filter(
      (row) => row.productId !== null || row.file !== null,
    );
    if (queue.length === 0) {
      setFormError(text.errors.nothing);
      return;
    }
    const problems = new Map(queue.map((row) => [row.id, check(row)] as const));
    if ([...problems.values()].some(Boolean)) {
      setRows((current) =>
        current.map((row) => {
          const problem = problems.get(row.id);
          return problem ? { ...row, status: "error", ...problem } : row;
        }),
      );
      return;
    }

    setBusy(true);
    setSummary(null);
    setFormError(null);
    let done = 0;
    let failed = 0;
    setProgress({ done: 0, total: queue.length });
    for (const row of queue) {
      const product = byId.get(row.productId!)!;
      // Build Your Brand: the typed name (the server finds or adds the variant).
      const typedName = product.brandEligible ? row.variantName.trim() : "";
      const variantName = product.brandEligible
        ? typedName || null
        : (product.variants.find((v) => v.key === row.variant)?.name ?? null);
      update(row.id, { status: "uploading" });
      const form = new FormData();
      form.set("file", row.file!);
      form.set(
        "alt",
        row.alt.trim() || defaultPhotoAlt(product.name, variantName),
      );
      if (product.brandEligible) form.set("variantName", typedName);
      else form.set("variant", row.variant);
      let result: Partial<Row>;
      try {
        const response = await fetch(
          `/api/admin/products/${product.id}/images`,
          {
            method: "POST",
            body: form,
          },
        );
        const reply = (await response.json()) as {
          ok: boolean;
          message?: string;
          error?: string;
        };
        if (reply.ok) {
          result = { status: "done" };
          done += 1;
          setProducts((current) =>
            current.map((p) =>
              p.id === product.id ? { ...p, imageCount: p.imageCount + 1 } : p,
            ),
          );
        } else {
          failed += 1;
          result = {
            status: "error",
            message: reply.message ?? imageErrors.failed,
            field:
              reply.error === "alt"
                ? "alt"
                : reply.error === "variant"
                  ? "variant"
                  : reply.error === "notFound" || reply.error === "tooMany"
                    ? "product"
                    : "file",
          };
        }
      } catch {
        failed += 1;
        result = {
          status: "error",
          message: imageErrors.failed,
          field: "file",
        };
      }
      update(row.id, result);
      setProgress({ done: done + failed, total: queue.length });
    }
    setBusy(false);
    setProgress(null);
    setSummary({ done, failed });
  }

  const ready = pending.filter(
    (row) => row.productId !== null && row.file !== null,
  ).length;
  const hasDone = rows.some((row) => row.status === "done");

  return (
    <section
      aria-label={text.rowsLabel}
      onDragOver={(event) => {
        if (busy || !event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setDragging(false);
      }}
      onDrop={(event) => {
        if (busy || !event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDragging(false);
        addFiles([...event.dataTransfer.files]);
      }}
      className={cn(
        "mt-6 rounded-xl border bg-surface p-4 shadow-card sm:p-6",
        dragging
          ? "border-brand bg-brand-soft/40 outline-2 outline-brand outline-dashed"
          : "border-line",
      )}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="min-w-0 flex-1 text-small text-muted">{text.dropHelp}</p>
        <ViewToggle view={view} onChange={chooseView} />
      </div>
      {formError && <FormAlert className="mb-4">{formError}</FormAlert>}
      {summary && (
        <FormAlert
          tone={summary.failed > 0 ? "error" : "success"}
          className="mb-4"
        >
          {text.summary(summary.done, summary.failed)}
        </FormAlert>
      )}

      {view === "record" ? (
        <DataTable
          caption={text.rowsLabel}
          className="md:overflow-visible"
          sortable={false}
        >
          <THead>
            <Th className="w-10">#</Th>
            <Th className="w-56">{text.columns.image}</Th>
            <Th>{text.columns.medicine}</Th>
            <Th className="w-44">{text.columns.variant}</Th>
            <Th>{text.columns.alt}</Th>
            <Th className="w-28">{text.columns.status}</Th>
            <Th className="w-10">
              <span className="sr-only">{text.columns.remove}</span>
            </Th>
          </THead>
          <TBody>
            {rows.map((row, index) => (
              <PhotoRow
                key={row.id}
                row={row}
                view={view}
                position={index + 1}
                products={products}
                product={
                  row.productId === null ? undefined : byId.get(row.productId)
                }
                disabled={busy || row.status === "done"}
                busy={busy}
                onChange={(change) => update(row.id, change)}
                onFile={(file) => {
                  dropPreview(row.preview);
                  update(row.id, {
                    file,
                    preview: file ? previewOf(file) : null,
                  });
                }}
                onClone={() => cloneRow(row.id)}
                onRemove={() => removeRow(row.id)}
              />
            ))}
          </TBody>
        </DataTable>
      ) : (
        <ul aria-label={text.rowsLabel} className="flex flex-col gap-2">
          {rows.map((row, index) => (
            <PhotoRow
              key={row.id}
              row={row}
              view={view}
              position={index + 1}
              products={products}
              product={
                row.productId === null ? undefined : byId.get(row.productId)
              }
              disabled={busy || row.status === "done"}
              busy={busy}
              onChange={(change) => update(row.id, change)}
              onFile={(file) => {
                dropPreview(row.preview);
                update(row.id, {
                  file,
                  preview: file ? previewOf(file) : null,
                });
              }}
              onClone={() => cloneRow(row.id)}
              onRemove={() => removeRow(row.id)}
            />
          ))}
        </ul>
      )}

      <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:flex-wrap sm:items-center">
        <Button
          type="button"
          variant="secondary"
          onClick={addRow}
          disabled={busy}
          icon={<Plus aria-hidden className="size-4" />}
        >
          {text.addRow}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => addRows(MORE_ROWS)}
          disabled={busy}
          icon={<Plus aria-hidden className="size-4" />}
        >
          {text.addRows(MORE_ROWS)}
        </Button>
        <label
          className={cn(
            buttonClasses({ variant: "secondary" }),
            "cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand",
            busy && "pointer-events-none opacity-60",
          )}
        >
          <ImagePlus aria-hidden className="size-4" />
          {text.addMany}
          <input
            ref={many}
            type="file"
            multiple
            accept={productImageUpload.accept}
            disabled={busy}
            onChange={(event) => addFiles(event.target.files)}
            className="sr-only"
          />
        </label>
        {hasDone && !busy && (
          <Button type="button" variant="link" onClick={clearDone}>
            {text.clearDone}
          </Button>
        )}
        <Button
          type="button"
          onClick={uploadAll}
          loading={busy}
          className="sm:ml-auto"
          icon={<Upload aria-hidden className="size-4" />}
        >
          {progress
            ? text.uploading(progress.done, progress.total)
            : ready > 0
              ? text.upload(ready)
              : text.uploadNone}
        </Button>
      </div>
      <p className="mt-2 text-small text-muted">{text.addManyHelp}</p>
    </section>
  );
}

function blankRow(id: string, productId: number | null): Row {
  return {
    id,
    productId,
    variant: "",
    variantName: "",
    file: null,
    preview: null,
    alt: "",
    status: "ready",
  };
}

function ViewToggle({
  view,
  onChange,
}: {
  view: View;
  onChange: (view: View) => void;
}) {
  const options: { value: View; label: string; icon: typeof List }[] = [
    { value: "image", label: viewText.image, icon: LayoutGrid },
    { value: "record", label: viewText.record, icon: List },
  ];
  return (
    <div
      role="radiogroup"
      aria-label={viewText.label}
      className="inline-flex shrink-0 rounded-md border border-line bg-surface-alt p-0.5"
    >
      {options.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={view === value}
          onClick={() => onChange(value)}
          className={cn(
            "inline-flex min-h-8 items-center gap-1.5 rounded-sm px-2.5 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
            view === value
              ? "bg-surface text-brand shadow-card"
              : "text-muted hover:text-ink",
          )}
        >
          <Icon aria-hidden className="size-3.5" />
          {label}
        </button>
      ))}
    </div>
  );
}

function PhotoRow({
  row,
  view,
  position,
  products,
  product,
  disabled,
  busy,
  onChange,
  onFile,
  onClone,
  onRemove,
}: {
  row: Row;
  view: View;
  position: number;
  products: PhotoProduct[];
  product: PhotoProduct | undefined;
  disabled: boolean;
  busy: boolean;
  onChange: (change: Partial<Row>) => void;
  onFile: (file: File | null) => void;
  onClone: () => void;
  onRemove: () => void;
}) {
  const error = (field: RowField) =>
    row.status === "error" && row.field === field ? row.message : undefined;
  const fileIds = useFieldIds(undefined, { error: error("file") });
  const listId = useId();
  const noVariants = !product || product.variants.length === 0;
  const imageView = view === "image";
  const fieldError = (message?: string) =>
    message ? (
      <p className="mt-1 text-xs font-medium text-danger">{message}</p>
    ) : null;

  const imageField = (
    <>
      <label
        onDragOver={(event) => {
          if (!disabled && event.dataTransfer.types.includes("Files"))
            event.preventDefault();
        }}
        onDrop={(event) => {
          const dropped = event.dataTransfer.files[0];
          if (disabled || !dropped) return;
          // One file on a row replaces that row's image (and doesn't bubble to the whole-table drop).
          event.preventDefault();
          event.stopPropagation();
          onFile(dropped);
        }}
        className={cn(
          "cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand",
          imageView ? "block w-25" : "flex items-center gap-2",
          disabled && "pointer-events-none opacity-60",
        )}
      >
        {row.preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local preview (blob: URL)
          <img
            src={row.preview}
            alt=""
            className={cn(
              "shrink-0 rounded-md border border-line bg-surface-alt object-contain",
              imageView ? "size-25" : "size-9",
            )}
          />
        ) : (
          <span
            className={cn(
              "grid shrink-0 place-items-center rounded-md border border-dashed border-line-strong bg-surface-alt text-muted",
              imageView ? "size-25" : "size-9",
            )}
          >
            <ImagePlus
              aria-hidden
              className={imageView ? "size-6" : "size-4"}
            />
          </span>
        )}
        <span className={cn("min-w-0", imageView && "mt-1 block")}>
          <span className="block text-xs font-bold text-brand">
            {row.file ? text.columns.change : text.columns.choose}
          </span>
          {row.file && (
            <span
              className="block max-w-48 text-xs break-all text-muted"
              title={row.file.name}
            >
              <span className="font-semibold text-ink">{row.file.name}</span>
              {" · "}
              {formatFileSize(row.file.size)}
            </span>
          )}
        </span>
        <input
          id={fileIds.inputId}
          type="file"
          accept={productImageUpload.accept}
          disabled={disabled}
          aria-label={text.file(position)}
          aria-invalid={error("file") ? true : undefined}
          onChange={(event) => onFile(event.target.files?.[0] ?? null)}
          className="sr-only"
        />
      </label>
      {fieldError(error("file"))}
    </>
  );

  const productField = (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <ProductPicker
          label={text.product(position)}
          products={products}
          selected={product}
          disabled={disabled}
          error={error("product")}
          onSelect={(picked) =>
            onChange({
              productId: picked.id,
              variant: picked.variants.some((v) => v.key === row.variant)
                ? row.variant
                : "",
              variantName: picked.brandEligible ? row.variantName : "",
            })
          }
        />
      </div>
      {product && (
        <Badge
          variant="brand"
          className="mt-2.5 shrink-0 px-1.5 py-1 text-[9px] tracking-[0.04em]"
        >
          {product.brandEligible
            ? text.brandProduct
            : text.topBrandProduct(product.brand)}
        </Badge>
      )}
    </div>
  );

  const variantField = (
    <>
      {product?.brandEligible ? (
        <>
          <input
            aria-label={text.variant(position)}
            value={row.variantName}
            maxLength={MAX_VARIANT_NAME}
            list={`${listId}-variants`}
            placeholder={text.variantTextPlaceholder}
            disabled={disabled}
            onChange={(event) => onChange({ variantName: event.target.value })}
            className={cn(inputClasses, "h-9 text-[13px]")}
          />
          <datalist id={`${listId}-variants`}>
            {product.variants.map((variant) => (
              <option key={variant.key} value={variant.name} />
            ))}
          </datalist>
        </>
      ) : (
        <select
          aria-label={text.variant(position)}
          value={row.variant}
          disabled={disabled || noVariants}
          onChange={(event) => onChange({ variant: event.target.value })}
          title={
            !product
              ? text.variantPick
              : product.variants.length === 0
                ? text.variantNone
                : undefined
          }
          className={cn(inputClasses, "h-9 cursor-pointer text-[13px]")}
        >
          <option value="">{text.variantGeneral}</option>
          {(product?.variants ?? []).map((variant) => (
            <option key={variant.key} value={variant.key}>
              {variant.name}
            </option>
          ))}
        </select>
      )}
      {fieldError(error("variant"))}
    </>
  );

  const altField = (
    <>
      <input
        aria-label={text.alt(position)}
        value={row.alt}
        maxLength={200}
        placeholder={text.altPlaceholder}
        disabled={disabled}
        onChange={(event) => onChange({ alt: event.target.value })}
        className={cn(inputClasses, "h-9 text-[13px]")}
      />
      {fieldError(error("alt"))}
    </>
  );

  const statusField = (
    <>
      <Badge variant={statusBadge[row.status]}>{text.status[row.status]}</Badge>
      {row.status === "done" && product && (
        <Link
          href={`/admin/catalogue/${product.id}/edit#images`}
          className="mt-1 block text-xs font-bold text-brand hover:underline"
        >
          {text.openProduct}
        </Link>
      )}
      {row.status === "error" && row.message && !row.field && (
        <span className="mt-1 block text-xs font-medium text-danger">
          {row.message}
        </span>
      )}
    </>
  );

  const removeButton = (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="link"
        size="sm"
        onClick={onClone}
        disabled={busy || row.status === "done"}
        aria-label={text.clone(position)}
        title={text.cloneTitle}
        className="text-brand md:min-h-8"
        icon={<Copy aria-hidden className="size-4" />}
      />
      <Button
        type="button"
        variant="link"
        size="sm"
        onClick={onRemove}
        disabled={busy}
        aria-label={text.remove(position)}
        className="text-danger md:min-h-8"
        icon={<Trash2 aria-hidden className="size-4" />}
      />
    </div>
  );

  if (imageView) {
    // Image view: a large picture box, the other fields stacked beside it.
    const stacked = (label: string, field: ReactNode) => (
      <div className="grid gap-1 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:items-start sm:gap-3">
        <span className="text-xs font-bold text-muted sm:pt-2.5">{label}</span>
        <div className="min-w-0">{field}</div>
      </div>
    );
    return (
      <li
        aria-label={text.row(position)}
        className={cn(
          "flex gap-3 rounded-lg border border-line p-3",
          row.status === "error" && "border-danger/40 bg-danger-soft/40",
          row.status === "done" && "bg-surface-alt",
        )}
      >
        <div className="flex shrink-0 flex-col items-start gap-1">
          <span className="text-xs font-bold text-muted">#{position}</span>
          {imageField}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {stacked(text.columns.medicine, productField)}
          {stacked(text.columns.variant, variantField)}
          {stacked(text.columns.alt, altField)}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>{statusField}</div>
            {removeButton}
          </div>
        </div>
      </li>
    );
  }

  return (
    <Tr
      aria-label={text.row(position)}
      className={cn(
        "md:align-top",
        row.status === "error" && "bg-danger-soft/40",
        row.status === "done" && "bg-surface-alt",
      )}
    >
      <Td label="#" className="text-muted md:align-middle">
        {position}
      </Td>
      <Td label={text.columns.image}>{imageField}</Td>
      <Td label={text.columns.medicine}>{productField}</Td>
      <Td label={text.columns.variant}>{variantField}</Td>
      <Td label={text.columns.alt}>{altField}</Td>
      <Td label={text.columns.status}>{statusField}</Td>
      <Td>{removeButton}</Td>
    </Tr>
  );
}

/** A searchable list of medicines (an ARIA combobox). */
function ProductPicker({
  label,
  products,
  selected,
  disabled,
  error,
  onSelect,
}: {
  label: string;
  products: PhotoProduct[];
  selected: PhotoProduct | undefined;
  disabled: boolean;
  error?: string;
  onSelect: (product: PhotoProduct) => void;
}) {
  const ids = useFieldIds(undefined, { error });
  const listId = useId();
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = useMemo(
    () => searchPhotoProducts(query ?? "", products),
    [query, products],
  );
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function choose(product: PhotoProduct) {
    onSelect(product);
    setQuery(null);
    setOpen(false);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) setOpen(true);
      else setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      const product = results[active];
      if (product) choose(product);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      setQuery(null);
    }
  }

  const optionId = (index: number) => `${listId}-${index}`;
  const showList = open && !disabled;

  return (
    <div>
      <label htmlFor={ids.inputId} className="sr-only">
        {label}
      </label>
      <div className="relative">
        <input
          id={ids.inputId}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            showList && results.length > 0 ? optionId(active) : undefined
          }
          aria-invalid={error ? true : undefined}
          aria-describedby={ids.describedBy}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          placeholder={text.productPlaceholder}
          value={query ?? selected?.name ?? ""}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={(event) => {
            event.currentTarget.select();
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onBlur={() => {
            setOpen(false);
            setQuery(null);
          }}
          onKeyDown={onKeyDown}
          title={selected ? describe(selected) : undefined}
          className={cn(inputClasses, "h-9 text-[13px]")}
        />
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          hidden={!showList}
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-line bg-surface p-1 shadow-card"
        >
          {results.length === 0 ? (
            <li role="presentation" className="px-3 py-3 text-small text-muted">
              {text.productNone}
            </li>
          ) : (
            results.map((product, index) => (
              <li
                key={product.id}
                id={optionId(index)}
                data-index={index}
                role="option"
                aria-selected={index === active}
                // Keep focus in the input so the click lands before blur.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(product)}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  "cursor-pointer rounded-sm px-3 py-2",
                  index === active ? "bg-brand-soft" : "hover:bg-surface-alt",
                )}
              >
                <span className="block text-sm font-bold text-ink">
                  {product.name}
                </span>
                <span className="block text-small text-muted">
                  {describe(product)}
                </span>
              </li>
            ))
          )}
        </ul>
      </div>
      {error && (
        <p id={ids.errorId} className="mt-1 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** "Brand · pack · 2 of 8 photos · Build Your Brand · Hidden". */
function describe(product: PhotoProduct) {
  return [
    product.brand,
    product.packSize,
    text.productPhotos(product.imageCount, MAX_PRODUCT_IMAGES),
    product.brandEligible ? text.brandProduct : null,
    product.active ? null : text.productHidden,
  ]
    .filter(Boolean)
    .join(" · ");
}
