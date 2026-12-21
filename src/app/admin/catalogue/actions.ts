"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { admin as copy } from "@/content/admin";
import {
  createProduct,
  deleteProduct,
  deleteProductImage,
  imageAltSchema,
  imageShopUseSchema,
  imageVariantSchema,
  moveProductImage,
  parseProductForm,
  parseSectionsForm,
  parseVariantsForm,
  saveProductSections,
  saveProductVariants,
  updateProduct,
  updateProductImageDetails,
} from "@/server/admin/catalogue";
import { formValues, intId, type FormState } from "@/server/admin/form";
import {
  addProductSize,
  linkProductSize,
  makeMainSize,
  parseAddSizeForm,
  parseNewProductSizes,
  readAdminSizes,
  unlinkProductSize,
} from "@/server/admin/product-sizes";
import { requireAdmin } from "@/server/auth/session";

// Server actions for /admin/catalogue. Each checks the admin session itself
// and validates with Zod. Catalogue pages read the database on every request,
// so only the admin pages need refreshing. Image uploads go through
// /api/admin/products/[id]/images instead (server actions cap bodies at 1 MB).

const editPath = (id: number) => `/admin/catalogue/${id}/edit`;

function afterChange() {
  revalidatePath("/admin", "layout");
  revalidatePath("/products", "layout");
  revalidatePath("/launch", "layout");
}

export async function createProductAction(
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireAdmin("catalogue");
  const values = formValues(formData);
  const parsed = parseProductForm(values);
  // The "Other sizes" rows are checked with the rest, so one save shows every error.
  const sizes = parseNewProductSizes(
    values,
    values.packSize ?? "",
    parsed.success ? parsed.data.brandEligible : values.brandEligible === "on",
  );
  if (!parsed.success || !sizes.ok) {
    return {
      status: "error",
      fieldErrors: {
        ...(parsed.success ? {} : parsed.fieldErrors),
        ...(sizes.ok ? {} : sizes.fieldErrors),
      },
      values,
    };
  }
  const result = await createProduct(parsed.data, user.id);
  if (!result.ok) return { status: "error", fieldErrors: result.fieldErrors, values };
  // Each other size is its own product linked to this one (the Sizes panel).
  let sizesFailed = false;
  for (const size of sizes.data) {
    const added = await addProductSize(result.id, size, user.id);
    if (!added?.ok) {
      console.error("[catalogue] could not add size on create", { productId: result.id, size: size.packSize });
      sizesFailed = true;
    }
  }
  afterChange();
  // Straight to the edit page, where images can be added.
  redirect(`${editPath(result.id)}?notice=${sizesFailed ? "size-partial#sizes" : "created"}`);
}

export async function updateProductAction(
  rawId: number,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireAdmin("catalogue");
  const id = intId.safeParse(rawId);
  if (!id.success) notFound();
  const values = formValues(formData);
  const parsed = parseProductForm(values);
  if (!parsed.success) {
    return { status: "error", fieldErrors: parsed.fieldErrors, values };
  }
  const result = await updateProduct(id.data, parsed.data, user.id);
  if (!result) return { status: "error", message: copy.common.notFound };
  if (!result.ok) return { status: "error", fieldErrors: result.fieldErrors, values };
  afterChange();
  redirect("/admin/catalogue?notice=saved");
}

export async function deleteProductAction(formData: FormData): Promise<void> {
  const { user } = await requireAdmin("catalogue");
  const id = intId.safeParse(formData.get("id"));
  if (!id.success) notFound();
  const result = await deleteProduct(id.data, user.id);
  if (!result) notFound();
  if (!result.ok) redirect(`${editPath(id.data)}?blocked=${result.reason}`);
  afterChange();
  redirect(`/admin/catalogue${result.brandEligible ? "/build-your-brand" : ""}?notice=deleted`);
}

export async function deleteProductImageAction(formData: FormData): Promise<void> {
  const { user } = await requireAdmin("catalogue");
  const id = intId.safeParse(formData.get("id"));
  if (!id.success) notFound();
  const result = await deleteProductImage(id.data, user.id);
  if (!result) notFound();
  afterChange();
  redirect(`${editPath(result.productId)}?notice=deleted#images`);
}

const moveSchema = z.object({
  id: intId,
  direction: z.enum(["up", "down"]),
});

export async function moveProductImageAction(formData: FormData): Promise<void> {
  const { user } = await requireAdmin("catalogue");
  const parsed = moveSchema.safeParse({
    id: formData.get("id"),
    direction: formData.get("direction"),
  });
  if (!parsed.success) notFound();
  const result = await moveProductImage(parsed.data.id, parsed.data.direction, user.id);
  if (!result) notFound();
  afterChange();
}

export async function updateProductImageAction(
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireAdmin("catalogue");
  const id = intId.safeParse(formData.get("id"));
  if (!id.success) notFound();
  const alt = imageAltSchema.safeParse(formData.get("alt"));
  const variant = imageVariantSchema.safeParse(formData.get("variant"));
  const shopUse = imageShopUseSchema.safeParse(formData.get("shopUse"));
  if (!alt.success || !variant.success || !shopUse.success) {
    return {
      status: "error",
      fieldErrors: {
        ...(alt.success ? {} : { alt: copy.catalogue.images.errors.alt }),
        ...(variant.success
          ? {}
          : { variant: copy.catalogue.images.errors.variant }),
      },
      values: formValues(formData),
    };
  }
  const result = await updateProductImageDetails(
    id.data,
    { alt: alt.data, variant: variant.data, shopUse: shopUse.data ?? null },
    user.id,
  );
  if (!result) return { status: "error", message: copy.common.notFound };
  if ("error" in result) {
    return {
      status: "error",
      fieldErrors: { variant: copy.catalogue.images.errors.variant },
      values: formValues(formData),
    };
  }
  afterChange();
  return { status: "success", message: copy.common.notices.saved };
}

/** Saves a Build Your Brand product's label variants (names, colours, order). */
export async function saveVariantsAction(
  productId: number,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireAdmin("catalogue");
  const parsed = parseVariantsForm((field) => formData.getAll(field));
  if (!parsed.ok) return { status: "error", fieldErrors: parsed.fieldErrors };
  const result = await saveProductVariants(productId, parsed.variants, user.id);
  if (!result) return { status: "error", message: copy.common.notFound };
  if ("error" in result) {
    return { status: "error", message: copy.catalogue.variants.errors.unknownKey };
  }
  afterChange();
  return { status: "success", message: copy.common.notices.saved };
}

/** Saves a product's extra page sections (headings, text, order). */
export async function saveSectionsAction(
  rawId: number,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireAdmin("catalogue");
  const id = intId.safeParse(rawId);
  if (!id.success) notFound();
  const parsed = parseSectionsForm((field) => formData.getAll(field));
  if (!parsed.ok) return { status: "error", fieldErrors: parsed.fieldErrors };
  const result = await saveProductSections(id.data, parsed.sections, user.id);
  if (!result) return { status: "error", message: copy.common.notFound };
  if ("error" in result) {
    return { status: "error", message: copy.catalogue.productSections.errors.stale };
  }
  afterChange();
  return { status: "success", message: copy.common.notices.saved };
}

// ─── Sizes ──────────────────────────────────────────────────────────────────

const sizeText = copy.catalogue.sizes;

/** Adds a size (a copy with a new pack and prices) to a product's group. */
export async function addSizeAction(
  rawId: number,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireAdmin("catalogue");
  const id = intId.safeParse(rawId);
  if (!id.success) notFound();
  const sizes = await readAdminSizes(id.data);
  if (!sizes) return { status: "error", message: copy.common.notFound };
  const values = formValues(formData);
  const parsed = parseAddSizeForm(values, sizes.brandEligible);
  if (!parsed.ok) return { status: "error", fieldErrors: parsed.fieldErrors, values };
  const result = await addProductSize(id.data, parsed.data, user.id);
  if (!result) return { status: "error", message: copy.common.notFound };
  if (!result.ok) return { status: "error", fieldErrors: result.fieldErrors, message: result.message, values };
  afterChange();
  redirect(`${editPath(id.data)}?notice=size-added#sizes`);
}

/** Links an existing product (with no sizes of its own) as a size. */
export async function linkSizeAction(
  rawId: number,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireAdmin("catalogue");
  const id = intId.safeParse(rawId);
  if (!id.success) notFound();
  const other = intId.safeParse(formData.get("sizeId"));
  if (!other.success) return { status: "error", fieldErrors: { sizeId: sizeText.errors.link } };
  const result = await linkProductSize(id.data, other.data, user.id);
  if (!result) return { status: "error", message: copy.common.notFound };
  if (!result.ok) return { status: "error", fieldErrors: result.fieldErrors, message: result.message };
  afterChange();
  redirect(`${editPath(id.data)}?notice=size-linked#sizes`);
}

const sizeChangeSchema = z.object({
  sizeId: intId,
  change: z.enum(["unlink", "main"]),
});

/** Unlinks a size or makes it the main one, then shows the product again. */
export async function changeSizeAction(rawId: number, formData: FormData): Promise<void> {
  const { user } = await requireAdmin("catalogue");
  const id = intId.safeParse(rawId);
  if (!id.success) notFound();
  const parsed = sizeChangeSchema.safeParse({
    sizeId: formData.get("sizeId"),
    change: formData.get("change"),
  });
  if (!parsed.success) notFound();
  const { sizeId, change } = parsed.data;
  const result =
    change === "unlink"
      ? await unlinkProductSize(sizeId, user.id)
      : await makeMainSize(sizeId, user.id);
  if (!result) notFound();
  afterChange();
  redirect(`${editPath(id.data)}?notice=${result.ok ? (change === "unlink" ? "size-unlinked" : "size-main") : "size-stale"}#sizes`);
}
