import Link from "next/link";
import {
  Download,
  ImagePlus,
  Pencil,
  Plus,
  Search,
  Upload,
} from "lucide-react";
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
import { FilterPopover } from "@/components/admin/filter-popover";
import { ProductPhotoUpload } from "@/components/admin/product-photo-upload";
import { ProductPreview } from "@/components/admin/product-preview";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { admin as copy } from "@/content/admin";
import { brand as brandCopy } from "@/content/brand";
import { productImport } from "@/content/product-import";
import { listHref, sortParam } from "@/lib/admin-sort";
import { productHref, productImageSrc } from "@/lib/catalogue";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber, formatPaise } from "@/lib/format";
import {
  ADMIN_PRODUCTS_PAGE_SIZE,
  ADMIN_PRODUCTS_PAGE_SIZES,
  PRODUCT_EXTRA_COLUMNS,
  PRODUCT_SORT_DEFAULT,
  parseProductColumns,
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
  const cols = parseProductColumns(params.cols);
  const showCol = (c: (typeof PRODUCT_EXTRA_COLUMNS)[number]) =>
    cols.includes(c);
  const extraHeads = PRODUCT_EXTRA_COLUMNS.filter(showCol);
  const { products, total, page, pageCount } = await listAdminProducts(
    filters,
    line,
  );
  const { brands, forms } = await readProductFormOptions();
  const filtered = Boolean(
    filters.q ||
    filters.status ||
    filters.brand ||
    filters.stock ||
    filters.images,
  );
  const activeFilters = [
    filters.status,
    filters.brand,
    filters.stock,
    filters.images,
  ].filter(Boolean).length;
  const listParams = {
    q: filters.q,
    status: filters.status,
    brand: filters.brand ? String(filters.brand) : undefined,
    stock: filters.stock,
    images: filters.images,
    perPage:
      filters.perPage === ADMIN_PRODUCTS_PAGE_SIZE
        ? undefined
        : String(filters.perPage),
    sort: sortParam(filters.sort, PRODUCT_SORT_DEFAULT),
    cols: cols.length ? cols.join(",") : undefined,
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
          <div className="flex flex-wrap gap-2 max-sm:flex-col sm:justify-end">
            <Link
              href={`/admin/catalogue/import?line=${line}`}
              className={buttonClasses({
                variant: "secondary",
                size: "sm",
                className: "md:min-h-9",
              })}
            >
              <Upload aria-hidden className="size-4.5" />
              {productImport.importLink}
            </Link>
            {/* A file download, not a page: a plain link, no prefetch. */}
            <a
              href={`/admin/catalogue/export?line=${line}`}
              className={buttonClasses({
                variant: "secondary",
                size: "sm",
                className: "md:min-h-9",
              })}
            >
              <Download aria-hidden className="size-4.5" />
              {productImport.exportLink}
            </a>
            <a
              href={`/admin/catalogue/export-images?line=${line}`}
              className={buttonClasses({
                variant: "secondary",
                size: "sm",
                className: "md:min-h-9",
              })}
            >
              <Download aria-hidden className="size-4.5" />
              {text.exportPhotos}
            </a>
            <Link
              href="/admin/catalogue/brand-import"
              className={buttonClasses({
                variant: "secondary",
                size: "sm",
                className: "md:min-h-9",
              })}
            >
              <Upload aria-hidden className="size-4.5" />
              {brandCopy.catalogue.importLink}
            </Link>
            <Link
              href="/admin/catalogue/photos"
              className={buttonClasses({
                variant: "secondary",
                size: "sm",
                className: "md:min-h-9",
              })}
            >
              <ImagePlus aria-hidden className="size-4.5" />
              {text.bulkPhotos.link}
            </Link>
            <Link
              href="/admin/catalogue/new"
              className={buttonClasses({ size: "sm", className: "md:min-h-9" })}
            >
              <Plus aria-hidden className="size-4.5" />
              {text.add}
            </Link>
          </div>
        }
      />
      <Notice notice={parseNotice(params.notice)} />

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-3 shadow-card">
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
          {/* The filters set in the window stay while the search changes. */}
          {Object.entries(listParams).map(([name, value]) =>
            name !== "q" && value ? (
              <input key={name} type="hidden" name={name} value={value} />
            ) : null,
          )}
          <AutoSubmit />
        </form>
        <FilterPopover basePath={basePath} activeCount={activeFilters}>
          <div className="flex flex-col">
            <label
              htmlFor="filter-status"
              className="mb-1 text-xs font-extrabold text-ink"
            >
              {text.statusFilter}
            </label>
            <select
              id="filter-status"
              name="status"
              defaultValue={filters.status ?? ""}
              className={cn(inputClasses, "h-10 cursor-pointer text-sm")}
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
                className="mb-1 text-xs font-extrabold text-ink"
              >
                {text.brandFilter}
              </label>
              <select
                id="filter-brand"
                name="brand"
                defaultValue={filters.brand ?? ""}
                className={cn(inputClasses, "h-10 cursor-pointer text-sm")}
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
              className="mb-1 text-xs font-extrabold text-ink"
            >
              {text.stockFilter}
            </label>
            <select
              id="filter-stock"
              name="stock"
              defaultValue={filters.stock ?? ""}
              className={cn(inputClasses, "h-10 cursor-pointer text-sm")}
            >
              <option value="">{copy.common.all}</option>
              <option value="in">{text.stockOptions.in}</option>
              <option value="out">{text.stockOptions.out}</option>
            </select>
          </div>
          <div className="flex flex-col">
            <label
              htmlFor="filter-images"
              className="mb-1 text-xs font-extrabold text-ink"
            >
              {text.imagesFilter}
            </label>
            <select
              id="filter-images"
              name="images"
              defaultValue={filters.images ?? ""}
              className={cn(inputClasses, "h-10 cursor-pointer text-sm")}
            >
              <option value="">{copy.common.all}</option>
              <option value="with">{text.imagesOptions.with}</option>
              <option value="without">{text.imagesOptions.without}</option>
            </select>
          </div>
          <div className="flex flex-col">
            <label
              htmlFor="filter-per-page"
              className="mb-1 text-xs font-extrabold text-ink"
            >
              {text.perPageLabel}
            </label>
            <select
              id="filter-per-page"
              name="perPage"
              defaultValue={filters.perPage}
              className={cn(inputClasses, "h-10 cursor-pointer text-sm")}
            >
              {ADMIN_PRODUCTS_PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <SortSelect
            id="filter-sort"
            sort={filters.sort}
            options={text.sorts}
          />
          <fieldset className="sm:col-span-2">
            <legend className="mb-1 text-xs font-extrabold text-ink">
              {text.moreColumns}
            </legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {PRODUCT_EXTRA_COLUMNS.filter(
                (c) => c !== "brandPrice" || line === "brand",
              ).map((c) => (
                <label
                  key={c}
                  className="flex cursor-pointer items-center gap-2 text-sm text-ink"
                >
                  <input
                    type="checkbox"
                    name="cols"
                    value={c}
                    defaultChecked={showCol(c)}
                    className="size-4 accent-brand"
                  />
                  {text.extraColumns[c]}
                </label>
              ))}
            </div>
          </fieldset>
        </FilterPopover>
        {filtered && (
          <Link
            href={listHref(basePath, {
              sort: listParams.sort,
              perPage: listParams.perPage,
            })}
            className={buttonClasses({ variant: "link" })}
          >
            {copy.common.clearFilters}
          </Link>
        )}
      </div>

      <p className="mt-3 text-[13px] text-muted">{text.count(total)}</p>
      <BulkProvider pageIds={products.map((product) => product.id)}>
        <BulkBar
          line={line}
          brands={brands.map(({ id, name }) => ({ id, name }))}
          forms={forms.map(({ id, name }) => ({ id, name }))}
        />
        <DataTable caption={lineText.title} className="mt-2">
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
            {extraHeads.map((c) => (
              <Th key={c}>{text.extraColumns[c]}</Th>
            ))}
            <Th>
              <span className="sr-only">{text.columns.actions}</span>
            </Th>
          </THead>
          <TBody>
            {products.length === 0 && (
              <EmptyRow
                colSpan={(line === "brand" ? 7 : 8) + extraHeads.length}
              >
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
                        className="size-8 rounded-md border border-line bg-surface-alt object-contain"
                      />
                    ) : (
                      <span
                        aria-hidden
                        className="block size-8 rounded-md bg-brand-soft"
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
                    {product.comingSoon && (
                      <Badge variant="soon">{text.comingSoonBadge}</Badge>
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
                  {product.mrpPaise > 0
                    ? `${formatPaise(product.mrpPaise)} / ${formatPaise(product.professionalPricePaise)}`
                    : text.pricesTba}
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
                {extraHeads.map((c) => (
                  <Td
                    key={c}
                    label={text.extraColumns[c]}
                    className="whitespace-nowrap"
                  >
                    {c === "form" && product.form.name}
                    {c === "pack" && product.packSize}
                    {c === "gst" && `${product.gstRate}%`}
                    {c === "hsn" && product.hsnCode}
                    {c === "moq" &&
                      formatNumber(
                        product.brandEligible
                          ? (product.brandMinQty ?? product.moq)
                          : product.moq,
                      )}
                    {c === "system" &&
                      (text.systems[
                        product.brandEligible
                          ? product.medicineType
                          : product.system
                      ] ??
                        "")}
                    {c === "brandPrice" &&
                      (product.brandUnitPricePaise != null
                        ? formatPaise(product.brandUnitPricePaise)
                        : "–")}
                    {c === "updated" && formatDate(product.updatedAt)}
                  </Td>
                ))}
                <Td>
                  <div className="flex gap-1.5 max-md:mt-2 max-md:flex-wrap max-md:*:flex-1 md:flex-nowrap md:justify-end">
                    <Link
                      href={`/admin/catalogue/${product.id}/edit`}
                      aria-label={`${copy.common.edit} ${product.name}`}
                      title={copy.common.edit}
                      className={buttonClasses({
                        variant: "secondary",
                        size: "sm",
                        className: "md:min-h-8 md:gap-0 md:px-2",
                      })}
                    >
                      <Pencil aria-hidden className="size-4" />
                      <span className="md:sr-only">{copy.common.edit}</span>
                    </Link>
                    <ProductPhotoUpload
                      productId={product.id}
                      name={product.name}
                      imageCount={product.imageCount}
                      variants={product.variants}
                    />
                    <ProductPreview
                      name={product.name}
                      href={product.active ? productHref(product.slug) : null}
                    />
                    <ConfirmDelete
                      action={deleteProductAction}
                      id={product.id}
                      name={product.name}
                      compact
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
