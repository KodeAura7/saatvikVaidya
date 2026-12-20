import type { Metadata } from "next";
import Link from "next/link";
import { Download, Search, Upload } from "lucide-react";
import { ActionMenu } from "@/components/admin/action-menu";
import { AutoSubmit } from "@/components/admin/auto-submit";
import { DataTable, EmptyRow, TBody, THead, Td, Th, Tr } from "@/components/admin/data-table";
import { FilterChips } from "@/components/admin/filter-chips";
import { InventoryBulkBar } from "@/components/admin/inventory-bulk";
import { MovementsTable } from "@/components/admin/inventory-movements";
import { InventoryStats } from "@/components/admin/inventory-stats";
import { InventoryTabs } from "@/components/admin/inventory-tabs";
import { ColumnsMenu, MultiFilter, UrlSelect } from "@/components/admin/list-filters";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Pagination } from "@/components/admin/pagination";
import { BulkProvider, RowCheck, SelectAllCheck } from "@/components/admin/product-bulk";
import { RefreshButton } from "@/components/admin/refresh-button";
import { SortTh } from "@/components/admin/sort-header";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { admin as adminCopy } from "@/content/admin";
import { inventory as copy } from "@/content/inventory";
import { inventoryTools as tools } from "@/content/inventory-tools";
import { listHref, sortParam, sortValue } from "@/lib/admin-sort";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber, formatPaise } from "@/lib/format";
import { EXPIRY_WARN_DAYS } from "@/lib/inventory";
import {
  B2C_COLUMNS,
  B2C_COLUMN_DEFAULTS,
  B2C_FILTER_VIEWS,
  B2C_PARTNERS,
  B2C_SORT_DEFAULT,
  INVENTORY_PAGE_SIZE,
  INVENTORY_PAGE_SIZES,
  parseB2cFilters,
  parseInventoryColumns,
  readB2cOverview,
  readMovements,
  type B2cColumn,
} from "@/server/admin/inventory";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: copy.b2c.metaTitle };

const text = copy.b2c;
const basePath = "/admin/inventory/b2c";

export default async function B2cInventoryPage({ searchParams }: PageProps<"/admin/inventory/b2c">) {
  await requireAdmin("inventory");
  const query = await searchParams;
  const filters = parseB2cFilters(query);
  const cols = parseInventoryColumns(query.cols, B2C_COLUMNS, B2C_COLUMN_DEFAULTS);
  const [overview, movements] = await Promise.all([
    readB2cOverview(filters),
    readMovements({ item: { kind: "finished" } }, 15),
  ]);
  const { rows, counts } = overview;
  const filtered = Boolean(filters.q || filters.brandIds.length || filters.partner.length || filters.views.length);
  const colsDefault = cols.join(",") === B2C_COLUMN_DEFAULTS.join(",");
  const params = {
    q: filters.q ?? undefined,
    brand: filters.brandIds.join(",") || undefined,
    partner: filters.partner.join(",") || undefined,
    view: filters.views.join(",") || undefined,
    perPage: filters.perPage === INVENTORY_PAGE_SIZE ? undefined : String(filters.perPage),
    sort: sortParam(filters.sort, B2C_SORT_DEFAULT),
    cols: colsDefault ? undefined : cols.join(",") || "none",
  };
  const viewHref = (view: (typeof B2C_FILTER_VIEWS)[number]) => listHref(basePath, { sort: params.sort, view }, "stock");

  const viewOptions = B2C_FILTER_VIEWS.map((view) => ({ value: view, label: text.filters.views[view] }));
  const brandOptions = overview.brands.map((brand) => ({
    value: String(brand.id),
    label: brand.isPartner ? `${brand.name} (${text.partner})` : brand.name,
  }));
  const partnerOptions = B2C_PARTNERS.map((value) => ({ value, label: tools.filters.partnerOptions[value] }));
  const chipGroups = [
    { name: "view", label: tools.filters.show, options: viewOptions, picked: filters.views as string[] },
    { name: "brand", label: tools.filters.brand, options: brandOptions, picked: filters.brandIds.map(String) },
    { name: "partner", label: tools.filters.partner, options: partnerOptions, picked: filters.partner as string[] },
  ];
  const chips = [
    ...(filters.q
      ? [{ key: "q", label: `${tools.searchLabel}: ${filters.q}`, href: listHref(basePath, { ...params, q: undefined }, "stock") }]
      : []),
    ...chipGroups.flatMap((group) =>
      group.picked.map((value) => ({
        key: `${group.name}:${value}`,
        label: `${group.label}: ${group.options.find((o) => o.value === value)?.label ?? value}`,
        href: listHref(basePath, { ...params, [group.name]: group.picked.filter((v) => v !== value).join(",") || undefined }, "stock"),
      })),
    ),
  ];
  const sortHref = (sort: typeof filters.sort) => listHref(basePath, { ...params, sort: sortParam(sort, B2C_SORT_DEFAULT) }, "stock");
  // The export carries the filters (not the columns or the page).
  const exportParams = { ...params, scope: "b2c", cols: undefined, perPage: undefined, sort: undefined };

  const columnLabel = (column: B2cColumn) => tools.columns.b2c[column];
  const sortable: Partial<Record<B2cColumn, "brand" | "onHand" | "reserved" | "available" | "expiry">> = {
    brand: "brand",
    onHand: "onHand",
    reserved: "reserved",
    available: "available",
    expiry: "expiry",
  };
  const headCell = (column: B2cColumn) => {
    const key = sortable[column];
    return key ? (
      <SortTh key={column} column={key} sort={filters.sort} href={sortHref}>
        {column === "brand" ? text.columns.partner : columnLabel(column)}
      </SortTh>
    ) : (
      <Th key={column}>{columnLabel(column)}</Th>
    );
  };
  const bodyCell = (column: B2cColumn, row: (typeof rows)[number]) => {
    switch (column) {
      case "brand":
        return (
          <Td key={column} label={text.columns.partner}>
            {row.brandName ? (
              <span className="flex flex-wrap items-center gap-2">
                {row.brandName}
                {row.isPartner && <Badge variant="blue">{text.partner}</Badge>}
              </span>
            ) : (
              text.noBrand
            )}
          </Td>
        );
      case "onHand":
        return (
          <Td key={column} label={columnLabel(column)}>
            {formatNumber(row.onHand)}
          </Td>
        );
      case "reserved":
        return (
          <Td key={column} label={columnLabel(column)}>
            {formatNumber(row.reserved)}
          </Td>
        );
      case "available":
        return (
          <Td key={column} label={columnLabel(column)} className="font-bold text-ink">
            {formatNumber(row.sellable)}
          </Td>
        );
      case "expiry":
        return (
          <Td key={column} label={columnLabel(column)} className="whitespace-nowrap">
            {row.nearestExpiry ? formatDate(row.nearestExpiry) : text.noExpiry}
          </Td>
        );
      case "threshold":
        return (
          <Td key={column} label={columnLabel(column)}>
            {formatNumber(row.lowThreshold)}
          </Td>
        );
      case "cost":
        return (
          <Td key={column} label={columnLabel(column)} className="whitespace-nowrap">
            {row.purchaseCostPaise === null ? "–" : formatPaise(row.purchaseCostPaise)}
          </Td>
        );
      default:
        return (
          <Td key={column} label={columnLabel(column)}>
            <span className="flex flex-wrap gap-1.5">
              {row.sellable === 0 ? <Badge variant="live">{text.badges.out}</Badge> : row.low && <Badge variant="orange">{text.badges.low}</Badge>}
              {row.soonBatches > 0 && <Badge variant="gold">{text.badges.soon(row.soonBatches)}</Badge>}
              {row.expiredBatches > 0 && <Badge variant="live">{text.badges.expired(row.expiredBatches)}</Badge>}
              {row.sellable > 0 && !row.low && row.soonBatches === 0 && row.expiredBatches === 0 && <Badge variant="brand">{text.badges.ok}</Badge>}
            </span>
          </Td>
        );
    }
  };

  return (
    <>
      <AdminPageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
        action={
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <ActionMenu
              label={tools.menus.import}
              icon={<Upload aria-hidden className="size-4.5" />}
              items={[{ href: "/admin/inventory/import?scope=b2c", label: tools.menus.importStock, icon: <Upload className="size-4" /> }]}
            />
            <ActionMenu
              label={tools.menus.export}
              icon={<Download aria-hidden className="size-4.5" />}
              items={[
                { href: listHref("/admin/inventory/export", exportParams), label: tools.menus.exportList, icon: <Download className="size-4" />, download: true },
                { href: "/admin/inventory/export?scope=b2c&all=1", label: tools.menus.exportAll, icon: <Download className="size-4" />, download: true },
              ]}
            />
          </div>
        }
      />
      <InventoryTabs active="b2c" />
      <p className="mt-4 max-w-3xl text-sm text-muted">{text.intro}</p>

      <InventoryStats
        label={text.metaTitle}
        stats={[
          { label: text.stats.items, value: formatNumber(counts.items), href: listHref(basePath, { sort: params.sort }, "stock") },
          { label: text.stats.low, value: formatNumber(counts.low), warn: counts.low > 0, href: viewHref("low") },
          { label: text.stats.out, value: formatNumber(counts.out), warn: counts.out > 0, href: viewHref("out") },
          {
            label: text.stats.expiring(EXPIRY_WARN_DAYS),
            value: formatNumber(counts.expiringBatches),
            warn: counts.expiringBatches > 0,
            href: viewHref("expiring"),
          },
        ]}
      />
      {counts.expiredBatches > 0 && (
        <p className="mt-3 text-sm font-bold text-danger">
          <Link href={viewHref("expired")} className="underline-offset-4 hover:underline">
            {text.stats.expired}: {formatNumber(counts.expiredBatches)}
          </Link>
        </p>
      )}

      <div id="stock" className="mt-6 scroll-mt-24 rounded-lg border border-line bg-surface p-3 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <form method="get" action={`${basePath}#stock`} role="search" aria-label={text.filters.search} className="min-w-52 flex-1">
            <label htmlFor="inv-q" className="sr-only">
              {text.filters.search}
            </label>
            <span className="relative block">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted" />
              <input
                id="inv-q"
                type="search"
                name="q"
                defaultValue={filters.q ?? ""}
                placeholder={text.filters.searchPlaceholder}
                maxLength={100}
                className={cn(inputClasses, "h-10 pl-10 text-sm")}
              />
            </span>
            {/* The picked filters stay while the search changes. */}
            {Object.entries(params).map(([name, value]) =>
              name !== "q" && value ? <input key={name} type="hidden" name={name} value={value} /> : null,
            )}
            <AutoSubmit />
          </form>
          <MultiFilter name="view" label={tools.filters.show} options={viewOptions} selected={filters.views} allLabel={adminCopy.common.all} />
          <MultiFilter name="brand" label={tools.filters.brand} options={brandOptions} selected={filters.brandIds.map(String)} allLabel={adminCopy.common.all} />
          <MultiFilter name="partner" label={tools.filters.partner} options={partnerOptions} selected={filters.partner} allLabel={adminCopy.common.all} />
          <UrlSelect
            name="perPage"
            label={tools.perPage}
            value={String(filters.perPage)}
            defaultValue={String(INVENTORY_PAGE_SIZE)}
            options={INVENTORY_PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }))}
          />
          <UrlSelect
            name="sort"
            label={adminCopy.common.sortBy}
            value={sortValue(filters.sort)}
            defaultValue={sortValue(B2C_SORT_DEFAULT)}
            options={
              text.filters.sorts.some((o) => o.value === sortValue(filters.sort))
                ? text.filters.sorts
                : [...text.filters.sorts, { value: sortValue(filters.sort), label: adminCopy.common.customSort }]
            }
          />
          <RefreshButton />
        </div>
        <FilterChips chips={chips} clearHref={listHref(basePath, { sort: params.sort, perPage: params.perPage, cols: params.cols }, "stock")} />
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-small text-muted">{text.count(overview.total)}</p>
        <ColumnsMenu
          label={tools.columnsButton}
          title={tools.columnsTitle}
          resetLabel={tools.columnsReset}
          moveUp={tools.moveUp}
          moveDown={tools.moveDown}
          options={B2C_COLUMNS.map((c) => ({ value: c, label: columnLabel(c) }))}
          selected={cols}
          defaults={B2C_COLUMN_DEFAULTS}
        />
      </div>
      <BulkProvider pageIds={rows.map((row) => row.id)}>
        <SelectAllCheck phone label={tools.bulk.selectAll} />
        <InventoryBulkBar scope="b2c" />
        <DataTable caption={text.metaTitle} className="mt-2">
          <THead>
            <Th className="w-12">
              <SelectAllCheck label={tools.bulk.selectAll} />
            </Th>
            <SortTh column="name" sort={filters.sort} href={sortHref}>
              {text.columns.product}
            </SortTh>
            {cols.map(headCell)}
            <Th>
              <span className="sr-only">{text.columns.actions}</span>
            </Th>
          </THead>
          <TBody>
            {rows.length === 0 && <EmptyRow colSpan={3 + cols.length}>{filtered ? adminCopy.common.noResults : text.empty}</EmptyRow>}
            {rows.map((row) => (
              <Tr key={row.id}>
                <Td>
                  <RowCheck id={row.id} name={row.name} label={tools.bulk.selectRow(row.name)} />
                </Td>
                <Td>
                  <span className="font-bold text-ink">{row.name}</span>
                  {row.packSize && <span className="ml-1.5 text-small font-semibold text-muted">{row.packSize}</span>}
                  {row.slug && <code className="block text-small text-muted">{row.slug}</code>}
                </Td>
                {cols.map((column) => bodyCell(column, row))}
                <Td>
                  <div className="max-md:mt-2 max-md:*:flex-1 md:flex md:justify-end">
                    <Link
                      href={`/admin/inventory/b2c/${row.id}`}
                      aria-label={text.manageLabel(row.packSize ? `${row.name} ${row.packSize}` : row.name)}
                      className={buttonClasses({ variant: "secondary", size: "sm" })}
                    >
                      {text.manage}
                    </Link>
                  </div>
                </Td>
              </Tr>
            ))}
          </TBody>
        </DataTable>
      </BulkProvider>
      <Pagination basePath={basePath} params={params} page={overview.page} pageCount={overview.pageCount} hash="stock" />

      <h2 className="mt-10 text-h3 text-ink">{text.recent}</h2>
      <MovementsTable rows={movements} caption={text.recent} showItem />
    </>
  );
}
