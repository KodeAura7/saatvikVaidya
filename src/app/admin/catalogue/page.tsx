import type { Metadata } from "next";
import { admin as copy } from "@/content/admin";
import { CatalogueList } from "./catalogue-list";

export const metadata: Metadata = { title: copy.catalogue.lines.top.title };

export default function CataloguePage({ searchParams }: PageProps<"/admin/catalogue">) {
  return <CatalogueList line="top" searchParams={searchParams} />;
}
