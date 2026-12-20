import { describe, expect, it } from "vitest";
import { matchProductByFileName, matchVariantByFileName, photoFileName, safeFileBase, variantPhotoFileName } from "./photo-names";

const products = [
  { name: "Arogyavardhini Vati", slug: "arogyavardhini-vati" },
  { name: "Triphala Churna", slug: "triphala-churna" },
  { name: "Dup", slug: "dup-1" },
  { name: "Dup", slug: "dup-2" },
];

describe("photo names", () => {
  it("keeps the product name and only swaps characters files can't hold", () => {
    expect(safeFileBase("Arogyavardhini Vati")).toBe("Arogyavardhini Vati");
    expect(safeFileBase('Vati/Gutika: "A"')).toBe("Vati-Gutika- -A-");
    expect(photoFileName("Triphala Churna", 0, "jpg")).toBe("Triphala Churna.jpg");
    expect(photoFileName("Triphala Churna", 1, "png")).toBe("Triphala Churna (2).png");
  });
  it("finds the product from the file name", () => {
    expect(matchProductByFileName("arogyavardhini vati.JPG", products)?.slug).toBe("arogyavardhini-vati");
    expect(matchProductByFileName("Triphala Churna (2).png", products)?.slug).toBe("triphala-churna");
    expect(matchProductByFileName("triphala-churna.webp", products)?.slug).toBe("triphala-churna");
    expect(matchProductByFileName("Unknown.jpg", products)).toBeNull();
    expect(matchProductByFileName("Dup.jpg", products)).toBeNull();
  });
});

describe("products that share a name", () => {
  const twins = [
    { name: "Chyawanprash - Regular", slug: "cp-500", main: false, active: true },
    { name: "Chyawanprash - Regular", slug: "cp-1kg", main: true, active: true },
    { name: "Hidden Twin", slug: "ht-1", main: true, active: false },
    { name: "Hidden Twin", slug: "ht-2", main: true, active: true },
    { name: "Same", slug: "same-1", main: true, active: true },
    { name: "Same", slug: "same-2", main: true, active: true },
  ];
  it("picks the main product, or the shown one, when the file name is the same for several", () => {
    expect(matchProductByFileName("Chyawanprash - Regular.jpg", twins)?.slug).toBe("cp-1kg");
    expect(matchVariantByFileName("Chyawanprash - Regular_Black.jpg", twins)?.product.slug).toBe("cp-1kg");
    expect(matchProductByFileName("Hidden Twin.jpg", twins)?.slug).toBe("ht-2");
  });
  it("still can't tell when nothing separates them", () => {
    expect(matchProductByFileName("Same.jpg", twins)).toBeNull();
  });
});

describe("matchVariantByFileName", () => {
  const products = [
    { name: "Ashwagandha", slug: "ashwagandha" },
    { name: "Triphala Churna", slug: "triphala-churna" },
  ];
  it("reads PRODUCT_VARIANT", () => {
    expect(matchVariantByFileName("Ashwagandha_Blue.webp", products)).toEqual({
      product: products[0],
      variantName: "Blue",
    });
  });
  it("splits at the last underscore and reads earlier ones as spaces", () => {
    expect(matchVariantByFileName("triphala_churna_Royal Blue.jpg", products)?.variantName).toBe("Royal Blue");
    expect(matchVariantByFileName("Triphala_Churna_Blue.png", products)?.product).toBe(products[1]);
  });
  it("is null when no product matches", () => {
    expect(matchVariantByFileName("Unknown_Blue.webp", products)).toBeNull();
    expect(matchVariantByFileName("Ashwagandha.webp", products)).toBeNull();
  });
});

describe("variantPhotoFileName", () => {
  it("names a variant photo Product_Variant and numbers extra photos", () => {
    expect(variantPhotoFileName("Arogyawardhani", "Blue", 0, "jpg")).toBe("Arogyawardhani_Blue.jpg");
    expect(variantPhotoFileName("Arogyawardhani", "Green", 1, "png")).toBe("Arogyawardhani_Green (2).png");
    expect(variantPhotoFileName("Triphala Churna", "Sky_Blue", 0, "webp")).toBe("Triphala Churna_Sky Blue.webp");
  });

  it("is read back by matchVariantByFileName, copy numbers dropped", () => {
    const products = [{ name: "Arogyawardhani" }, { name: "Triphala Churna" }];
    for (const [file, product, variantName] of [
      ["Arogyawardhani_Blue.jpg", "Arogyawardhani", "Blue"],
      ["Arogyawardhani_Green (2).png", "Arogyawardhani", "Green"],
      ["Triphala Churna_Sky Blue.webp", "Triphala Churna", "Sky Blue"],
    ] as const) {
      const found = matchVariantByFileName(file, products);
      expect(found?.product.name).toBe(product);
      expect(found?.variantName).toBe(variantName);
    }
  });
});
