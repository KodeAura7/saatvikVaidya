// Strings for the admin's product CSV import (/admin/catalogue/import).
// Keep user-facing text here so Hindi can be added later.

const count = (n: number) => n.toLocaleString("en-IN");

export const productImport = {
  metaTitle: "Import products",
  eyebrow: "Catalogue",
  title: "Import products from a CSV",
  description:
    "Upload a CSV, choose which column fills which field, then check and edit every row in a table before anything is added.",
  back: "Back to catalogue",
  importLink: "Import products (CSV)",
  exportLink: "Export products (CSV)",
  steps: ["Upload file", "Match columns", "Check and edit", "Done"] as const,

  upload: {
    lineLabel: "Add these products to",
    lines: {
      top: "Top brands (the shop)",
      brand: "Build Your Brand",
    },
    fileLabel: "CSV file",
    fileHelp: "A CSV with a heading row. Up to 200 KB and 500 products.",
    submit: "Read file",
  },

  map: {
    title: "Match your columns to product fields",
    help: "For each field, choose the column of your file that holds it, or leave it as “Don’t import”. Fields marked * are needed for every product (some have a fallback, shown beside them).",
    fieldHeading: "Product field",
    columnHeading: "Column in your file",
    skip: "Don’t import",
    sample: "First value",
    back: "Choose another file",
    next: "Show table",
    needed: (labels: string[]) => `Match these fields first: ${labels.join(", ")}.`,
    fileSummary: (rows: number, columns: number) =>
      `${count(rows)} ${rows === 1 ? "row" : "rows"} and ${count(columns)} ${columns === 1 ? "column" : "columns"} found.`,
  },

  review: {
    title: "Check and edit before adding",
    help: "Change any cell, or remove a row you don’t want. Brand, form and care areas must match names already in the catalogue (care areas: separate several with commas). Nothing is added until you choose Import.",
    check: "Check rows",
    checking: "Checking…",
    import: (n: number) => `Import ${count(n)} ${n === 1 ? "product" : "products"}`,
    summary: (ok: number, bad: number) =>
      `${count(ok)} ${ok === 1 ? "row" : "rows"} ready, ${count(bad)} with problems.`,
    unchecked: "You changed something. Check rows again before importing.",
    notChecked: "Press “Check rows” to see which rows are ready.",
    remove: (n: number) => `Remove row ${n}`,
    removeAll: "Remove all rows with problems",
    ready: "Ready",
    back: "Back to column matching",
    rowLabel: "Row",
    resultLabel: "Result",
    empty: "No rows left. Go back and choose a file again.",
    cell: (field: string, row: number) => `${field}, row ${row}`,
    choose: "Choose…",
    rechecking: "Checking your changes…",
    addArea: "Add a care area…",
    removeArea: (name: string) => `Remove ${name}`,
    kinds: { brand: "brand", form: "form", area: "care area" },
    unknown: (name: string, kind: string) =>
      `“${name}” is not in the system as a ${kind}. Create it as new, or pick another one from the list.`,
    create: (name: string) => `Create “${name}”`,
  },

  done: {
    title: (n: number) => (n === 1 ? "1 product added." : `${count(n)} products added.`),
    partial: (done: number, failed: number) =>
      `${count(done)} added, but ${count(failed)} could not be added. The rows with problems are still in the table.`,
    list: "View products",
    again: "Import another file",
  },

  fields: {
    name: "Product name",
    brand: "Brand",
    form: "Form (e.g. Churna)",
    areas: "Care areas",
    packSize: "Pack size",
    mrp: "MRP (₹)",
    professionalPrice: "Professional price (₹)",
    gstRate: "GST %",
    hsnCode: "HSN code",
    moq: "Minimum order",
    description: "Description",
    ingredients: "Ingredients",
    dosage: "Dosage",
    system: "System",
    medicineType: "Medicine type",
    slug: "Web address (slug)",
    active: "Shown on site",
    featured: "Featured",
    brandMinQty: "Brand minimum qty",
    brandUnitPrice: "Brand price each (₹)",
    brandUnitLabel: "Brand unit name",
    brandMaxMrp: "Brand highest MRP (₹)",
  },

  /** Shown beside a field in the matching step when it can be left blank. */
  fallbacks: {
    professionalPrice: "same as MRP if blank",
    gstRate: "5 if blank",
    hsnCode: "3004 if blank",
    moq: "3 if blank",
    system: "Ayurveda if blank",
    medicineType: "Ayurvedic if blank",
    active: "Yes if blank",
    slug: "made from the name",
  },

  errors: {
    file: "Choose a CSV file.",
    line: "Choose where the products go.",
    tooLarge: "The file is larger than 200 KB.",
    tooMany: "The file has more than 500 rows.",
    empty: "The file has no rows below the headings.",
    encoding: "The file must be plain text (CSV, UTF-8).",
    brand: "This brand is not in the system.",
    form: "This form is not in the system.",
    areas: "A care area name is not in the system.",
    system: "Use Ayurveda or Unani.",
    medicineType: "Use Ayurvedic or Patent.",
    duplicateSlug: "Another row has the same web address.",
    slugTaken: "A product with this web address already exists.",
    brandNeeded: "Build Your Brand products need a minimum, a price and a unit name.",
    generic: "Check this value.",
    save: "Could not add this product. Check the row.",
    session: "Please try again.",
  },
} as const;
