import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { ActiveBadge } from "@/components/admin/badges";
import {
  DataTable,
  EmptyRow,
  TBody,
  THead,
  Td,
  Th,
  Tr,
} from "@/components/admin/data-table";
import { Notice, parseNotice } from "@/components/admin/notice";
import { AdminPageHeader } from "@/components/admin/page-header";
import { RowActions } from "@/components/admin/row-actions";
import { AutoSubmit } from "@/components/admin/auto-submit";
import { FilterPopover } from "@/components/admin/filter-popover";
import { buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { admin as adminCopy } from "@/content/admin";
import { cn } from "@/lib/cn";
import {
  adminHome as copy,
  homeKindByPath,
  homeKinds,
} from "@/content/admin-site";
import { categoryItemCounts, listHomeRows } from "@/server/admin/home-content";
import { requireAdmin } from "@/server/auth/session";
import { deleteHomeAction } from "../home-actions";

export async function generateMetadata({
  params,
}: PageProps<"/admin/content/[kind]">): Promise<Metadata> {
  const kind = homeKindByPath[(await params).kind];
  return { title: kind ? homeKinds[kind].plural : copy.sections.metaTitle };
}

/** List of one kind of homepage item: /admin/content/hero, /offers, /stats ... */
export default async function HomeContentListPage({
  params,
  searchParams,
}: PageProps<"/admin/content/[kind]">) {
  await requireAdmin("content");
  const kind = homeKindByPath[(await params).kind];
  if (!kind) notFound();
  const spec = homeKinds[kind];
  const isCategory = kind === "category";
  const [allRows, query, itemCounts] = await Promise.all([
    listHomeRows(kind),
    searchParams,
    isCategory ? categoryItemCounts() : Promise.resolve(null),
  ]);
  const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);
  const q =
    typeof first(query.q) === "string"
      ? (first(query.q) as string).trim().slice(0, 100)
      : "";
  const status =
    first(query.status) === "active" || first(query.status) === "hidden"
      ? (first(query.status) as string)
      : "";
  const needle = q.toLowerCase();
  const rows = allRows.filter((row) => {
    if (status && (row.active === true) !== (status === "active")) return false;
    if (!needle) return true;
    return `${String(row[spec.titleField] ?? "")} ${String(row.key ?? "")}`
      .toLowerCase()
      .includes(needle);
  });
  const basePath = `/admin/content/${spec.path}`;

  return (
    <>
      <AdminPageHeader
        eyebrow={copy.sections.eyebrow}
        title={spec.plural}
        action={
          <Link
            href={`/admin/content/${spec.path}/new`}
            className={buttonClasses()}
          >
            <Plus aria-hidden className="size-4.5" />
            {copy.add(spec.label)}
          </Link>
        }
      />
      <Notice notice={parseNotice(query.notice)} />
      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-3 shadow-card">
        <form
          method="get"
          role="search"
          aria-label={copy.search.label}
          className="min-w-52 flex-1"
        >
          <label htmlFor="filter-q" className="sr-only">
            {copy.search.label}
          </label>
          <span className="relative block">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted"
            />
            <input
              id="filter-q"
              type="search"
              name="q"
              defaultValue={q}
              placeholder={copy.search.placeholder}
              maxLength={100}
              className={cn(inputClasses, "h-10 pl-10 text-sm")}
            />
          </span>
          {status && <input type="hidden" name="status" value={status} />}
          <AutoSubmit />
        </form>
        <FilterPopover basePath={basePath} activeCount={status ? 1 : 0}>
          <div className="flex flex-col">
            <label
              htmlFor="filter-status"
              className="mb-1 text-xs font-extrabold text-ink"
            >
              {copy.columns.status}
            </label>
            <select
              id="filter-status"
              name="status"
              defaultValue={status}
              className={cn(inputClasses, "h-10 cursor-pointer text-sm")}
            >
              <option value="">{adminCopy.common.all}</option>
              <option value="active">{adminCopy.common.active}</option>
              <option value="hidden">{adminCopy.common.hidden}</option>
            </select>
          </div>
        </FilterPopover>
        {(q || status) && (
          <Link href={basePath} className={buttonClasses({ variant: "link" })}>
            {adminCopy.common.clearFilters}
          </Link>
        )}
      </div>
      <DataTable caption={spec.plural} className="mt-3">
        <THead>
          <Th>{copy.columns.title}</Th>
          <Th>{copy.columns.key}</Th>
          {isCategory && <Th>{copy.columns.items}</Th>}
          <Th>{copy.columns.status}</Th>
          <Th>{copy.columns.sortOrder}</Th>
          <Th>
            <span className="sr-only">{copy.columns.actions}</span>
          </Th>
        </THead>
        <TBody>
          {rows.length === 0 && (
            <EmptyRow colSpan={isCategory ? 6 : 5}>
              {q || status ? adminCopy.common.noResults : copy.empty}
            </EmptyRow>
          )}
          {rows.map((row) => {
            const id = row.id as number;
            const name = String(row[spec.titleField] ?? row.key);
            return (
              <Tr key={id}>
                <Td className="font-bold break-words text-ink md:max-w-72">
                  {name}
                </Td>
                <Td label={copy.columns.key}>
                  <code className="text-small break-all">
                    {String(row.key)}
                  </code>
                </Td>
                {itemCounts && (
                  <Td label={copy.columns.items}>
                    <Link
                      href={`/admin/catalogue?${row.kind === "FORM" ? "form" : "area"}=${id}`}
                      aria-label={copy.viewItems(itemCounts.get(id) ?? 0, name)}
                      title={copy.viewItems(itemCounts.get(id) ?? 0, name)}
                      className="font-bold text-primary underline-offset-2 hover:underline"
                    >
                      {itemCounts.get(id) ?? 0}
                    </Link>
                  </Td>
                )}
                <Td label={copy.columns.status}>
                  <ActiveBadge active={row.active === true} />
                </Td>
                <Td label={copy.columns.sortOrder}>{String(row.sortOrder)}</Td>
                <Td>
                  <RowActions
                    editHref={`/admin/content/${spec.path}/${id}/edit`}
                    deleteAction={deleteHomeAction.bind(null, kind)}
                    id={id}
                    name={name}
                  />
                </Td>
              </Tr>
            );
          })}
        </TBody>
      </DataTable>
    </>
  );
}
