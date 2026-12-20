import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { InventoryImport } from "@/components/admin/inventory-import";
import { inventoryTools } from "@/content/inventory-tools";
import { requireAdmin } from "@/server/auth/session";

const copy = inventoryTools.import;

export const metadata: Metadata = { title: copy.metaTitle };

/** Update alert levels and costs, receive stock and add components from a CSV. */
export default async function InventoryImportPage({ searchParams }: PageProps<"/admin/inventory/import">) {
  await requireAdmin("inventory", "/admin/inventory/import");
  const { scope } = await searchParams;
  return (
    <>
      <Link href="/admin/inventory" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-brand hover:underline">
        <ChevronLeft aria-hidden className="size-4" />
        {copy.back}
      </Link>
      <AdminPageHeader eyebrow={copy.eyebrow} title={copy.title} description={copy.description} />
      <InventoryImport initialScope={scope === "b2b" ? "b2b" : "b2c"} />
    </>
  );
}
