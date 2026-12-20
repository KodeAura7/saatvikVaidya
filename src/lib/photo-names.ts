// File names for the catalogue photo export and the bulk photo upload. The
// export names each photo after its product; the upload reads that name back
// to pick the product, so the two must agree.

const UNSAFE = /[\\/:*?"<>|\u0000-\u001f]/g;

/** The product name as a file name: only characters files can't hold change (to "-"). */
export function safeFileBase(name: string): string {
  return name.replace(UNSAFE, "-").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "").slice(0, 150) || "product";
}

/** The photo's name inside the export: "Name.jpg", then "Name (2).jpg", … */
export function photoFileName(productName: string, index: number, extension: string): string {
  const base = safeFileBase(productName);
  return `${index === 0 ? base : `${base} (${index + 1})`}.${extension}`;
}

/**
 * A Build Your Brand variant photo's name: "Product_Variant.jpg", then
 * "Product_Variant (2).jpg". The upload reads it back with matchVariantByFileName.
 */
export function variantPhotoFileName(
  productName: string,
  variantName: string,
  index: number,
  extension: string,
): string {
  // Underscores split product from variant, so a variant name can't hold one.
  const variant = safeFileBase(variantName.replace(/_/g, " "));
  const base = `${safeFileBase(productName)}_${variant}`;
  return `${index === 0 ? base : `${base} (${index + 1})`}.${extension}`;
}

const key = (value: string) => value.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * The product a file name points at: the name without its extension and
 * without a trailing " (2)" / "-2" / "_2" copy number, compared with each
 * product's name (as the export writes it) and then its slug, ignoring case.
 * Products with the same name are narrowed to the shown ones, then the main
 * (not an extra size) ones. Returns null when nothing, or still more than one, matches.
 */
export function matchProductByFileName<T extends { name: string; slug?: string; active?: boolean; main?: boolean }>(
  fileName: string,
  products: readonly T[],
): T | null {
  const noExt = fileName.replace(/\.[A-Za-z0-9]{2,5}$/, "");
  const candidates = [noExt, noExt.replace(/\s*(\(\d+\)|[-_]\d+)$/, "")].map(key);
  for (const candidate of candidates) {
    if (!candidate) continue;
    for (const pick of [(p: T) => safeFileBase(p.name), (p: T) => p.slug ?? ""]) {
      let found = products.filter((p) => key(pick(p)) === candidate);
      // Products that share a name (the sizes of one medicine, a hidden copy): the
      // shown ones, then the main ones, are meant; still several means we can't tell.
      for (const narrow of [(p: T) => p.active !== false, (p: T) => p.main !== false]) {
        if (found.length > 1 && found.some(narrow)) found = found.filter(narrow);
      }
      if (found.length === 1) return found[0];
      if (found.length > 1) return null;
    }
  }
  return null;
}

/**
 * Build Your Brand variant photos are named "PRODUCT_VARIANT" ("Ashwagandha_Blue.webp").
 * Splits the name at an underscore so the part before it is a product's name
 * (underscores there read as spaces) and the rest is the variant name. Tries
 * the last underscore first, so "Triphala_Churna_Blue" is Triphala Churna +
 * Blue. Only the products passed in are considered (the caller gives Build
 * Your Brand ones). Null when nothing, or more than one product, matches.
 */
export function matchVariantByFileName<T extends { name: string; slug?: string; active?: boolean; main?: boolean }>(
  fileName: string,
  products: readonly T[],
): { product: T; variantName: string } | null {
  const noExt = fileName.replace(/\.[A-Za-z0-9]{2,5}$/, "");
  for (let at = noExt.lastIndexOf("_"); at > 0; at = noExt.lastIndexOf("_", at - 1)) {
    // A trailing " (2)" is a copy number (the export numbers a variant's extra photos).
    const variantName = noExt
      .slice(at + 1)
      .replace(/\s*\(\d+\)$/, "")
      .replace(/_/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!variantName) continue;
    const product = matchProductByFileName(`${noExt.slice(0, at).replace(/_/g, " ")}.img`, products);
    if (product) return { product, variantName: variantName.slice(0, 40) };
  }
  return null;
}
