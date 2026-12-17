import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, Search } from "lucide-react";
import { AutoSubmit } from "@/components/admin/auto-submit";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Pagination } from "@/components/admin/pagination";
import { VariantsEditor } from "@/components/admin/variants-editor";
import { buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { brandVariantsBulk as copy } from "@/content/brand-variants-bulk";
import { cn } from "@/lib/cn";
import { listVariantProducts } from "@/server/admin/brand-variants-bulk";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: copy.metaTitle };

const PATH = "/admin/catalogue/build-your-brand/variants";
const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);

/** Build Your Brand products grouped by item: change variants and photos of many at once. */
export default async function BrandVariantsBulkPage({
  searchParams,
}: PageProps<"/admin/catalogue/build-your-brand/variants">) {
  await requireAdmin("catalogue", PATH);
  const query = await searchParams;
  const rawQ = first(query.q);
  const q = typeof rawQ === "string" ? rawQ.trim().slice(0, 100) : "";
  const rawPage = Number(first(query.page));
  const requested = Number.isInteger(rawPage) && rawPage >= 1 ? Math.min(rawPage, 10_000) : 1;
  const { products, total, pageCount } = await listVariantProducts({ q, page: requested });
  const page = Math.min(requested, pageCount);

  return (
    <>
      <Link
        href="/admin/catalogue/build-your-brand"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-brand hover:underline"
      >
        <ChevronLeft aria-hidden className="size-4" />
        {copy.back}
      </Link>
      <AdminPageHeader eyebrow={copy.eyebrow} title={copy.title} description={copy.description} />
      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-3 shadow-card">
        <form method="get" role="search" aria-label={copy.searchLabel} className="min-w-52 flex-1">
          <label htmlFor="variants-q" className="sr-only">
            {copy.searchLabel}
          </label>
          <span className="relative block">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted" />
            <input
              id="variants-q"
              type="search"
              name="q"
              defaultValue={q}
              placeholder={copy.searchPlaceholder}
              maxLength={100}
              className={cn(inputClasses, "h-10 pl-10 text-sm")}
            />
          </span>
          <AutoSubmit />
        </form>
        <p className="text-sm font-bold text-muted">{copy.count(products.length, total)}</p>
        {q && (
          <Link href={PATH} className={buttonClasses({ variant: "link" })}>
            {copy.clearSearch}
          </Link>
        )}
      </div>
      {products.length === 0 ? (
        <p className="mt-4 rounded-lg border border-line bg-surface p-6 text-center text-muted">
          {q ? copy.noResults : copy.empty}
        </p>
      ) : (
        <VariantsEditor key={`${q}|${page}`} products={products} />
      )}
      <Pagination basePath={PATH} params={{ q: q || undefined }} page={page} pageCount={pageCount} />
    </>
  );
}
