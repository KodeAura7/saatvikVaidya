import Link from "next/link";
import {
  Download,
  ImagePlus,
  Layers,
  Pencil,
  Plus,
  Search,
  Upload,
  X,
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
import { RefreshButton } from "@/components/admin/refresh-button";
import { Pagination } from "@/components/admin/pagination";
import { SortTh } from "@/components/admin/sort-header";
import {
  ColumnsMenu,
  MultiFilter,
  PriceRange,
  UrlSelect,
} from "@/components/admin/list-filters";
import {
  InlineAreas,
  InlineEditProvider,
  InlineSelect,
} from "@/components/admin/product-inline-edit";
import { ProductPhotoUpload } from "@/components/admin/product-photo-upload";
import { ProductPreview } from "@/components/admin/product-preview";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { admin as copy } from "@/content/admin";
import { brand as brandCopy } from "@/content/brand";
import { brandVariantsBulk as variantsBulkCopy } from "@/content/brand-variants-bulk";
import { productInline as productInlineCopy } from "@/content/product-inline";
import { productImport } from "@/content/product-import";
import { listHref, sortParam, sortValue } from "@/lib/admin-sort";
import {
  medicineTypes,
  productHref,
  productImageSrc,
  productSystems,
} from "@/lib/catalogue";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber, formatPaise } from "@/lib/format";
import {
  ADMIN_PRODUCTS_PAGE_SIZE,
  ADMIN_PRODUCTS_PAGE_SIZES,
  PRODUCT_SORT_DEFAULT,
  parseProductColumns,
  defaultProductColumns,
  productColumnsFor,
  listAdminProducts,
  readProductFormOptions,
  productFiltersSchema,
  type ProductColumn,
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
  const cols = parseProductColumns(params.cols, line);
  const { products, total, page, pageCount } = await listAdminProducts(
    filters,
    line,
  );
  const { brands, forms, areas } = await readProductFormOptions();
  const colsDefault = cols.join(",") === defaultProductColumns(line).join(",");
  const filtered = Boolean(
    filters.q ||
    filters.status.length ||
    filters.brand.length ||
    filters.stock.length ||
    filters.images.length ||
    filters.form.length ||
    filters.area.length ||
    filters.minPrice !== undefined ||
    filters.maxPrice !== undefined,
  );
  const listParams = {
    q: filters.q,
    status: filters.status.join(",") || undefined,
    brand: filters.brand.join(",") || undefined,
    stock: filters.stock.join(",") || undefined,
    images: filters.images.join(",") || undefined,
    form: filters.form.join(",") || undefined,
    area: filters.area.join(",") || undefined,
    minPrice:
      filters.minPrice === undefined ? undefined : String(filters.minPrice),
    maxPrice:
      filters.maxPrice === undefined ? undefined : String(filters.maxPrice),
    perPage:
      filters.perPage === ADMIN_PRODUCTS_PAGE_SIZE
        ? undefined
        : String(filters.perPage),
    sort: sortParam(filters.sort, PRODUCT_SORT_DEFAULT),
    cols: colsDefault ? undefined : cols.join(",") || "none",
  };
  const statusOptions = [
    { value: "active", label: text.statuses.active },
    { value: "hidden", label: text.statuses.hidden },
  ];
  const brandOptions = brands.map((b) => ({
    value: String(b.id),
    label: b.name,
  }));
  const formOptions = forms.map((f) => ({
    value: String(f.id),
    label: f.name,
  }));
  const areaOptions = areas.map((a) => ({
    value: String(a.id),
    label: a.name,
  }));
  // Choices for the editable cells: Top brands has Ayurveda / Unani, Build Your Brand Ayurvedic / Patent.
  const categoryOptions = (
    line === "brand" ? medicineTypes : productSystems
  ).map((value) => ({
    value,
    label: text.systems[value] ?? value,
  }));
  const stockOptions = [
    { value: "in", label: text.stockOptions.in },
    { value: "out", label: text.stockOptions.out },
  ];
  const imageOptions = [
    { value: "with", label: text.imagesOptions.with },
    { value: "without", label: text.imagesOptions.without },
  ];
  // Every picked value, as a chip that removes just that value.
  const chipGroups = [
    {
      name: "status",
      label: text.statusFilter,
      options: statusOptions,
      picked: filters.status.map(String),
    },
    ...(line !== "brand"
      ? [
          {
            name: "brand",
            label: text.brandFilter,
            options: brandOptions,
            picked: filters.brand.map(String),
          },
        ]
      : []),
    {
      name: "stock",
      label: text.stockFilter,
      options: stockOptions,
      picked: filters.stock.map(String),
    },
    {
      name: "form",
      label: text.formFilter,
      options: formOptions,
      picked: filters.form.map(String),
    },
    {
      name: "area",
      label: text.areaFilter,
      options: areaOptions,
      picked: filters.area.map(String),
    },
    {
      name: "images",
      label: text.imagesFilter,
      options: imageOptions,
      picked: filters.images.map(String),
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
    ...(filters.minPrice !== undefined || filters.maxPrice !== undefined
      ? [
          {
            key: "price",
            label: `${text.priceFilter}: ${text.priceChip(filters.minPrice, filters.maxPrice)}`,
            href: listHref(basePath, {
              ...listParams,
              minPrice: undefined,
              maxPrice: undefined,
            }),
          },
        ]
      : []),
    ...chipGroups.flatMap((group) =>
      group.picked.map((value) => {
        const optionLabel =
          group.options.find((o) => o.value === value)?.label ?? value;
        return {
          key: `${group.name}:${value}`,
          label: `${group.label}: ${optionLabel}`,
          href: listHref(basePath, {
            ...listParams,
            [group.name]:
              group.picked.filter((v) => v !== value).join(",") || undefined,
          }),
        };
      }),
    ),
  ];
  const sortHref = (sort: typeof filters.sort) =>
    listHref(basePath, {
      ...listParams,
      sort: sortParam(sort, PRODUCT_SORT_DEFAULT),
    });

  const headCell = (c: ProductColumn) => {
    switch (c) {
      case "image":
        return (
          <Th key={c} className="w-16">
            {text.columns.image}
          </Th>
        );
      case "name":
        return (
          <SortTh key={c} column="name" sort={filters.sort} href={sortHref}>
            {text.columns.name}
          </SortTh>
        );
      case "brand":
        return (
          <SortTh key={c} column="brand" sort={filters.sort} href={sortHref}>
            {text.columns.brand}
          </SortTh>
        );
      case "prices":
        return (
          <SortTh key={c} column="price" sort={filters.sort} href={sortHref}>
            {text.columns.prices}
          </SortTh>
        );
      default:
        return <Th key={c}>{text.columnLabels[c]}</Th>;
    }
  };

  const bodyCell = (c: ProductColumn, product: (typeof products)[number]) => {
    switch (c) {
      case "image":
        return (
          <Td key={c} label={text.columns.image}>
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
        );
      case "name":
        return (
          <Td key={c}>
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
              {product.isSample && <Badge variant="soon">{text.sample}</Badge>}
              {product.brandEligible && (
                <Badge variant="orange">{brandCopy.catalogue.listBadge}</Badge>
              )}
            </span>
            <code className="block text-small text-muted">{product.slug}</code>
          </Td>
        );
      case "brand":
        return (
          <Td key={c} label={text.columns.brand}>
            {product.brand?.name ?? text.noBrand}
          </Td>
        );
      case "prices":
        return (
          <Td key={c} label={text.columns.prices} className="whitespace-nowrap">
            {product.mrpPaise > 0
              ? `${formatPaise(product.mrpPaise)} / ${formatPaise(product.professionalPricePaise)}`
              : text.pricesTba}
          </Td>
        );
      case "stock":
        return (
          <Td key={c} label={text.columns.stock}>
            <span className="block">
              {text.stockShop(formatNumber(product.shopStock))}
            </span>
            {product.launchMakeable !== undefined && (
              <span className="block text-small text-muted">
                {product.launchMakeable === null
                  ? text.stockLaunchUnlimited
                  : text.stockLaunch(formatNumber(product.launchMakeable))}
              </span>
            )}
          </Td>
        );
      case "status":
        return (
          <Td key={c} label={text.columns.status}>
            <ActiveBadge active={product.active} />
          </Td>
        );
      case "form":
        return (
          <Td key={c} label={text.columnLabels[c]}>
            <InlineSelect
              productId={product.id}
              name={product.name}
              field="formId"
              fieldLabel={text.columnLabels.form}
              original={String(product.formId)}
              options={formOptions}
            />
          </Td>
        );
      case "system":
        return (
          <Td key={c} label={text.columnLabels[c]}>
            <InlineSelect
              productId={product.id}
              name={product.name}
              field="category"
              fieldLabel={text.columnLabels.system}
              original={
                product.brandEligible ? product.medicineType : product.system
              }
              options={categoryOptions}
            />
          </Td>
        );
      case "areas":
        return (
          <Td key={c} label={text.columnLabels[c]}>
            <InlineAreas
              productId={product.id}
              name={product.name}
              fieldLabel={productInlineCopy.areasLabel}
              original={product.areaIds}
              options={areaOptions}
            />
          </Td>
        );
      default:
        return (
          <Td
            key={c}
            label={text.columnLabels[c]}
            className="whitespace-nowrap"
          >
            {c === "pack" && product.packSize}
            {c === "gst" && `${product.gstRate}%`}
            {c === "hsn" && product.hsnCode}
            {c === "moq" &&
              formatNumber(
                product.brandEligible
                  ? (product.brandMinQty ?? product.moq)
                  : product.moq,
              )}
            {c === "brandPrice" &&
              (product.brandUnitPricePaise != null
                ? formatPaise(product.brandUnitPricePaise)
                : "–")}
            {c === "updated" && formatDate(product.updatedAt)}
          </Td>
        );
    }
  };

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
              data-keep-edits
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
              data-keep-edits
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
            {line === "brand" && (
              <>
                <a
                  data-keep-edits
                  href="/admin/catalogue/export-images?line=brand&variants=1"
                  className={buttonClasses({ variant: "secondary", size: "sm", className: "md:min-h-9" })}
                >
                  <Download aria-hidden className="size-4.5" />
                  {text.exportVariantPhotos}
                </a>
                <Link
                  href="/admin/catalogue/photos"
                  className={buttonClasses({ variant: "secondary", size: "sm", className: "md:min-h-9" })}
                >
                  <Upload aria-hidden className="size-4.5" />
                  {text.importVariantPhotos}
                </Link>
                <Link
                  href="/admin/catalogue/build-your-brand/variants"
                  className={buttonClasses({ variant: "secondary", size: "sm", className: "md:min-h-9" })}
                >
                  <Layers aria-hidden className="size-4.5" />
                  {variantsBulkCopy.link}
                </Link>
              </>
            )}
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
            allLabel={copy.common.all}
          />
          {line !== "brand" && (
            <MultiFilter
              name="brand"
              label={text.brandFilter}
              options={brandOptions}
              selected={filters.brand.map(String)}
              allLabel={copy.common.all}
            />
          )}
          <MultiFilter
            name="stock"
            label={text.stockFilter}
            options={stockOptions}
            selected={filters.stock}
            allLabel={copy.common.all}
          />
          <MultiFilter
            name="images"
            label={text.imagesFilter}
            options={imageOptions}
            selected={filters.images}
            allLabel={copy.common.all}
          />
          <MultiFilter
            name="form"
            label={text.formFilter}
            options={formOptions}
            selected={filters.form.map(String)}
            allLabel={copy.common.all}
          />
          <MultiFilter
            name="area"
            label={text.areaFilter}
            options={areaOptions}
            selected={filters.area.map(String)}
            allLabel={copy.common.all}
          />
          <PriceRange
            key={`${filters.minPrice}-${filters.maxPrice}`}
            label={text.priceFilter}
            minLabel={text.priceMin}
            maxLabel={text.priceMax}
            min={filters.minPrice}
            max={filters.maxPrice}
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
            label={copy.common.sortBy}
            value={sortValue(filters.sort)}
            defaultValue={sortValue(PRODUCT_SORT_DEFAULT)}
            options={
              text.sorts.some((o) => o.value === sortValue(filters.sort))
                ? text.sorts
                : [
                    ...text.sorts,
                    {
                      value: sortValue(filters.sort),
                      label: copy.common.customSort,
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
          options={productColumnsFor(line).map((c) => ({
            value: c,
            label: text.columnLabels[c],
          }))}
          selected={cols}
          defaults={defaultProductColumns(line)}
          locked={["name"]}
        />
      </div>
      <BulkProvider pageIds={products.map((product) => product.id)}>
        <BulkBar
          line={line}
          brands={brands.map(({ id, name }) => ({ id, name }))}
          forms={forms.map(({ id, name }) => ({ id, name }))}
        />
        <InlineEditProvider line={line}>
          <DataTable caption={lineText.title} className="mt-2">
            <THead>
              <Th className="w-12">
                <SelectAllCheck />
              </Th>
              {cols.map(headCell)}
              <Th>
                <span className="sr-only">{text.columns.actions}</span>
              </Th>
            </THead>
            <TBody>
              {products.length === 0 && (
                <EmptyRow colSpan={2 + cols.length}>
                  {filtered ? copy.common.noResults : text.empty}
                </EmptyRow>
              )}
              {products.map((product) => (
                <Tr key={product.id}>
                  <Td>
                    <RowCheck id={product.id} name={product.name} />
                  </Td>
                  {cols.map((c) => bodyCell(c, product))}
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
        </InlineEditProvider>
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
