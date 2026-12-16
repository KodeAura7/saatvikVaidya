import { describe, expect, it } from "vitest";
import { matchProductByFileName, photoFileName, safeFileBase } from "./photo-names";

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
