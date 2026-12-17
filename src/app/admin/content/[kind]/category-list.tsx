import Link from "next/link";
import { Plus, Search, X } from "lucide-react";
import { CategoryBulkBar } from "@/components/admin/category-bulk";
import {
  DataTable,
  EmptyRow,
  TBody,
  THead,
  Td,
  Th,
  Tr,
} from "@/components/admin/data-table";
import { AutoSubmit } from "@/components/admin/auto-submit";
import {
  ColumnsMenu,
  MultiFilter,
  UrlSelect,
} from "@/components/admin/list-filters";
import { Notice, parseNotice } from "@/components/admin/notice";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Pagination } from "@/components/admin/pagination";
import {
  BulkProvider,
  RowCheck,
  SelectAllCheck,
} from "@/components/admin/product-bulk";
import { RefreshButton } from "@/components/admin/refresh-button";
import {
  CategoryInlineEditProvider,
  InlineCategoryFlag,
  InlineCategoryKind,
  InlineCategoryText,
} from "@/components/admin/product-inline-edit";
import { RowActions } from "@/components/admin/row-actions";
import { SortTh } from "@/components/admin/sort-header";
import { buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { admin as adminCopy } from "@/content/admin";
import {
  adminCategories as text,
  adminHome as copy,
  homeKinds,
} from "@/content/admin-site";
import { listHref, sortParam, sortValue } from "@/lib/admin-sort";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";
import {
  CATEGORY_COLUMNS,
  CATEGORY_COLUMN_DEFAULTS,
  CATEGORY_SORT_DEFAULT,
  categoryFiltersSchema,
  listAdminCategories,
  parseCategoryColumns,
  type CategoryColumn,
  type CategoryRow,
} from "@/server/admin/category-list";
import {
  ADMIN_PRODUCTS_PAGE_SIZE,
  ADMIN_PRODUCTS_PAGE_SIZES,
} from "@/server/admin/catalogue";
import { deleteHomeAction } from "../home-actions";

const spec = homeKinds.category;
const basePath = `/admin/content/${spec.path}`;

/** The Categories list: the same search, filters, columns, sorting, paging and ticking as the catalogue. */
export async function CategoryList({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filters = categoryFiltersSchema.parse(params);
  const cols = parseCategoryColumns(params.cols);
  const { categories, total, page, pageCount } =
    await listAdminCategories(filters);
  const colsDefault = cols.join(",") === CATEGORY_COLUMN_DEFAULTS.join(",");
  const filtered = Boolean(
    filters.q ||
    filters.status.length ||
    filters.kind.length ||
    filters.shownOn.length,
  );
  const listParams = {
    q: filters.q,
    status: filters.status.join(",") || undefined,
    kind: filters.kind.join(",") || undefined,
    shownOn: filters.shownOn.join(",") || undefined,
    perPage:
      filters.perPage === ADMIN_PRODUCTS_PAGE_SIZE
        ? undefined
        : String(filters.perPage),
    sort: sortParam(filters.sort, CATEGORY_SORT_DEFAULT),
    cols: colsDefault ? undefined : cols.join(",") || "none",
  };
  const statusOptions = [
    { value: "active", label: text.statuses.active },
    { value: "hidden", label: text.statuses.hidden },
  ];
  const kindOptions = [
    { value: "FORM", label: text.kinds.FORM },
    { value: "PRACTICE_AREA", label: text.kinds.PRACTICE_AREA },
  ];
  const shownOnOptions = [
    { value: "top", label: text.shownOn.top },
    { value: "brand", label: text.shownOn.brand },
  ];
  const chipGroups = [
    {
      name: "status",
      label: text.statusFilter,
      options: statusOptions,
      picked: filters.status as string[],
    },
    {
      name: "kind",
      label: text.kindFilter,
      options: kindOptions,
      picked: filters.kind as string[],
    },
    {
      name: "shownOn",
      label: text.shownOnFilter,
      options: shownOnOptions,
      picked: filters.shownOn as string[],
    },
  ];
  const chips = [
    ...(filters.q
      ? [
          {
            key: "q",
            label: `${text.searchLabel}: ${filters.q}`,
            href: listHref(basePath, { ...listParams, q: undefined }),
          },
        ]
      : []),
    ...chipGroups.flatMap((group) =>
      group.picked.map((value) => ({
        key: `${group.name}:${value}`,
        label: `${group.label}: ${group.options.find((o) => o.value === value)?.label ?? value}`,
        href: listHref(basePath, {
          ...listParams,
          [group.name]:
            group.picked.filter((v) => v !== value).join(",") || undefined,
        }),
      })),
    ),
  ];
  const sortHref = (sort: typeof filters.sort) =>
    listHref(basePath, {
      ...listParams,
      sort: sortParam(sort, CATEGORY_SORT_DEFAULT),
    });
  const label = (c: CategoryColumn) => text.columnLabels[c];

  const headCell = (c: CategoryColumn) => {
    switch (c) {
      case "name":
        return (
          <SortTh key={c} column="name" sort={filters.sort} href={sortHref}>
            {label(c)}
          </SortTh>
        );
      case "key":
        return (
          <SortTh key={c} column="key" sort={filters.sort} href={sortHref}>
            {label(c)}
          </SortTh>
        );
      case "items":
        return (
          <SortTh
            key={c}
            column="items"
            sort={filters.sort}
            href={sortHref}
            firstDir="desc"
          >
            {label(c)}
          </SortTh>
        );
      case "order":
        return (
          <SortTh key={c} column="order" sort={filters.sort} href={sortHref}>
            {label(c)}
          </SortTh>
        );
      case "updated":
        return (
          <SortTh
            key={c}
            column="updated"
            sort={filters.sort}
            href={sortHref}
            firstDir="desc"
          >
            {label(c)}
          </SortTh>
        );
      default:
        return <Th key={c}>{label(c)}</Th>;
    }
  };

  const bodyCell = (c: CategoryColumn, row: CategoryRow) => {
    switch (c) {
      case "name":
        return (
          <Td key={c} label={label(c)} className="md:min-w-48">
            <InlineCategoryText
              id={row.id}
              rowName={row.name}
              field="name"
              fieldLabel={label(c)}
              original={row.name}
              maxLength={80}
            />
          </Td>
        );
      case "key":
        return (
          <Td key={c} label={label(c)}>
            <InlineCategoryText
              id={row.id}
              rowName={row.name}
              field="key"
              fieldLabel={label(c)}
              original={row.key}
              maxLength={64}
              mono
            />
          </Td>
        );
      case "kind":
        return (
          <Td key={c} label={label(c)}>
            <InlineCategoryKind
              id={row.id}
              rowName={row.name}
              fieldLabel={label(c)}
              original={row.kind}
              options={kindOptions.map((o) => ({
                value: o.value as "FORM" | "PRACTICE_AREA",
                label: o.label,
              }))}
            />
          </Td>
        );
      case "items":
        return (
          <Td key={c} label={label(c)}>
            <Link
              href={`/admin/catalogue?${row.kind === "FORM" ? "form" : "area"}=${row.id}`}
              aria-label={copy.viewItems(row.items, row.name)}
              title={copy.viewItems(row.items, row.name)}
              className="text-primary font-bold underline-offset-2 hover:underline"
            >
              {formatNumber(row.items)}
            </Link>
          </Td>
        );
      case "topBrands":
        return (
          <Td key={c} label={label(c)}>
            {row.kind === "FORM" ? (
              <InlineCategoryFlag
                id={row.id}
                rowName={row.name}
                field="showInTopBrands"
                fieldLabel={label(c)}
                original={row.showInTopBrands}
                onLabel={text.yes}
                offLabel={text.no}
              />
            ) : (
              text.notApplicable
            )}
          </Td>
        );
      case "buildBrand":
        return (
          <Td key={c} label={label(c)}>
            {row.kind === "FORM" ? (
              <InlineCategoryFlag
                id={row.id}
                rowName={row.name}
                field="showInBuildBrand"
                fieldLabel={label(c)}
                original={row.showInBuildBrand}
                onLabel={text.yes}
                offLabel={text.no}
              />
            ) : (
              text.notApplicable
            )}
          </Td>
        );
      case "status":
        return (
          <Td key={c} label={label(c)}>
            <InlineCategoryFlag
              id={row.id}
              rowName={row.name}
              field="active"
              fieldLabel={label(c)}
              original={row.active}
              onLabel={text.statuses.active}
              offLabel={text.statuses.hidden}
            />
          </Td>
        );
      case "order":
        return (
          <Td key={c} label={label(c)}>
            <InlineCategoryText
              id={row.id}
              rowName={row.name}
              field="sortOrder"
              fieldLabel={label(c)}
              original={row.sortOrder}
              numeric
            />
          </Td>
        );
      default:
        return (
          <Td key={c} label={label(c)} className="whitespace-nowrap">
            {formatDate(row.updatedAt)}
          </Td>
        );
    }
  };

  return (
    <>
      <AdminPageHeader
        eyebrow={copy.sections.eyebrow}
        title={spec.plural}
        action={
          <Link href={`${basePath}/new`} className={buttonClasses()}>
            <Plus aria-hidden className="size-4.5" />
            {copy.add(spec.label)}
          </Link>
        }
      />
      <Notice notice={parseNotice(params.notice)} />

      <div className="mt-4 rounded-lg border border-line bg-surface p-3 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <form
            method="get"
            role="search"
            aria-label={text.searchLabel}
            className="min-w-52 flex-1"
          >
            <label htmlFor="filter-q" className="sr-only">
              {text.searchLabel}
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
                defaultValue={filters.q ?? ""}
                placeholder={text.searchPlaceholder}
                maxLength={100}
                className={cn(inputClasses, "h-10 pl-10 text-sm")}
              />
            </span>
            {/* The picked filters stay while the search changes. */}
            {Object.entries(listParams).map(([name, value]) =>
              name !== "q" && value ? (
                <input key={name} type="hidden" name={name} value={value} />
              ) : null,
            )}
            <AutoSubmit />
          </form>
          <MultiFilter
            name="status"
            label={text.statusFilter}
            options={statusOptions}
            selected={filters.status}
            allLabel={adminCopy.common.all}
          />
          <MultiFilter
            name="kind"
            label={text.kindFilter}
            options={kindOptions}
            selected={filters.kind}
            allLabel={adminCopy.common.all}
          />
          <MultiFilter
            name="shownOn"
            label={text.shownOnFilter}
            options={shownOnOptions}
            selected={filters.shownOn}
            allLabel={adminCopy.common.all}
          />
          <UrlSelect
            name="perPage"
            label={text.perPageLabel}
            value={String(filters.perPage)}
            defaultValue={String(ADMIN_PRODUCTS_PAGE_SIZE)}
            options={ADMIN_PRODUCTS_PAGE_SIZES.map((n) => ({
              value: String(n),
              label: String(n),
            }))}
          />
          <UrlSelect
            name="sort"
            label={adminCopy.common.sortBy}
            value={sortValue(filters.sort)}
            defaultValue={sortValue(CATEGORY_SORT_DEFAULT)}
            options={
              text.sorts.some((o) => o.value === sortValue(filters.sort))
                ? text.sorts
                : [
                    ...text.sorts,
                    {
                      value: sortValue(filters.sort),
                      label: adminCopy.common.customSort,
                    },
                  ]
            }
          />
          <RefreshButton />
        </div>
        {chips.length > 0 && (
          <div
            role="group"
            aria-label={text.activeFilters}
            className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3"
          >
            {chips.map((chip) => (
              <Link
                key={chip.key}
                href={chip.href}
                scroll={false}
                aria-label={text.removeFilter(chip.label)}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-brand bg-brand-soft py-1 pr-2 pl-3 text-sm font-bold text-brand hover:bg-brand hover:text-white"
              >
                {chip.label}
                <X aria-hidden className="size-3.5" />
              </Link>
            ))}
            <Link
              href={listHref(basePath, {
                sort: listParams.sort,
                perPage: listParams.perPage,
                cols: listParams.cols,
              })}
              scroll={false}
              className={buttonClasses({ variant: "link" })}
            >
              {text.clearAllFilters}
            </Link>
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-[13px] text-muted">{text.count(total)}</p>
        <ColumnsMenu
          label={text.columnsButton}
          title={text.columnsTitle}
          resetLabel={text.columnsReset}
          moveUp={text.moveUp}
          moveDown={text.moveDown}
          options={CATEGORY_COLUMNS.map((c) => ({ value: c, label: label(c) }))}
          selected={cols}
          defaults={CATEGORY_COLUMN_DEFAULTS}
          locked={["name"]}
        />
      </div>
      <BulkProvider pageIds={categories.map((row) => row.id)}>
        <CategoryBulkBar />
        <CategoryInlineEditProvider>
          <DataTable caption={spec.plural} className="mt-2">
            <THead>
              <Th className="w-12">
                <SelectAllCheck label={text.bulk.selectAll} />
              </Th>
              {cols.map(headCell)}
              <Th>
                <span className="sr-only">{copy.columns.actions}</span>
              </Th>
            </THead>
            <TBody>
              {categories.length === 0 && (
                <EmptyRow colSpan={2 + cols.length}>
                  {filtered ? adminCopy.common.noResults : copy.empty}
                </EmptyRow>
              )}
              {categories.map((row) => (
                <Tr key={row.id}>
                  <Td>
                    <RowCheck
                      id={row.id}
                      name={row.name}
                      label={text.bulk.selectRow(row.name)}
                    />
                  </Td>
                  {cols.map((c) => bodyCell(c, row))}
                  <Td>
                    <RowActions
                      editHref={`${basePath}/${row.id}/edit`}
                      deleteAction={deleteHomeAction.bind(null, "category")}
                      id={row.id}
                      name={row.name}
                    />
                  </Td>
                </Tr>
              ))}
            </TBody>
          </DataTable>
        </CategoryInlineEditProvider>
      </BulkProvider>
      <Pagination
        basePath={basePath}
        params={listParams}
        page={page}
        pageCount={pageCount}
      />
    </>
  );
}
