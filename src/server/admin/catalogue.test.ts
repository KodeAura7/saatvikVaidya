import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { MAX_PRODUCT_IMAGES, MAX_PRODUCT_SECTIONS } from "@/lib/catalogue";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { getStorage } from "@/server/storage";
import { clearContentTables } from "../../../tests/setup/content-db";
import {
  addProductImage,
  createProduct,
  deleteProductImage,
  moveProductImage,
  parseProductForm,
  productFormValues,
  getAdminProduct,
  updateProduct,
  imageVariantSchema,
  listPhotoUploadProducts,
  parseSectionsForm,
  parseVariantsForm,
  saveProductSections,
  saveProductVariants,
  updateProductImageDetails,
  type ProductInput,
} from "./catalogue";
import { brandVariantPhotos } from "@/server/brand/drafts";
import { readProductPage } from "@/server/catalogue/products";
import { guestViewer } from "@/server/pricing";

// Catalogue admin: the product form's rules, saving with an audit trail, and
// product images in Storage (a temporary folder in tests).

const adminId = "catalogue-admin";
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 4, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 9]);
const pdf = new TextEncoder().encode("%PDF-1.4\n%%EOF\n");

let ids: { brand: number; form: number; area: number; otherArea: number };

function form(overrides: Record<string, string | undefined> = {}): Record<string, string> {
  const values: Record<string, string | undefined> = {
    name: "Test Ashwagandha Churna",
    slug: "",
    brandId: String(ids.brand),
    formId: String(ids.form),
    [`area-${ids.area}`]: "on",
    packSize: "100 g",
    description: "A test product.\nSecond line.",
    ingredients: "Ashwagandha",
    dosage: "",
    mrp: "1,250.50",
    professionalPrice: "900",
    gstRate: "5",
    hsnCode: "3004",
    moq: "2",
    "tiers.0.minQuantity": "10",
    "tiers.0.price": "850",
    "tiers.1.minQuantity": "",
    "tiers.1.price": "",
    "tiers.2.minQuantity": "50",
    "tiers.2.price": "800.25",
    active: "on",
    sortOrder: "5",
    ...overrides,
  };
  return Object.fromEntries(
    Object.entries(values).filter((entry): entry is [string, string] => entry[1] !== undefined),
  );
}

function parsed(values = form()): ProductInput {
  const result = parseProductForm(values);
  if (!result.success) throw new Error(JSON.stringify(result.fieldErrors));
  return result.data;
}

function errorsOf(values: Record<string, string>) {
  const result = parseProductForm(values);
  return result.success ? {} : result.fieldErrors;
}

beforeEach(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
  const customer = await db.userType.findUniqueOrThrow({ where: { key: "customer" } });
  await db.user.create({
    data: {
      id: adminId,
      name: "Catalogue Admin",
      email: "catalogue-admin@example.test",
      role: "admin",
      userTypeId: customer.id,
      termsAcceptedAt: new Date(),
    },
  });
  const category = (key: string) =>
    db.category.findUniqueOrThrow({ where: { key } }).then((c) => c.id);
  ids = {
    brand: (await db.brand.findUniqueOrThrow({ where: { key: "flowgra" } })).id,
    form: await category("churna"),
    area: await category("joint-care"),
    otherArea: await category("skin-care"),
  };
});

afterAll(async () => {
  await db.$disconnect();
});

describe("parseProductForm", () => {
  it("turns rupees into paise, makes a slug and keeps filled tiers in order", () => {
    expect(parsed()).toMatchObject({
      name: "Test Ashwagandha Churna",
      slug: "test-ashwagandha-churna",
      practiceAreaIds: [ids.area],
      mrpPaise: 125_050,
      professionalPricePaise: 90_000,
      gstRate: 5,
      moq: 2,
      dosage: null,
      active: true,
      featured: false,
      isSample: false,
      bulkTiers: [
        { minQuantity: 10, pricePaise: 85_000 },
        { minQuantity: 50, pricePaise: 80_025 },
      ],
    });
  });

  it("lets a Coming soon product have no prices, and still checks the ones typed", () => {
    expect(parsed(form({ comingSoon: "on", mrp: "", professionalPrice: "" }))).toMatchObject({
      comingSoon: true,
      mrpPaise: 0,
      professionalPricePaise: 0,
    });
    // Without Coming soon the prices are still required.
    expect(errorsOf(form({ mrp: "", professionalPrice: "" }))).toHaveProperty("mrp");
    // Typed prices are validated; one without the other is refused.
    expect(errorsOf(form({ comingSoon: "on", mrp: "100", professionalPrice: "200" }))).toHaveProperty("professionalPrice");
    expect(errorsOf(form({ comingSoon: "on", mrp: "", professionalPrice: "50" }))).toHaveProperty("mrp");
    expect(parsed(form({ comingSoon: "on", mrp: "2000", professionalPrice: "1500" }))).toMatchObject({ mrpPaise: 200_000 });
  });

  it("needs a brand for Top Brands products but not for Build Your Brand ones", () => {
    expect(errorsOf(form({ brandId: "" }))).toHaveProperty("brandId");
    expect(errorsOf(form({ brandId: "", brandEligible: "on" }))).not.toHaveProperty("brandId");
  });

  it("keeps the professional price at or below MRP", () => {
    expect(errorsOf(form({ professionalPrice: "1300" }))).toHaveProperty("professionalPrice");
    expect(errorsOf(form({ mrp: "0" }))).toHaveProperty("mrp");
    expect(errorsOf(form({ mrp: "12.345" }))).toHaveProperty("mrp");
  });

  it("needs each tier to have a larger quantity and a lower price", () => {
    expect(errorsOf(form({ "tiers.0.price": "900" }))).toHaveProperty("tiers.0.price");
    expect(errorsOf(form({ "tiers.2.minQuantity": "10" }))).toHaveProperty(
      "tiers.2.minQuantity",
    );
    expect(errorsOf(form({ "tiers.2.price": "860" }))).toHaveProperty("tiers.2.price");
    expect(errorsOf(form({ "tiers.0.minQuantity": "1" }))).toHaveProperty(
      "tiers.0.minQuantity",
    );
    expect(errorsOf(form({ "tiers.1.minQuantity": "20" }))).toHaveProperty("tiers.1.price");
  });

  it("checks the slug, HSN code, GST rate and whole numbers", () => {
    const errors = errorsOf(
      form({ slug: "Not a slug!", hsnCode: "30a4", gstRate: "7", moq: "1.5" }),
    );
    expect(Object.keys(errors).sort()).toEqual(["gstRate", "hsnCode", "moq", "slug"]);
    expect(errorsOf(form({ name: "", brandId: "", formId: "x" }))).toMatchObject({
      name: expect.any(String),
      brandId: expect.any(String),
      formId: expect.any(String),
    });
  });
});

describe("createProduct / updateProduct", () => {
  it("creates a product with its areas and tiers, and logs it", async () => {
    const result = await createProduct(parsed(), adminId);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const product = await getAdminProduct(result.id);
    expect(product?.practiceAreas).toEqual([{ id: ids.area }]);
    expect(product?.bulkTiers.map((t) => t.minQuantity)).toEqual([10, 50]);
    const log = await db.adminLog.findFirstOrThrow({ where: { action: "product.create" } });
    expect(log).toMatchObject({ userId: adminId, resource: "Product", resourceId: String(result.id) });

    // The form's starting values round-trip to the same input.
    const values = productFormValues(product!);
    const again = Object.fromEntries(
      Object.entries(values).map(([k, v]) => [k, v === true ? "on" : v === false || v === null ? "" : String(v)]),
    );
    expect(parsed(again)).toEqual(parsed());
  });

  it("refuses a taken slug, an unknown brand, and an area used as a form", async () => {
    expect(await createProduct(parsed(form({ slug: "triphala-churna" })), adminId)).toEqual({
      ok: false,
      fieldErrors: { slug: expect.any(String) },
    });
    const bad = await createProduct(
      parsed(form({ brandId: "999999", formId: String(ids.area) })),
      adminId,
    );
    expect(bad).toEqual({
      ok: false,
      fieldErrors: { brandId: expect.any(String), formId: expect.any(String) },
    });
    // A form used as a practice area.
    const wrongArea = await createProduct(
      parsed(form({ [`area-${ids.form}`]: "on" })),
      adminId,
    );
    expect(wrongArea).toMatchObject({ ok: false, fieldErrors: { practiceAreaIds: expect.any(String) } });
  });

  it("updates prices, areas and tiers, logging only what changed", async () => {
    const created = await createProduct(parsed(), adminId);
    if (!created.ok) throw new Error("create failed");
    const changed = parsed(
      form({
        [`area-${ids.area}`]: undefined,
        [`area-${ids.otherArea}`]: "on",
        professionalPrice: "950",
        "tiers.2.minQuantity": "",
        "tiers.2.price": "",
        active: undefined,
      }),
    );
    expect(await updateProduct(created.id, changed, adminId)).toEqual({ ok: true, id: created.id });
    const product = await getAdminProduct(created.id);
    expect(product).toMatchObject({ professionalPricePaise: 95_000, active: false });
    expect(product?.practiceAreas).toEqual([{ id: ids.otherArea }]);
    expect(product?.bulkTiers.map((t) => t.minQuantity)).toEqual([10]);

    const log = await db.adminLog.findFirstOrThrow({ where: { action: "product.update" } });
    expect(Object.keys(log.changes as object).sort()).toEqual([
      "active",
      "bulkTiers",
      "practiceAreaIds",
      "professionalPricePaise",
    ]);

    // Saving the same values again changes and logs nothing.
    await updateProduct(created.id, changed, adminId);
    expect(await db.adminLog.count({ where: { action: "product.update" } })).toBe(1);
    expect(await updateProduct(999_999, changed, adminId)).toBeNull();
  });
});

describe("product images", () => {
  async function productId() {
    return (await db.product.findUniqueOrThrow({ where: { slug: "triphala-churna" } })).id;
  }

  it("finds or adds a Build Your Brand variant by its typed name", async () => {
    const id = await productId();
    // Not a Build Your Brand product: a typed name is refused.
    await db.product.update({ where: { id }, data: { brandEligible: false } });
    expect(await addProductImage({ productId: id, bytes: png, alt: "x", variantName: "Blue", actorId: adminId })).toEqual({
      ok: false,
      error: "variant",
    });
    await db.product.update({ where: { id }, data: { brandEligible: true } });
    const added = await addProductImage({ productId: id, bytes: png, alt: "x", variantName: "Sky Blue", actorId: adminId });
    const again = await addProductImage({ productId: id, bytes: png, alt: "y", variantName: "sky  blue", actorId: adminId });
    if (!added.ok || !again.ok) throw new Error("upload failed");
    const rows = await db.productVariant.findMany({ where: { productId: id } });
    // The four defaults were saved, plus one new variant (not added twice).
    expect(rows).toHaveLength(5);
    const variant = rows.find((row) => row.name === "Sky Blue");
    const images = await db.productImage.findMany({ where: { productId: id } });
    expect(images.map((image) => image.variant)).toEqual([variant?.key, variant?.key]);
  });

  it("stores checked photos, orders them, renames and deletes them", async () => {
    const id = await productId();
    await db.product.update({ where: { id }, data: { brandEligible: false } });
    const first = await addProductImage({ productId: id, bytes: png, alt: "Front", actorId: adminId });
    const second = await addProductImage({ productId: id, bytes: webp, alt: "Back", actorId: adminId });
    if (!first.ok || !second.ok) throw new Error("upload failed");

    const rows = await db.productImage.findMany({
      where: { productId: id },
      orderBy: { sortOrder: "asc" },
    });
    expect(rows.map((r) => [r.id, r.contentType])).toEqual([
      [first.id, "image/png"],
      [second.id, "image/webp"],
    ]);
    expect(rows[0]?.fileKey).toMatch(new RegExp(`^products/${id}/[0-9a-f]{32}\\.png$`));
    expect(await getStorage().get(rows[0]!.fileKey)).not.toBeNull();

    await moveProductImage(second.id, "up", adminId);
    const reordered = await db.productImage.findMany({
      where: { productId: id },
      orderBy: { sortOrder: "asc" },
    });
    expect(reordered.map((r) => r.id)).toEqual([second.id, first.id]);
    // Moving past the end does nothing.
    await moveProductImage(second.id, "up", adminId);

    await updateProductImageDetails(first.id, { alt: "Front of the pack", variant: null, shopUse: null }, adminId);
    expect((await db.productImage.findUniqueOrThrow({ where: { id: first.id } })).alt).toBe(
      "Front of the pack",
    );

    expect(await deleteProductImage(first.id, adminId)).toEqual({ productId: id });
    expect(await getStorage().get(rows[0]!.fileKey)).toBeNull();
    expect(await deleteProductImage(first.id, adminId)).toBeNull();
    expect(
      await db.adminLog.count({ where: { resource: "Product", resourceId: String(id) } }),
    ).toBe(5);
  });

  it("refuses other file types, missing products and too many photos", async () => {
    const id = await productId();
    await db.product.update({ where: { id }, data: { brandEligible: false } });
    const add = (bytes: Uint8Array, productId = id) =>
      addProductImage({ productId, bytes, alt: "Photo", actorId: adminId });
    expect(await add(pdf)).toEqual({ ok: false, error: "fileType" });
    expect(await add(new Uint8Array())).toEqual({ ok: false, error: "empty" });
    expect(await add(png, 999_999)).toEqual({ ok: false, error: "notFound" });

    for (let i = 0; i < MAX_PRODUCT_IMAGES; i += 1) expect((await add(png)).ok).toBe(true);
    expect(await add(png)).toEqual({ ok: false, error: "tooMany" });
    expect(await db.productImage.count({ where: { productId: id } })).toBe(MAX_PRODUCT_IMAGES);
  });

  it("keeps variant photos for their Build Your Brand template; the shop shows only the ones marked", async () => {
    const id = await productId();
    const add = (alt: string, variant: string | null) =>
      addProductImage({ productId: id, bytes: png, alt, variant, actorId: adminId });
    // A Build Your Brand product's photo always belongs to a template.
    expect(await add("No template", null)).toEqual({ ok: false, error: "variant" });
    const general = await add("Front", "classic-green");
    const saffron = await add("Saffron label", "saffron-glow");
    const saffronBack = await add("Saffron back", "saffron-glow");
    const maroon = await add("Maroon label", "classic-green");
    if (!general.ok || !saffron.ok || !saffronBack.ok || !maroon.ok) {
      throw new Error("upload failed");
    }

    // Marked later: the fourth photo becomes Royal Maroon's, with an audit entry.
    await updateProductImageDetails(
      maroon.id,
      { alt: "Maroon label", variant: "royal-maroon", shopUse: null },
      adminId,
    );
    const log = await db.adminLog.findFirstOrThrow({
      where: { resource: "Product", resourceId: String(id), action: "product.image.update" },
      orderBy: { id: "desc" },
    });
    expect(log.changes).toMatchObject({ variant: { from: "classic-green", to: "royal-maroon" } });

    // The first photo per theme; themes without one are left out.
    expect(await brandVariantPhotos(id)).toEqual({
      "classic-green": { src: `/api/product-images/${general.id}`, alt: "Front" },
      "saffron-glow": { src: `/api/product-images/${saffron.id}`, alt: "Saffron label" },
      "royal-maroon": { src: `/api/product-images/${maroon.id}`, alt: "Maroon label" },
    });

    // The first photo became the main one; any template photo can join the
    // shop gallery, or take over as the main photo (the old one stays in the gallery).
    await updateProductImageDetails(saffron.id, { alt: "Saffron label", variant: "saffron-glow", shopUse: "gallery" }, adminId);
    // The shop lists Top Brands items only: the sample leaves Build Your Brand to be read there.
    await db.product.update({ where: { id }, data: { brandEligible: false } });
    const page = await readProductPage("triphala-churna", guestViewer);
    expect(page?.images.map((image) => image.alt)).toEqual(["Front", "Saffron label"]);
    await updateProductImageDetails(saffron.id, { alt: "Saffron label", variant: "saffron-glow", shopUse: "main" }, adminId);
    const swapped = await readProductPage("triphala-churna", guestViewer);
    expect(swapped?.images.map((image) => image.alt)).toEqual(["Saffron label", "Front"]);
  });

  it("accepts only well-formed variant keys (the product's own list is checked on save)", () => {
    expect(imageVariantSchema.parse("")).toBeNull();
    expect(imageVariantSchema.parse(null)).toBeNull();
    expect(imageVariantSchema.parse("minimal-white")).toBe("minimal-white");
    expect(imageVariantSchema.parse("v0a1b2c3d")).toBe("v0a1b2c3d");
    expect(imageVariantSchema.safeParse("Neon Pink!").success).toBe(false);
    expect(imageVariantSchema.safeParse("x".repeat(25)).success).toBe(false);
  });
});

describe("label variants", () => {
  const productId = async () =>
    (await db.product.findUniqueOrThrow({ where: { slug: "triphala-churna" } })).id;
  const form = (rows: [string, string, string][]) => (field: string) =>
    rows.map(([key, name, style]) =>
      field === "variantKey" ? key : field === "variantName" ? name : style,
    );
  const names = async (id: number) =>
    (await getAdminProduct(id))?.variants.map((variant) => variant.name);

  it("reads the rows: trimmed names, 1 to 8 rows, known colours", () => {
    expect(
      parseVariantsForm(
        form([
          ["saffron-glow", "  Hingwastak label ", "saffron-glow"],
          ["", "Lavan Bhaskar", "royal-maroon"],
        ]),
      ),
    ).toEqual({
      ok: true,
      variants: [
        { key: "saffron-glow", name: "Hingwastak label", style: "saffron-glow" },
        { key: "", name: "Lavan Bhaskar", style: "royal-maroon" },
      ],
    });
    expect(parseVariantsForm(form([["", " ", "neon"]]))).toMatchObject({
      ok: false,
      fieldErrors: { "variantName-0": expect.any(String), "variantStyle-0": expect.any(String) },
    });
    expect(parseVariantsForm(form([]))).toMatchObject({ ok: false, fieldErrors: { variants: expect.any(String) } });
    const nine = Array.from({ length: 9 }, (_, i): [string, string, string] => ["", `V${i}`, "classic-green"]);
    expect(parseVariantsForm(form(nine))).toMatchObject({ ok: false });
    expect(
      parseVariantsForm(form([["a", "One", "classic-green"], ["a", "Two", "classic-green"]])),
    ).toMatchObject({ ok: false, fieldErrors: { variants: expect.any(String) } });
  });

  it("renames, adds and removes variants; a removed variant's photos move to the first variant", async () => {
    const id = await productId();
    const maroonPhoto = await addProductImage({
      productId: id,
      bytes: png,
      alt: "Maroon label",
      variant: "royal-maroon",
      actorId: adminId,
    });
    if (!maroonPhoto.ok) throw new Error("upload failed");

    // Keep two defaults (one renamed), drop the other two, add one.
    expect(
      await saveProductVariants(
        id,
        [
          { key: "saffron-glow", name: "Hingwastak label", style: "saffron-glow" },
          { key: "classic-green", name: "Classic Green", style: "classic-green" },
          { key: "", name: "Lavan Bhaskar", style: "minimal-white" },
        ],
        adminId,
      ),
    ).toEqual({ productId: id });
    const saved = (await getAdminProduct(id))!.variants;
    expect(saved.map((variant) => [variant.name, variant.style])).toEqual([
      ["Hingwastak label", "saffron-glow"],
      ["Classic Green", "classic-green"],
      ["Lavan Bhaskar", "minimal-white"],
    ]);
    const newKey = saved[2]!.key;
    expect(newKey).toMatch(/^v[0-9a-f]{8}$/);
    // Royal Maroon was removed: its photo moves to the first variant.
    expect((await db.productImage.findUniqueOrThrow({ where: { id: maroonPhoto.id } })).variant).toBe("saffron-glow");
    const log = await db.adminLog.findFirstOrThrow({
      where: { resource: "Product", resourceId: String(id), action: "product.update" },
      orderBy: { id: "desc" },
    });
    expect(log.changes).toMatchObject({ variants: { to: expect.stringContaining("Lavan Bhaskar") } });

    // A photo can be marked with the new variant, not with a removed one.
    const photo = await addProductImage({ productId: id, bytes: png, alt: "Lavan", variant: newKey, actorId: adminId });
    expect(photo.ok).toBe(true);
    expect(
      await addProductImage({ productId: id, bytes: png, alt: "Old", variant: "royal-maroon", actorId: adminId }),
    ).toEqual({ ok: false, error: "variant" });
    expect(
      await updateProductImageDetails(maroonPhoto.id, { alt: "Maroon label", variant: "royal-maroon", shopUse: null }, adminId),
    ).toEqual({ error: "variant" });

    // Down to one variant.
    await saveProductVariants(id, [{ key: newKey, name: "Lavan Bhaskar", style: "minimal-white" }], adminId);
    expect(await names(id)).toEqual(["Lavan Bhaskar"]);

    // A key the product doesn't have (a stale form) is refused; a missing product is null.
    expect(
      await saveProductVariants(id, [{ key: "saffron-glow", name: "Back", style: "saffron-glow" }], adminId),
    ).toEqual({ error: "unknownKey" });
    expect(await saveProductVariants(999_999, [], adminId)).toBeNull();
  });
});

describe("product page sections", () => {
  const productId = async () =>
    (await db.product.findUniqueOrThrow({ where: { slug: "triphala-churna" } })).id;
  const form = (rows: [string, string, string][]) => (field: string) =>
    rows.map(([id, label, body]) =>
      field === "sectionId" ? id : field === "sectionLabel" ? label : body,
    );

  it("reads the rows: trimmed, line breaks kept, 0 to the maximum", () => {
    expect(
      parseSectionsForm(form([["", "  How to store ", "Keep dry.\r\nAway from sun.\n\n"], ["7", "Benefits", "Digestion"]])),
    ).toEqual({
      ok: true,
      sections: [
        { id: null, label: "How to store", body: "Keep dry.\nAway from sun." },
        { id: 7, label: "Benefits", body: "Digestion" },
      ],
    });
    expect(parseSectionsForm(form([]))).toEqual({ ok: true, sections: [] });
    expect(parseSectionsForm(form([["", " ", " "]]))).toMatchObject({
      ok: false,
      fieldErrors: { "sectionLabel-0": expect.any(String), "sectionBody-0": expect.any(String) },
    });
    expect(parseSectionsForm(form([["", "x".repeat(81), "Body"]]))).toMatchObject({
      ok: false,
      fieldErrors: { "sectionLabel-0": expect.any(String) },
    });
    const tooMany = Array.from({ length: MAX_PRODUCT_SECTIONS + 1 }, (_, i): [string, string, string] => ["", `S${i}`, "B"]);
    expect(parseSectionsForm(form(tooMany))).toMatchObject({ ok: false, fieldErrors: { sections: expect.any(String) } });
    expect(parseSectionsForm(form([["abc", "A", "B"]]))).toMatchObject({ ok: false, fieldErrors: { sections: expect.any(String) } });
    expect(parseSectionsForm(form([["3", "A", "B"], ["3", "C", "D"]]))).toMatchObject({ ok: false });
    // Mismatched row counts (a tampered form) are refused.
    expect(parseSectionsForm((field) => (field === "sectionBody" ? [] : [""]))).toMatchObject({ ok: false });
  });

  it("adds, edits, reorders and removes sections, logs it, and shows them on the product page", async () => {
    const id = await productId();
    expect(
      await saveProductSections(
        id,
        [
          { id: null, label: "Benefits", body: "Supports digestion." },
          { id: null, label: "How to store", body: "Keep dry." },
        ],
        adminId,
      ),
    ).toEqual({ productId: id });
    const first = (await getAdminProduct(id))!.sections;
    expect(first.map((section) => section.label)).toEqual(["Benefits", "How to store"]);
    const log = await db.adminLog.findFirstOrThrow({
      where: { resource: "Product", resourceId: String(id), action: "product.update" },
      orderBy: { id: "desc" },
    });
    expect(log.changes).toMatchObject({ sections: { from: "none", to: expect.stringContaining("Benefits") } });

    // The shop lists Top Brands items only: the sample leaves Build Your Brand to be read there.
    await db.product.update({ where: { id }, data: { brandEligible: false } });
    const page = await readProductPage("triphala-churna", guestViewer);
    expect(page?.sections.map((section) => [section.label, section.body])).toEqual([
      ["Benefits", "Supports digestion."],
      ["How to store", "Keep dry."],
    ]);

    // Swap the order, rename one, drop none, add one.
    await saveProductSections(
      id,
      [
        { id: first[1]!.id, label: "Storage", body: "Keep dry." },
        { id: first[0]!.id, label: "Benefits", body: "Supports digestion." },
        { id: null, label: "Safety", body: "Ask your doctor." },
      ],
      adminId,
    );
    const second = (await getAdminProduct(id))!.sections;
    expect(second.map((section) => section.label)).toEqual(["Storage", "Benefits", "Safety"]);
    expect(second[0]!.id).toBe(first[1]!.id);

    // Remove all but one.
    await saveProductSections(id, [{ id: second[2]!.id, label: "Safety", body: "Ask your doctor." }], adminId);
    expect((await getAdminProduct(id))!.sections.map((section) => section.label)).toEqual(["Safety"]);

    // Nothing changed: no new log line.
    const logs = await db.adminLog.count({ where: { resource: "Product", resourceId: String(id) } });
    await saveProductSections(id, [{ id: second[2]!.id, label: "Safety", body: "Ask your doctor." }], adminId);
    expect(await db.adminLog.count({ where: { resource: "Product", resourceId: String(id) } })).toBe(logs);

    // Another product's section id (or a deleted one) is refused; a missing product is null.
    expect(
      await saveProductSections(id, [{ id: first[0]!.id, label: "Back", body: "Again" }], adminId),
    ).toEqual({ error: "stale" });
    expect(await saveProductSections(999_999, [], adminId)).toBeNull();

    await saveProductSections(id, [], adminId);
    expect((await readProductPage("triphala-churna", guestViewer))?.sections).toEqual([]);
  });
});

describe("listPhotoUploadProducts", () => {
  it("lists every product with its photo count and, for Build Your Brand, its variants", async () => {
    const triphala = await db.product.findUniqueOrThrow({ where: { slug: "triphala-churna" } });
    await db.product.update({ where: { id: triphala.id }, data: { brandEligible: true } });
    await saveProductVariants(
      triphala.id,
      [{ key: "saffron-glow", name: "Hingwastak label", style: "saffron-glow" }],
      adminId,
    );
    await addProductImage({ productId: triphala.id, bytes: png, alt: "Front", variant: "saffron-glow", actorId: adminId });

    const list = await listPhotoUploadProducts();
    expect(list).toHaveLength(await db.product.count());
    const row = list.find((product) => product.id === triphala.id);
    expect(row).toMatchObject({ name: triphala.name, brandEligible: true, imageCount: 1 });
    expect(row?.variants).toEqual([
      { key: "saffron-glow", name: "Hingwastak label", style: "saffron-glow" },
    ]);
    // Build Your Brand products come first; others offer general photos only.
    const firstPlain = list.findIndex((product) => !product.brandEligible);
    expect(list.slice(0, firstPlain === -1 ? undefined : firstPlain).every((p) => p.brandEligible)).toBe(true);
    expect(list.filter((p) => !p.brandEligible).every((p) => p.variants.length === 0)).toBe(true);
  });
});

describe("product list filters and columns", () => {
  it("reads several values per filter and ignores unknown ones", async () => {
    const { productFiltersSchema, parseProductColumns } = await import("./catalogue");
    const f = productFiltersSchema.parse({ status: "active,hidden,x", brand: ["3", "5,0,abc"], stock: "in", images: undefined });
    expect(f.status).toEqual(["active", "hidden"]);
    expect(f.brand).toEqual([3, 5]);
    expect(f.stock).toEqual(["in"]);
    expect(f.images).toEqual([]);
    expect(productFiltersSchema.parse({}).status).toEqual([]);
    const g = productFiltersSchema.parse({ form: "2,4", area: ["7"], minPrice: "100", maxPrice: "abc" });
    expect(g.form).toEqual([2, 4]);
    expect(g.area).toEqual([7]);
    expect([g.minPrice, g.maxPrice]).toEqual([100, undefined]);
    expect(parseProductColumns(undefined)).toEqual(["image", "name", "brand", "prices", "stock", "status", "form", "system", "areas"]);
    expect(parseProductColumns("gst,nope,image", "top")).toEqual(["name", "gst", "image"]);
    expect(parseProductColumns("brand,brandPrice", "brand")).toEqual(["name", "brandPrice"])
    expect(parseProductColumns("image,gst,name,brand")).toEqual(["image", "gst", "name", "brand"]);
    expect(parseProductColumns("none")).toEqual(["name"]);
  });
});
