import type { Metadata } from "next";
import Link from "next/link";
import { Download, Plus, Search, Upload } from "lucide-react";
import { ActionMenu } from "@/components/admin/action-menu";
import { AutoSubmit } from "@/components/admin/auto-submit";
import { DataTable, EmptyRow, TBody, THead, Td, Th, Tr } from "@/components/admin/data-table";
import { FilterBar, FilterSearch, FilterSelect } from "@/components/admin/filter-bar";
import { FilterChips } from "@/components/admin/filter-chips";
import { InventoryBulkBar } from "@/components/admin/inventory-bulk";
import { ColumnsMenu, MultiFilter, UrlSelect } from "@/components/admin/list-filters";
import { BulkProvider, RowCheck, SelectAllCheck } from "@/components/admin/product-bulk";
import { RefreshButton } from "@/components/admin/refresh-button";
import { InventoryStats } from "@/components/admin/inventory-stats";
import { InventoryTabs } from "@/components/admin/inventory-tabs";
import { MovementsTable } from "@/components/admin/inventory-movements";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Pagination } from "@/components/admin/pagination";
import { SortTh } from "@/components/admin/sort-header";
import { SortSelect } from "@/components/admin/sort-select";
import { inputClasses } from "@/components/ui/field";
import { inventoryTools as tools } from "@/content/inventory-tools";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { admin as adminCopy } from "@/content/admin";
import { inventory as copy } from "@/content/inventory";
import { listHref, sortParam, sortValue } from "@/lib/admin-sort";
import { formatNumber } from "@/lib/format";
import { componentTypes, formatQuantity } from "@/lib/inventory";
import {
  B2B_COLUMNS,
  B2B_COLUMN_DEFAULTS,
  CAN_MAKE_SORT_DEFAULT,
  COMPONENT_FILTER_STATUSES,
  COMPONENT_SORT_DEFAULT,
  INVENTORY_PAGE_SIZE,
  INVENTORY_PAGE_SIZES,
  RECIPE_VIEWS,
  filterB2b,
  parseB2bFilters,
  parseInventoryColumns,
  readB2bOverview,
  type B2bColumn,
} from "@/server/admin/inventory";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: copy.b2b.metaTitle };

const text = copy.b2b;
const basePath = "/admin/inventory/b2b";

export default async function B2bInventoryPage({ searchParams }: PageProps<"/admin/inventory/b2b">) {
  await requireAdmin("inventory");
  const query = await searchParams;
  const filters = parseB2bFilters(query);
  const cols = parseInventoryColumns(query.cols, B2B_COLUMNS, B2B_COLUMN_DEFAULTS);
  const overview = await readB2bOverview();
  const { movements } = overview;
  const { allComponents, components, componentPage, componentPageCount, products, productTotal, page, pageCount } = filterB2b(overview, filters);
  const low = overview.components.filter((component) => component.low).length;
  const noRecipe = overview.canMake.filter((product) => product.lineCount === 0).length;

  // Each list keeps the other list's filters in its links and forms.
  const colsDefault = cols.join(",") === B2B_COLUMN_DEFAULTS.join(",");
  const componentParams = {
    q: filters.q ?? undefined,
    type: filters.types.join(",") || undefined,
    status: filters.statuses.join(",") || undefined,
    perPage: filters.perPage === INVENTORY_PAGE_SIZE ? undefined : String(filters.perPage),
    sort: sortParam(filters.sort, COMPONENT_SORT_DEFAULT),
    cols: colsDefault ? undefined : cols.join(",") || "none",
  };
  const productParams = {
    pq: filters.pq ?? undefined,
    recipe: filters.recipe === "all" ? undefined : filters.recipe,
    psort: sortParam(filters.psort, CAN_MAKE_SORT_DEFAULT),
  };
  const componentsFiltered = Boolean(componentParams.q || componentParams.type || componentParams.status);
  const productsFiltered = Boolean(productParams.pq || productParams.recipe);
  const ppage = page > 1 ? String(page) : undefined;
  const typeOptions = componentTypes.map((type) => ({ value: type, label: copy.componentTypes[type] ?? type }));
  const statusOptions = COMPONENT_FILTER_STATUSES.map((status) => ({ value: status, label: text.components.filters.statuses[status] }));
  const chipGroups = [
    { name: "type", label: tools.filters.type, options: typeOptions, picked: filters.types as string[] },
    { name: "status", label: tools.filters.status, options: statusOptions, picked: filters.statuses as string[] },
  ];
  const chipHref = (changes: Record<string, string | undefined>) =>
    listHref(basePath, { ...componentParams, ...productParams, ppage, ...changes }, "components");
  const chips = [
    ...(filters.q ? [{ key: "q", label: `${tools.searchLabel}: ${filters.q}`, href: chipHref({ q: undefined }) }] : []),
    ...chipGroups.flatMap((group) =>
      group.picked.map((value) => ({
        key: `${group.name}:${value}`,
        label: `${group.label}: ${group.options.find((o) => o.value === value)?.label ?? value}`,
        href: chipHref({ [group.name]: group.picked.filter((v) => v !== value).join(",") || undefined }),
      })),
    ),
  ];
  const exportParams = { q: componentParams.q, type: componentParams.type, status: componentParams.status, scope: "b2b" };
  const columnLabel = (column: B2bColumn) => tools.columns.b2b[column];
  const sortKeyOf: Partial<Record<B2bColumn, "type" | "onHand" | "reserved" | "available" | "usedBy">> = {
    type: "type",
    onHand: "onHand",
    reserved: "reserved",
    available: "available",
    usedBy: "usedBy",
  };
  const sortHref = (sort: typeof filters.sort) =>
    listHref(basePath, { ...componentParams, ...productParams, ppage, sort: sortParam(sort, COMPONENT_SORT_DEFAULT) }, "components");
  const headCell = (column: B2bColumn) => {
    const key = sortKeyOf[column];
    return key ? (
      <SortTh key={column} column={key} sort={filters.sort} href={sortHref}>
        {columnLabel(column)}
      </SortTh>
    ) : (
      <Th key={column}>{columnLabel(column)}</Th>
    );
  };
  const bodyCell = (column: B2bColumn, component: (typeof components)[number]) => {
    switch (column) {
      case "type":
        return (
          <Td key={column} label={columnLabel(column)}>
            {copy.kinds[component.kind]}
            {component.componentType && component.componentType !== "base" && (
              <span className="block text-small text-muted">{copy.componentTypes[component.componentType] ?? component.componentType}</span>
            )}
          </Td>
        );
      case "sku":
        return (
          <Td key={column} label={columnLabel(column)}>
            {component.sku ?? "–"}
          </Td>
        );
      case "onHand":
        return (
          <Td key={column} label={columnLabel(column)}>
            {formatQuantity(component.onHand, component.unit)}
          </Td>
        );
      case "reserved":
        return (
          <Td key={column} label={columnLabel(column)}>
            {formatQuantity(component.reserved, component.unit)}
          </Td>
        );
      case "available":
        return (
          <Td key={column} label={columnLabel(column)} className="font-bold text-ink">
            {formatQuantity(component.available, component.unit)}
          </Td>
        );
      case "threshold":
        return (
          <Td key={column} label={columnLabel(column)}>
            {formatQuantity(component.lowThreshold, component.unit)}
          </Td>
        );
      case "usedBy":
        return (
          <Td key={column} label={columnLabel(column)}>
            {formatNumber(component.usedBy)}
          </Td>
        );
      default:
        return (
          <Td key={column} label={columnLabel(column)}>
            <span className="flex flex-wrap gap-1.5">
              {!component.active && <Badge variant="soon">{text.components.inactive}</Badge>}
              {component.madeToOrder && <Badge variant="blue">{text.components.madeToOrder}</Badge>}
              {component.low && <Badge variant="orange">{text.components.low}</Badge>}
              {component.available < 0 && <Badge variant="live">{text.components.short}</Badge>}
              {component.active && !component.low && !component.madeToOrder && component.available >= 0 && (
                <Badge variant="brand">{text.components.ok}</Badge>
              )}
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
              items={[{ href: "/admin/inventory/import?scope=b2b", label: tools.menus.importStock, icon: <Upload className="size-4" /> }]}
            />
            <ActionMenu
              label={tools.menus.export}
              icon={<Download aria-hidden className="size-4.5" />}
              items={[
                { href: listHref("/admin/inventory/export", exportParams), label: tools.menus.exportList, icon: <Download className="size-4" />, download: true },
                { href: "/admin/inventory/export?scope=b2b&all=1", label: tools.menus.exportAll, icon: <Download className="size-4" />, download: true },
              ]}
            />
            <Link href="/admin/inventory/b2b/new" className={buttonClasses()}>
              <Plus aria-hidden className="size-4.5" />
              {text.components.add}
            </Link>
          </div>
        }
      />
      <InventoryTabs active="b2b" />
      <p className="mt-4 max-w-3xl text-sm text-muted">{text.intro}</p>
      <InventoryStats
        label={text.metaTitle}
        stats={[
          { label: text.components.title, value: formatNumber(overview.components.length), href: listHref(basePath, productParams, "components") },
          {
            label: text.components.low,
            value: formatNumber(low),
            warn: low > 0,
            href: listHref(basePath, { ...productParams, status: "low" }, "components"),
          },
          {
            label: text.canMake.title,
            value: formatNumber(overview.canMake.length - noRecipe),
            href: listHref(basePath, { ...componentParams, recipe: "set" }, "can-make"),
          },
          {
            label: text.canMake.none,
            value: formatNumber(noRecipe),
            warn: noRecipe > 0,
            href: listHref(basePath, { ...componentParams, recipe: "none" }, "can-make"),
          },
        ]}
      />

      <h2 id="components" className="mt-8 scroll-mt-24 text-h3 text-ink">
        {text.components.title}
      </h2>
      <div className="mt-3 rounded-lg border border-line bg-surface p-3 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <form method="get" action={`${basePath}#components`} role="search" aria-label={text.components.filters.label} className="min-w-52 flex-1">
            <label htmlFor="component-q" className="sr-only">
              {text.components.filters.search}
            </label>
            <span className="relative block">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted" />
              <input
                id="component-q"
                type="search"
                name="q"
                defaultValue={filters.q ?? ""}
                placeholder={text.components.filters.searchPlaceholder}
                maxLength={100}
                className={cn(inputClasses, "h-10 pl-10 text-sm")}
              />
            </span>
            {/* The picked filters, and the other list's, stay while the search changes. */}
            {Object.entries({ ...componentParams, ...productParams, ppage }).map(([name, value]) =>
              name !== "q" && value ? <input key={name} type="hidden" name={name} value={value} /> : null,
            )}
            <AutoSubmit />
          </form>
          <MultiFilter name="type" label={tools.filters.type} options={typeOptions} selected={filters.types} allLabel={adminCopy.common.all} />
          <MultiFilter name="status" label={tools.filters.status} options={statusOptions} selected={filters.statuses} allLabel={adminCopy.common.all} />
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
            defaultValue={sortValue(COMPONENT_SORT_DEFAULT)}
            options={
              text.components.sorts.some((o) => o.value === sortValue(filters.sort))
                ? text.components.sorts
                : [...text.components.sorts, { value: sortValue(filters.sort), label: adminCopy.common.customSort }]
            }
          />
          <RefreshButton />
        </div>
        <FilterChips
          chips={chips}
          clearHref={listHref(basePath, { ...productParams, ppage, sort: componentParams.sort, perPage: componentParams.perPage, cols: componentParams.cols }, "components")}
        />
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-small text-muted">{text.components.shown(allComponents.length, overview.components.length)}</p>
        <ColumnsMenu
          label={tools.columnsButton}
          title={tools.columnsTitle}
          resetLabel={tools.columnsReset}
          moveUp={tools.moveUp}
          moveDown={tools.moveDown}
          options={B2B_COLUMNS.map((c) => ({ value: c, label: columnLabel(c) }))}
          selected={cols}
          defaults={B2B_COLUMN_DEFAULTS}
        />
      </div>
      <BulkProvider pageIds={components.map((component) => component.id)}>
        <SelectAllCheck phone label={tools.bulk.selectAll} />
        <InventoryBulkBar scope="b2b" />
        <DataTable caption={text.components.title} className="mt-2">
          <THead>
            <Th className="w-12">
              <SelectAllCheck label={tools.bulk.selectAll} />
            </Th>
            <SortTh column="name" sort={filters.sort} href={sortHref}>
              {text.components.columns.name}
            </SortTh>
            {cols.map(headCell)}
            <Th>
              <span className="sr-only">{text.components.columns.actions}</span>
            </Th>
          </THead>
          <TBody>
            {components.length === 0 && (
              <EmptyRow colSpan={3 + cols.length}>{componentsFiltered ? adminCopy.common.noResults : text.components.empty}</EmptyRow>
            )}
            {components.map((component) => (
              <Tr key={component.id}>
                <Td>
                  <RowCheck id={component.id} name={component.name} label={tools.bulk.selectRow(component.name)} />
                </Td>
                <Td>
                  <span className="font-bold text-ink">{component.name}</span>
                  <span className="block text-small text-muted">{text.components.usedBy(component.usedBy)}</span>
                </Td>
                {cols.map((column) => bodyCell(column, component))}
                <Td>
                  <div className="max-md:mt-2 max-md:*:flex-1 md:flex md:justify-end">
                    <Link
                      href={`/admin/inventory/b2b/${component.id}`}
                      aria-label={text.components.manageLabel(component.name)}
                      className={buttonClasses({ variant: "secondary", size: "sm" })}
                    >
                      {text.components.manage}
                    </Link>
                  </div>
                </Td>
              </Tr>
            ))}
          </TBody>
        </DataTable>
      </BulkProvider>
      <Pagination
        basePath={basePath}
        params={{ ...componentParams, ...productParams, ppage }}
        page={componentPage}
        pageCount={componentPageCount}
        pageParam="cpage"
        hash="components"
      />

      <h2 id="can-make" className="mt-10 scroll-mt-24 text-h3 text-ink">
        {text.canMake.title}
      </h2>
      <p className="mt-1 text-small text-muted">{text.canMake.help}</p>
      <FilterBar
        label={text.canMake.filters.label}
        action={`${basePath}#can-make`}
        hidden={{ ...componentParams, cpage: componentPage > 1 ? String(componentPage) : undefined }}
        className="sm:grid-cols-2 lg:grid-cols-[2fr_1.2fr_1.3fr_auto]"
      >
        <FilterSearch
          id="product-q"
          name="pq"
          label={text.canMake.filters.search}
          placeholder={text.canMake.filters.searchPlaceholder}
          value={filters.pq}
        />
        <FilterSelect
          id="product-recipe"
          name="recipe"
          label={text.canMake.filters.recipe}
          value={filters.recipe}
          options={RECIPE_VIEWS.map((view) => ({ value: view, label: text.canMake.filters.recipes[view] }))}
        />
        <SortSelect id="product-sort" name="psort" sort={filters.psort} options={text.canMake.sorts} />
        <div className="flex items-end gap-2">
          <Button type="submit" variant="secondary" className="flex-1 sm:flex-none">
            {adminCopy.common.filter}
          </Button>
          {productsFiltered && (
            <Link href={listHref(basePath, { ...componentParams, cpage: componentPage > 1 ? String(componentPage) : undefined, psort: productParams.psort }, "can-make")} className={buttonClasses({ variant: "link" })}>
              {adminCopy.common.clearFilters}
            </Link>
          )}
        </div>
      </FilterBar>
      <p className="mt-4 text-small text-muted">{text.canMake.shown(productTotal, overview.canMake.length)}</p>
      <DataTable caption={text.canMake.title} className="mt-3">
        <THead>
          {(
            [
              ["name", text.canMake.columns.product],
              ["recipe", text.canMake.columns.recipe],
              ["canMake", text.canMake.columns.canMake],
            ] as const
          ).map(([column, label]) => (
            <SortTh
              key={column}
              column={column}
              sort={filters.psort}
              href={(sort) => listHref(basePath, { ...componentParams, ...productParams, psort: sortParam(sort, CAN_MAKE_SORT_DEFAULT) }, "can-make")}
            >
              {label}
            </SortTh>
          ))}
          <Th>{text.canMake.columns.limitedBy}</Th>
          <Th>
            <span className="sr-only">{text.canMake.columns.actions}</span>
          </Th>
        </THead>
        <TBody>
          {products.length === 0 && (
            <EmptyRow colSpan={5}>{productsFiltered ? adminCopy.common.noResults : text.canMake.empty}</EmptyRow>
          )}
          {products.map((product) => (
            <Tr key={product.id}>
              <Td>
                <span className="font-bold text-ink">{product.name}</span>
                <span className="block text-small text-muted">{product.packSize}</span>
              </Td>
              <Td label={text.canMake.columns.recipe}>
                {product.lineCount === 0 ? <Badge variant="orange">{text.canMake.none}</Badge> : text.canMake.lines(product.lineCount)}
              </Td>
              <Td label={text.canMake.columns.canMake} className="font-bold text-ink">
                {product.lineCount === 0
                  ? "–"
                  : product.makeable === null
                    ? text.canMake.noLimit
                    : text.canMake.units(product.makeable, product.unitLabel)}
              </Td>
              <Td label={text.canMake.columns.limitedBy}>{product.limitedBy ?? "–"}</Td>
              <Td>
                <div className="max-md:mt-2 max-md:*:flex-1 md:flex md:justify-end">
                  <Link
                    href={`/admin/inventory/b2b/recipes/${product.id}`}
                    aria-label={product.lineCount === 0 ? text.canMake.addLabel(product.name) : text.canMake.editLabel(product.name)}
                    className={buttonClasses({ variant: "secondary", size: "sm" })}
                  >
                    {product.lineCount === 0 ? text.canMake.add : text.canMake.edit}
                  </Link>
                </div>
              </Td>
            </Tr>
          ))}
        </TBody>
      </DataTable>
      <Pagination
        basePath={basePath}
        params={{ ...componentParams, ...productParams, cpage: componentPage > 1 ? String(componentPage) : undefined }}
        page={page}
        pageCount={pageCount}
        pageParam="ppage"
        hash="can-make"
      />

      <h2 className="mt-10 text-h3 text-ink">{text.recent}</h2>
      <MovementsTable rows={movements} caption={text.recent} showItem />
    </>
  );
}
