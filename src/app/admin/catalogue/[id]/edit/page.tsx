import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { ActivityList } from "@/components/admin/activity-list";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { Notice, parseNotice } from "@/components/admin/notice";
import { AdminPageHeader } from "@/components/admin/page-header";
import { ProductForm } from "@/components/admin/product-form";
import { ProductImages } from "@/components/admin/product-images";
import { ProductSections } from "@/components/admin/product-sections";
import { ProductSizes } from "@/components/admin/product-sizes";
import { FormAlert } from "@/components/site/auth/form-alert";
import { buttonClasses } from "@/components/ui/button";
import { admin as copy } from "@/content/admin";
import { toBrandVariants } from "@/lib/brand-theme";
import { brand as brandCopy } from "@/content/brand";
import { productHref, productImageSrc } from "@/lib/catalogue";
import {
  getAdminProduct,
  parseDeleteBlock,
  productFormValues,
  readProductFormOptions,
} from "@/server/admin/catalogue";
import { readActivity } from "@/server/admin/audit";
import { readAdminSizes, sizeNotices } from "@/server/admin/product-sizes";
import { intId } from "@/server/admin/form";
import { requireAdmin } from "@/server/auth/session";
import {
  addSizeAction,
  changeSizeAction,
  linkSizeAction,
  deleteProductAction,
  deleteProductImageAction,
  moveProductImageAction,
  updateProductAction,
  saveSectionsAction,
  saveVariantsAction,
  updateProductImageAction,
} from "../../actions";

export const metadata: Metadata = { title: copy.catalogue.metaTitle };

export default async function EditProductPage({
  params,
  searchParams,
}: PageProps<"/admin/catalogue/[id]/edit">) {
  await requireAdmin("catalogue");
  const id = intId.safeParse((await params).id);
  const product = id.success ? await getAdminProduct(id.data) : null;
  if (!product) notFound();
  const [options, activity, query, sizes] = await Promise.all([
    readProductFormOptions(),
    readActivity({ resource: "Product", resourceId: String(product.id), take: 8 }),
    searchParams,
    readAdminSizes(product.id),
  ]);
  const deleteBlock = parseDeleteBlock(query.blocked);
  const sizeNotice = sizeNotices.find((key) => key === query.notice) ?? null;

  return (
    <>
      <AdminPageHeader
        eyebrow={copy.catalogue.eyebrow}
        title={copy.catalogue.editTitle(product.name)}
        action={
          <div className="flex flex-wrap gap-2 max-sm:*:flex-1">
            {product.active && (
              <Link
                href={productHref(product.slug)}
                className={buttonClasses({ variant: "secondary" })}
              >
                {copy.catalogue.view}
                <ExternalLink aria-hidden className="size-4" />
              </Link>
            )}
            <ConfirmDelete action={deleteProductAction} id={product.id} name={product.name} size="md" />
          </div>
        }
      />
      <Notice notice={parseNotice(query.notice)} />
      {deleteBlock && (
        <FormAlert tone="error" className="mt-6">
          {copy.catalogue.deleteBlocked[deleteBlock]}
        </FormAlert>
      )}
      <ProductImages
        productId={product.id}
        images={product.images.map((image) => ({
          id: image.id,
          src: productImageSrc(image.id),
          alt: image.alt,
          variant: image.variant,
        }))}
        variants={
          product.brandEligible ||
          product.images.some((image) => image.variant !== null)
        }
        variantList={toBrandVariants(product.variants, brandCopy.customise.themes)}
        variantsAction={saveVariantsAction.bind(null, product.id)}
        moveAction={moveProductImageAction}
        deleteAction={deleteProductImageAction}
        altAction={updateProductImageAction}
      />
      <ProductForm
        // A fresh form after each save, so it starts from the saved values.
        key={product.updatedAt.toISOString()}
        mode="edit"
        action={updateProductAction.bind(null, product.id)}
        initial={productFormValues(product)}
        options={options}
      />
      {sizes && (
        <ProductSizes
          // Fresh forms after a size is added or linked elsewhere.
          key={sizes.sizes.map((size) => size.id).join("-")}
          productId={product.id}
          data={sizes}
          notice={sizeNotice}
          addAction={addSizeAction.bind(null, product.id)}
          linkAction={linkSizeAction.bind(null, product.id)}
          changeAction={changeSizeAction.bind(null, product.id)}
        />
      )}
      <ProductSections
        sections={product.sections}
        action={saveSectionsAction.bind(null, product.id)}
      />
      <section
        aria-labelledby="product-activity"
        className="mt-8 rounded-xl border border-line bg-surface p-5 shadow-card sm:p-6"
      >
        <h2 id="product-activity" className="text-h3 text-ink">
          {copy.catalogue.activityTitle}
        </h2>
        <ActivityList items={activity} empty={copy.catalogue.activityEmpty} />
      </section>
    </>
  );
}
