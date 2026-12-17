import { describe, expect, it } from "vitest";
import { matchProductByFileName, matchVariantByFileName, photoFileName, safeFileBase } from "./photo-names";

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
