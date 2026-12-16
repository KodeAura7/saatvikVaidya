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

const key = (value: string) => value.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * The product a file name points at: the name without its extension and
 * without a trailing " (2)" / "-2" / "_2" copy number, compared with each
 * product's name (as the export writes it) and then its slug, ignoring case.
 * Returns null when nothing or more than one product matches.
 */
export function matchProductByFileName<T extends { name: string; slug?: string }>(
  fileName: string,
  products: readonly T[],
): T | null {
  const noExt = fileName.replace(/\.[A-Za-z0-9]{2,5}$/, "");
  const candidates = [noExt, noExt.replace(/\s*(\(\d+\)|[-_]\d+)$/, "")].map(key);
  for (const candidate of candidates) {
    if (!candidate) continue;
    for (const pick of [(p: T) => safeFileBase(p.name), (p: T) => p.slug ?? ""]) {
      const found = products.filter((p) => key(pick(p)) === candidate);
      if (found.length === 1) return found[0];
      if (found.length > 1) return null;
    }
  }
  return null;
}
