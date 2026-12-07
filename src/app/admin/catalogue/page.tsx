import type { Metadata } from "next";
import { admin as copy } from "@/content/admin";
import { requireAdmin } from "@/server/auth/session";
import { CatalogueList } from "./catalogue-list";

export const metadata: Metadata = { title: copy.catalogue.lines.top.title };

export default async function CataloguePage({ searchParams }: PageProps<"/admin/catalogue">) {
  await requireAdmin("catalogue");
  return <CatalogueList line="top" searchParams={searchParams} />;
}
