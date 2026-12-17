// Strings for bulk actions on the admin catalogue list (tick products, then
// update or delete them together). Keep user-facing text here so Hindi can be
// added later.

const count = (n: number) => n.toLocaleString("en-IN");
const products = (n: number) => `${count(n)} ${n === 1 ? "product" : "products"}`;

export const productBulk = {
  selectAll: "Select all products on this page",
  selectRow: (name: string) => `Select ${name}`,
  selected: (n: number) => `${products(n)} selected`,
  clear: "Clear",
  openInTabs: "Open in new tabs",
  update: "Update selected",
  delete: "Delete selected",

  updateDialog: {
    title: (n: number) => `Update ${products(n)}`,
    description: "Only the fields you fill in are changed. Leave a field as “Keep as it is” to leave it alone.",
    keep: "Keep as it is",
    apply: "Apply changes",
    cancel: "Cancel",
    yes: "Yes",
    no: "No",
    fields: {
      active: "Shown on site",
      featured: "Featured",
      brandId: "Brand",
      formId: "Form",
      system: "System",
      medicineType: "Medicine type",
      gstRate: "GST %",
      moq: "Minimum order (pieces)",
      pricePercent: "Change MRP and prices by %",
      brandMinQty: "Brand minimum quantity",
      brandUnitPrice: "Brand price each (₹)",
      brandUnitLabel: "Brand unit name",
    },
    hints: {
      pricePercent: "e.g. 10 raises MRP, professional price and bulk prices by 10%; -5 lowers them by 5%.",
      brandUnitPrice: "Per unit, GST included.",
    },
    systems: { AYURVEDA: "Ayurveda", UNANI: "Unani" },
    medicineTypes: { AYURVEDIC: "Ayurvedic", PATENT: "Patent" },
  },

  deleteDialog: {
    title: (n: number) => `Delete ${products(n)}?`,
    body: "The products, their photos and prices are removed for good. Past orders keep their lines. Products held by an order in progress, in a staff-prepared order or with other sizes can’t be deleted and stay.",
    confirm: "Delete",
    cancel: "Cancel",
  },

  done: {
    updated: (n: number, skipped: number) =>
      `${products(n)} updated.${skipped > 0 ? ` ${products(skipped)} skipped (a price would be out of range).` : ""}`,
    deleted: (n: number, blocked: number) =>
      `${products(n)} deleted.${blocked > 0 ? ` ${products(blocked)} could not be deleted (in an order in progress, a staff-prepared order, or with other sizes).` : ""}`,
  },

  errors: {
    none: "Tick at least one product.",
    tooMany: "Select up to 200 products at a time.",
    nothing: "Choose at least one field to change.",
    generic: "Check the values and try again.",
    gstRate: "Choose a GST rate from the list.",
    moq: "Minimum order must be a whole number from 1 to 10,000.",
    percent: "Enter a percentage from -90 to 500 (not 0).",
    brandMinQty: "Brand minimum must be a whole number from 1 to 10,000.",
    brandUnitPrice: "Brand price must be above ₹0 and up to ₹1,00,000.",
    brandUnitLabel: "Unit name must be 1 to 30 characters.",
    brand: "Choose a brand from the list.",
    form: "Choose a form from the list.",
  },
} as const;
