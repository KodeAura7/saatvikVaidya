import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { ProductImport } from "@/components/admin/product-import";
import { productImport as copy } from "@/content/product-import";
import { readProductFormOptions } from "@/server/admin/catalogue";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: copy.metaTitle };

/** Add Top Brands or Build Your Brand products from a CSV: map columns, edit rows, import. */
export default async function ProductImportPage({ searchParams }: PageProps<"/admin/catalogue/import">) {
  await requireAdmin("catalogue", "/admin/catalogue/import");
  const { line } = await searchParams;
  const { brands, forms, areas } = await readProductFormOptions();
  return (
    <>
      <Link
        href="/admin/catalogue"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-brand hover:underline"
      >
        <ChevronLeft aria-hidden className="size-4" />
        {copy.back}
      </Link>
      <AdminPageHeader eyebrow={copy.eyebrow} title={copy.title} description={copy.description} />
      <ProductImport
        initialLine={line === "brand" ? "brand" : "top"}
        brands={brands.map(({ id, name }) => ({ id, name }))}
        forms={forms.map(({ id, name }) => ({ id, name }))}
        areas={areas.map(({ id, name }) => ({ id, name }))}
      />
    </>
  );
}
