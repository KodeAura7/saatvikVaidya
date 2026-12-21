"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus } from "lucide-react";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { Modal, ModalContent, ModalTrigger } from "@/components/ui/modal";
import { admin as copy } from "@/content/admin";
import { ui } from "@/content/ui";
import { defaultPhotoAlt } from "@/lib/bulk-photos";
import type { BrandVariant } from "@/lib/brand-theme";
import { MAX_PRODUCT_IMAGES, productImageUpload } from "@/lib/catalogue";
import { cn } from "@/lib/cn";
import { formatFileSize } from "@/lib/verification";

const text = copy.catalogue.photoUpload;
const imageErrors = copy.catalogue.images.errors;

/**
 * "Add photo" on a catalogue row: pick an image, check the few other details
 * (description, and the label variant for Build Your Brand products), upload.
 * Sends it to the same route as the product page's upload.
 */
export function ProductPhotoUpload({
  productId,
  name,
  imageCount,
  variants,
}: {
  productId: number;
  name: string;
  imageCount: number;
  variants: BrandVariant[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState("");
  const [variant, setVariant] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const full = imageCount >= MAX_PRODUCT_IMAGES;

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function reset() {
    setFile(null);
    setAlt("");
    setVariant("");
    setError(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!file) return setError(text.pick);
    if (file.size > productImageUpload.maxBytes) {
      return setError(imageErrors.tooLarge(formatFileSize(productImageUpload.maxBytes)));
    }
    setBusy(true);
    setError(null);
    const chosen = variant || variants[0]?.key || "";
    const variantName = variants.find((v) => v.key === chosen)?.name ?? null;
    const form = new FormData();
    form.set("file", file);
    form.set("alt", alt.trim() || defaultPhotoAlt(name, variantName));
    form.set("variant", chosen);
    try {
      const response = await fetch(`/api/admin/products/${productId}/images`, { method: "POST", body: form });
      const reply = (await response.json()) as { ok: boolean; message?: string };
      if (reply.ok) {
        setOpen(false);
        reset();
        router.refresh();
      } else {
        setError(reply.message ?? imageErrors.failed);
      }
    } catch {
      setError(imageErrors.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <ModalTrigger
        disabled={full}
        title={full ? text.full(MAX_PRODUCT_IMAGES) : text.button}
        aria-label={`${text.button}: ${name}`}
        className={buttonClasses({ variant: "secondary", size: "sm", className: "md:min-h-8 md:gap-0 md:px-2" })}
      >
        <ImagePlus aria-hidden className="size-4" />
        <span className="md:sr-only">{text.button}</span>
      </ModalTrigger>
      <ModalContent title={text.title(name)} description={text.description(MAX_PRODUCT_IMAGES, formatFileSize(productImageUpload.maxBytes))}>
        <form onSubmit={submit} className="flex flex-col gap-4">
          {error && <FormAlert>{error}</FormAlert>}
          <div>
            <label htmlFor={`photo-file-${productId}`} className="mb-1.5 block text-xs font-extrabold text-ink">
              {text.file} <span className="font-medium text-muted">({text.dropHint})</span>
            </label>
            <div
              onDragOver={(event) => {
                if (event.dataTransfer.types.includes("Files")) event.preventDefault();
              }}
              onDrop={(event) => {
                const dropped = event.dataTransfer.files[0];
                if (!dropped) return;
                event.preventDefault();
                setFile(dropped);
              }}
              className="flex items-center gap-3 rounded-lg border border-dashed border-line-strong p-2"
            >
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element -- a local preview (blob: URL)
                <img src={preview} alt="" className="size-14 shrink-0 rounded-md border border-line bg-surface-alt object-contain" />
              ) : (
                <span className="grid size-14 shrink-0 place-items-center rounded-md border border-dashed border-line-strong bg-surface-alt text-muted">
                  <ImagePlus aria-hidden className="size-5" />
                </span>
              )}
              <input
                id={`photo-file-${productId}`}
                type="file"
                accept={productImageUpload.accept}
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                className={cn(
                  inputClasses,
                  "cursor-pointer py-2.5 text-small file:mr-3 file:rounded-sm file:border-0 file:bg-brand-soft file:px-3 file:py-1 file:font-bold file:text-brand",
                )}
              />
            </div>
          </div>
          <div>
            <label htmlFor={`photo-alt-${productId}`} className="mb-1.5 block text-xs font-extrabold text-ink">
              {text.alt} <span className="font-medium text-muted">({ui.optional})</span>
            </label>
            <input
              id={`photo-alt-${productId}`}
              value={alt}
              maxLength={200}
              placeholder={text.altPlaceholder}
              onChange={(event) => setAlt(event.target.value)}
              className={inputClasses}
            />
          </div>
          {variants.length > 0 && (
            <div>
              <label htmlFor={`photo-variant-${productId}`} className="mb-1.5 block text-xs font-extrabold text-ink">
                {text.variant}
              </label>
              <select
                id={`photo-variant-${productId}`}
                value={variant || variants[0].key}
                onChange={(event) => setVariant(event.target.value)}
                className={cn(inputClasses, "cursor-pointer")}
              >
                {variants.map((v) => (
                  <option key={v.key} value={v.key}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex flex-wrap gap-3 max-sm:*:w-full">
            <Button type="submit" loading={busy}>
              {text.submit}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {copy.common.cancel}
            </Button>
          </div>
        </form>
      </ModalContent>
    </Modal>
  );
}
