import type { Metadata } from "next";
import { admin as copy } from "@/content/admin";
import { CatalogueList } from "../catalogue-list";

export const metadata: Metadata = { title: copy.catalogue.lines.brand.title };

export default function BuildYourBrandCataloguePage({
  searchParams,
}: PageProps<"/admin/catalogue/build-your-brand">) {
  return <CatalogueList line="brand" searchParams={searchParams} />;
}
