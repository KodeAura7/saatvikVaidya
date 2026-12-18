import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { VariantsEditor, type VariantFilters } from "@/components/admin/variants-editor";
import { brandVariantsBulk as copy } from "@/content/brand-variants-bulk";
import { productSystems } from "@/lib/catalogue";
import { listVariantProducts } from "@/server/admin/brand-variants-bulk";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: copy.metaTitle };

const PATH = "/admin/catalogue/build-your-brand/variants";
const many = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value]).flatMap((item) => (typeof item === "string" ? item.split(",") : [])).map((item) => item.trim()).filter(Boolean);

/** Build Your Brand products as dense rows: change variants and photos of many at once. */
export default async function BrandVariantsBulkPage({
  searchParams,
}: PageProps<"/admin/catalogue/build-your-brand/variants">) {
  await requireAdmin("catalogue", PATH);
  const [{ products, forms, areas }, query] = await Promise.all([listVariantProducts(), searchParams]);
  // The filters come back from the address, so a reload keeps them; the page filters on its own after that.
  const system = typeof query.system === "string" && (productSystems as readonly string[]).includes(query.system) ? query.system : "";
  const initialFilters: VariantFilters = {
    system,
    forms: many(query.form).filter((key) => forms.some((option) => option.key === key)),
    areas: many(query.area).filter((key) => areas.some((option) => option.key === key)),
    q: typeof query.q === "string" ? query.q.slice(0, 300) : "",
  };

  return (
    <>
      <AdminPageHeader
        compact
        title={copy.title}
        action={
          <Link href="/admin/catalogue/build-your-brand" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-brand hover:underline md:min-h-9">
            <ChevronLeft aria-hidden className="size-4" />
            {copy.back}
          </Link>
        }
      />
      {products.length === 0 ? (
        <p className="mt-2 rounded-lg border border-line bg-surface p-6 text-center text-muted">{copy.empty}</p>
      ) : (
        <VariantsEditor products={products} forms={forms} areas={areas} initialFilters={initialFilters} />
      )}
    </>
  );
}
