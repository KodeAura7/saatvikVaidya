import Link from "next/link";
import { Download, ImagePlus, Pencil, Plus, Search, Upload } from "lucide-react";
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
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import {
  BulkBar,
  BulkProvider,
  RowCheck,
  SelectAllCheck,
} from "@/components/admin/product-bulk";
import { AutoSubmit } from "@/components/admin/auto-submit";
import { Pagination } from "@/components/admin/pagination";
import { SortTh } from "@/components/admin/sort-header";
import { SortSelect } from "@/components/admin/sort-select";
import { ProductPreview } from "@/components/admin/product-preview";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { admin as copy } from "@/content/admin";
import { brand as brandCopy } from "@/content/brand";
import { productImport } from "@/content/product-import";
import { listHref, sortParam } from "@/lib/admin-sort";
import { productHref, productImageSrc } from "@/lib/catalogue";
import { cn } from "@/lib/cn";
import { formatNumber, formatPaise } from "@/lib/format";
import {
  ADMIN_PRODUCTS_PAGE_SIZE,
  ADMIN_PRODUCTS_PAGE_SIZES,
  PRODUCT_SORT_DEFAULT,
  listAdminProducts,
  readProductFormOptions,
  productFiltersSchema,
  type ProductLine,
} from "@/server/admin/catalogue";
import { deleteProductAction } from "./actions";
import { requireAdmin } from "@/server/auth/session";

const text = copy.catalogue;

/** The catalogue list for one product line: shop (top brands) or Build Your Brand. */
export async function CatalogueList({
  line,
  searchParams,
}: {
  line: ProductLine;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin("catalogue");
  const basePath =
    line === "brand" ? "/admin/catalogue/build-your-brand" : "/admin/catalogue";
  const lineText = text.lines[line];
  const params = await searchParams;
  const filters = productFiltersSchema.parse(params);
  const { products, total, page, pageCount } = await listAdminProducts(
    filters,
    line,
  );
  const { brands, forms } = await readProductFormOptions();
  const filtered = Boolean(
    filters.q || filters.status || filters.brand || filters.stock || filters.images,
  );
  const listParams = {
    q: filters.q,
    status: filters.status,
    brand: filters.brand ? String(filters.brand) : undefined,
    stock: filters.stock,
    images: filters.images,
    perPage:
      filters.perPage === ADMIN_PRODUCTS_PAGE_SIZE ? undefined : String(filters.perPage),
    sort: sortParam(filters.sort, PRODUCT_SORT_DEFAULT),
  };
  const sortHref = (sort: typeof filters.sort) =>
    listHref(basePath, {
      ...listParams,
      sort: sortParam(sort, PRODUCT_SORT_DEFAULT),
    });

  return (
    <>
      <AdminPageHeader
        eyebrow={text.eyebrow}
        title={lineText.title}
        description={lineText.description}
        action={
          <div className="flex flex-wrap gap-2 max-sm:flex-col">
            <Link
              href={`/admin/catalogue/import?line=${line}`}
              className={buttonClasses({ variant: "secondary" })}
            >
              <Upload aria-hidden className="size-4.5" />
              {productImport.importLink}
            </Link>
            {/* A file download, not a page: a plain link, no prefetch. */}
            <a
              href={`/admin/catalogue/export?line=${line}`}
              className={buttonClasses({ variant: "secondary" })}
            >
              <Download aria-hidden className="size-4.5" />
              {productImport.exportLink}
            </a>
            <a
              href={`/admin/catalogue/export-images?line=${line}`}
              className={buttonClasses({ variant: "secondary" })}
            >
              <Download aria-hidden className="size-4.5" />
              {text.exportPhotos}
            </a>
            <Link
              href="/admin/catalogue/brand-import"
              className={buttonClasses({ variant: "secondary" })}
            >
              <Upload aria-hidden className="size-4.5" />
              {brandCopy.catalogue.importLink}
            </Link>
            <Link
              href="/admin/catalogue/photos"
              className={buttonClasses({ variant: "secondary" })}
            >
              <ImagePlus aria-hidden className="size-4.5" />
              {text.bulkPhotos.link}
            </Link>
            <Link href="/admin/catalogue/new" className={buttonClasses()}>
              <Plus aria-hidden className="size-4.5" />
              {text.add}
            </Link>
          </div>
        }
      />
      <Notice notice={parseNotice(params.notice)} />

      <form
        method="get"
        role="search"
        aria-label={text.searchLabel}
        className="mt-6 grid gap-3 rounded-xl border border-line bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="flex flex-col">
          <label
            htmlFor="filter-q"
            className="mb-1.5 text-xs font-extrabold text-ink"
          >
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
              className={cn(inputClasses, "pl-10")}
            />
          </span>
        </div>
        <div className="flex flex-col">
          <label
            htmlFor="filter-status"
            className="mb-1.5 text-xs font-extrabold text-ink"
          >
            {text.statusFilter}
          </label>
          <select
            id="filter-status"
            name="status"
            defaultValue={filters.status ?? ""}
            className={cn(inputClasses, "cursor-pointer")}
          >
            <option value="">{copy.common.all}</option>
            <option value="active">{text.statuses.active}</option>
            <option value="hidden">{text.statuses.hidden}</option>
          </select>
        </div>
        {line !== "brand" && (
          <div className="flex flex-col">
            <label
              htmlFor="filter-brand"
              className="mb-1.5 text-xs font-extrabold text-ink"
            >
              {text.brandFilter}
            </label>
            <select
              id="filter-brand"
              name="brand"
              defaultValue={filters.brand ?? ""}
              className={cn(inputClasses, "cursor-pointer")}
            >
              <option value="">{copy.common.all}</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="flex flex-col">
          <label
            htmlFor="filter-stock"
            className="mb-1.5 text-xs font-extrabold text-ink"
          >
            {text.stockFilter}
          </label>
          <select
            id="filter-stock"
            name="stock"
            defaultValue={filters.stock ?? ""}
            className={cn(inputClasses, "cursor-pointer")}
          >
            <option value="">{copy.common.all}</option>
            <option value="in">{text.stockOptions.in}</option>
            <option value="out">{text.stockOptions.out}</option>
          </select>
        </div>
        <div className="flex flex-col">
          <label
            htmlFor="filter-images"
            className="mb-1.5 text-xs font-extrabold text-ink"
          >
            {text.imagesFilter}
          </label>
          <select
            id="filter-images"
            name="images"
            defaultValue={filters.images ?? ""}
            className={cn(inputClasses, "cursor-pointer")}
          >
            <option value="">{copy.common.all}</option>
            <option value="with">{text.imagesOptions.with}</option>
            <option value="without">{text.imagesOptions.without}</option>
          </select>
        </div>
        <div className="flex flex-col">
          <label
            htmlFor="filter-per-page"
            className="mb-1.5 text-xs font-extrabold text-ink"
          >
            {text.perPageLabel}
          </label>
          <select
            id="filter-per-page"
            name="perPage"
            defaultValue={filters.perPage}
            className={cn(inputClasses, "cursor-pointer")}
          >
            {ADMIN_PRODUCTS_PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <SortSelect id="filter-sort" sort={filters.sort} options={text.sorts} />
        <div className="flex items-end gap-2">
          <Button
            type="submit"
            variant="secondary"
            className="flex-1 sm:flex-none"
          >
            {copy.common.filter}
          </Button>
          {filtered && (
            <Link
              href={listHref(basePath, { sort: listParams.sort, perPage: listParams.perPage })}
              className={buttonClasses({ variant: "link" })}
            >
              {copy.common.clearFilters}
            </Link>
          )}
        </div>
        <AutoSubmit />
      </form>

      <p className="mt-4 text-small text-muted">{text.count(total)}</p>
      <BulkProvider pageIds={products.map((product) => product.id)}>
        <BulkBar
          line={line}
          brands={brands.map(({ id, name }) => ({ id, name }))}
          forms={forms.map(({ id, name }) => ({ id, name }))}
        />
        <DataTable caption={lineText.title} className="mt-3">
          <THead>
            <Th className="w-12">
              <SelectAllCheck />
            </Th>
            <Th className="w-16">{text.columns.image}</Th>
            <SortTh column="name" sort={filters.sort} href={sortHref}>
              {text.columns.name}
            </SortTh>
            {line !== "brand" && (
              <SortTh column="brand" sort={filters.sort} href={sortHref}>
                {text.columns.brand}
              </SortTh>
            )}
            <SortTh column="price" sort={filters.sort} href={sortHref}>
              {text.columns.prices}
            </SortTh>
            <Th>{text.columns.stock}</Th>
            <Th>{text.columns.status}</Th>
            <Th>
              <span className="sr-only">{text.columns.actions}</span>
            </Th>
          </THead>
          <TBody>
            {products.length === 0 && (
              <EmptyRow colSpan={line === "brand" ? 7 : 8}>
                {filtered ? copy.common.noResults : text.empty}
              </EmptyRow>
            )}
            {products.map((product) => (
              <Tr key={product.id}>
                <Td>
                  <RowCheck id={product.id} name={product.name} />
                </Td>
                <Td label={text.columns.image}>
                  <Link
                    href={`/admin/catalogue/${product.id}/edit`}
                    aria-label={`${copy.common.edit} ${product.name}`}
                    className="inline-block rounded-md"
                  >
                  {product.images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- our own image route
                    <img
                      src={productImageSrc(product.images[0].id)}
                      alt=""
                      className="size-10 rounded-md border border-line bg-surface-alt object-contain"
                    />
                  ) : (
                    <span
                      aria-hidden
                      className="block size-10 rounded-md bg-brand-soft"
                    />
                  )}
                  </Link>
                </Td>
                <Td>
                  <span className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/catalogue/${product.id}/edit`}
                      className="font-bold text-ink hover:text-brand hover:underline"
                    >
                      {product.name}
                    </Link>
                    {product.featured && (
                      <Badge variant="gold">{text.featured}</Badge>
                    )}
                    {product.isSample && (
                      <Badge variant="soon">{text.sample}</Badge>
                    )}
                    {product.brandEligible && (
                      <Badge variant="orange">
                        {brandCopy.catalogue.listBadge}
                      </Badge>
                    )}
                  </span>
                  <code className="block text-small text-muted">
                    {product.slug}
                  </code>
                </Td>
                {line !== "brand" && (
                  <Td label={text.columns.brand}>
                    {product.brand?.name ?? text.noBrand}
                  </Td>
                )}
                <Td label={text.columns.prices} className="whitespace-nowrap">
                  {formatPaise(product.mrpPaise)} /{" "}
                  {formatPaise(product.professionalPricePaise)}
                </Td>
                <Td label={text.columns.stock}>
                  <span className="block">
                    {text.stockShop(formatNumber(product.shopStock))}
                  </span>
                  {product.launchMakeable !== undefined && (
                    <span className="block text-small text-muted">
                      {product.launchMakeable === null
                        ? text.stockLaunchUnlimited
                        : text.stockLaunch(
                            formatNumber(product.launchMakeable),
                          )}
                    </span>
                  )}
                </Td>
                <Td label={text.columns.status}>
                  <ActiveBadge active={product.active} />
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-2 max-md:mt-2 max-md:*:flex-1 md:justify-end">
                    <Link
                      href={`/admin/catalogue/${product.id}/edit`}
                      aria-label={`${copy.common.edit} ${product.name}`}
                      className={buttonClasses({
                        variant: "secondary",
                        size: "sm",
                      })}
                    >
                      <Pencil aria-hidden className="size-4" />
                      {copy.common.edit}
                    </Link>
                    <ProductPreview
                      name={product.name}
                      href={product.active ? productHref(product.slug) : null}
                    />
                    <ConfirmDelete
                      action={deleteProductAction}
                      id={product.id}
                      name={product.name}
                    />
                  </div>
                </Td>
              </Tr>
            ))}
          </TBody>
        </DataTable>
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
