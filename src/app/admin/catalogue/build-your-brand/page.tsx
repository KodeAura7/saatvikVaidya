import type { Metadata } from "next";
import { admin as copy } from "@/content/admin";
import { requireAdmin } from "@/server/auth/session";
import { CatalogueList } from "../catalogue-list";

export const metadata: Metadata = { title: copy.catalogue.lines.brand.title };

export default async function BuildYourBrandCataloguePage({
  searchParams,
}: PageProps<"/admin/catalogue/build-your-brand">) {
  await requireAdmin("catalogue");
  return <CatalogueList line="brand" searchParams={searchParams} />;
}
