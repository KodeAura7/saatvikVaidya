// Shared by the product CSV import page and its server checks: which product
// fields a CSV can fill, which are needed, and a guess of which column fills
// which field from its heading.

export const IMPORT_FIELDS = [
  "name",
  "brand",
  "form",
  "areas",
  "packSize",
  "mrp",
  "professionalPrice",
  "gstRate",
  "hsnCode",
  "moq",
  "description",
  "ingredients",
  "dosage",
  "system",
  "medicineType",
  "slug",
  "active",
  "featured",
  "brandMinQty",
  "brandUnitPrice",
  "brandUnitLabel",
  "brandMaxMrp",
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number];

/** One product row as the text of each field (missing = blank). */
export type ImportRowValues = Partial<Record<ImportField, string>>;

export type ProductImportLine = "top" | "brand";

/** Fields every product needs a value for (the rest have a fallback or are optional). */
export const REQUIRED_FIELDS: Record<ProductImportLine, readonly ImportField[]> = {
  top: ["name", "brand", "form", "packSize", "mrp", "description"],
  brand: [
    "name",
    "form",
    "packSize",
    "mrp",
    "description",
    "brandMinQty",
    "brandUnitPrice",
    "brandUnitLabel",
  ],
};

/** Fields that only apply to Build Your Brand products. */
export const BRAND_ONLY_FIELDS: readonly ImportField[] = [
  "brandMinQty",
  "brandUnitPrice",
  "brandUnitLabel",
  "brandMaxMrp",
];

/** The fields shown for a line, in table order. Build Your Brand products have no brand. */
export function fieldsForLine(line: ProductImportLine): ImportField[] {
  return IMPORT_FIELDS.filter((field) =>
    line === "brand" ? field !== "brand" : !BRAND_ONLY_FIELDS.includes(field),
  );
}

/** Words in a column heading that point to a field (compared without spaces/punctuation). */
const HEADING_HINTS: Record<ImportField, string[]> = {
  name: ["name", "productname", "product", "item", "title"],
  brand: ["brand", "company", "manufacturer", "marketedby"],
  form: ["form", "type", "dosageform", "category"],
  areas: ["areas", "carearea", "careareas", "practicearea", "disease", "diseases", "concern"],
  packSize: ["packsize", "pack", "size", "quantity", "packing", "unit"],
  mrp: ["mrp", "price", "retailprice", "mrprs"],
  professionalPrice: ["professionalprice", "doctorprice", "proprice", "wholesaleprice", "dealerprice"],
  gstRate: ["gst", "gstrate", "gstpercent", "tax"],
  hsnCode: ["hsn", "hsncode"],
  moq: ["moq", "minorder", "minimumorder", "minimumorderquantity"],
  description: ["description", "details", "about"],
  ingredients: ["ingredients", "composition", "contains"],
  dosage: ["dosage", "dose", "howtouse", "directions"],
  system: ["system", "medicalsystem"],
  medicineType: ["medicinetype", "ayurvedicorpatent"],
  slug: ["slug", "url", "handle"],
  active: ["active", "visible", "status", "published"],
  featured: ["featured", "bestseller"],
  brandMinQty: ["brandminqty", "brandminimum", "minimumbrand", "brandmin"],
  brandUnitPrice: ["brandunitprice", "brandprice", "brandrate", "priceperunit"],
  brandUnitLabel: ["brandunitlabel", "brandunit", "unitname", "unitlabel"],
  brandMaxMrp: ["brandmaxmrp", "maxmrp", "highestmrp"],
};

const squash = (heading: string) => heading.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Guesses the column for each field: an exact heading match first, then the
 * first column no other field has taken. Returns the column index per field
 * (-1: not matched). A column is never given to two fields.
 */
export function guessMapping(headers: string[]): Record<ImportField, number> {
  const mapping = Object.fromEntries(IMPORT_FIELDS.map((field) => [field, -1])) as Record<ImportField, number>;
  const taken = new Set<number>();
  const keys = headers.map(squash);
  // Most specific fields first so "brand unit price" isn't taken by "price".
  const order = [...IMPORT_FIELDS].sort((a, b) => longest(HEADING_HINTS[b]) - longest(HEADING_HINTS[a]));
  for (const field of order) {
    const index = keys.findIndex((key, i) => !taken.has(i) && key !== "" && HEADING_HINTS[field].includes(key));
    if (index >= 0) {
      mapping[field] = index;
      taken.add(index);
    }
  }
  return mapping;
}

function longest(words: string[]) {
  return Math.max(...words.map((word) => word.length));
}

/** A cell as the text the product form expects for a tick box. */
export function truthy(value: string | undefined): boolean | null {
  const text = (value ?? "").trim().toLowerCase();
  if (text === "") return null;
  return ["yes", "y", "true", "1", "on", "active", "published", "visible"].includes(text);
}

export const IMPORT_MAX_BYTES = 200 * 1024;
export const IMPORT_MAX_ROWS = 500;
