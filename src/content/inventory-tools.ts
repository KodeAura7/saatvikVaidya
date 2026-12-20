// Strings for the Inventory list tools: filters, columns, bulk update, CSV
// export and CSV import. Keep user-facing text here so Hindi can be added later.

const n = (value: number) => value.toLocaleString("en-IN");
const items = (value: number) => `${n(value)} ${value === 1 ? "item" : "items"}`;

export const inventoryTools = {
  perPage: "Rows",
  columnsButton: "Columns",
  columnsTitle: "Columns",
  columnsReset: "Reset columns",
  moveUp: "Move {label} up",
  moveDown: "Move {label} down",
  activeFilters: "Active filters",
  removeFilter: (label: string) => `Remove filter ${label}`,
  clearAll: "Clear all filters",
  searchLabel: "Search",
  refresh: "Refresh",

  filters: {
    brand: "Brand",
    show: "Show",
    partner: "Partner",
    partnerOptions: { partner: "Partner brands", own: "Own brands" },
    type: "Type",
    status: "Status",
  },

  columns: {
    b2c: {
      brand: "Brand",
      onHand: "On hand",
      reserved: "Held",
      available: "On sale",
      expiry: "Next expiry",
      threshold: "Alert level",
      cost: "Cost (₹)",
      status: "Status",
    },
    b2b: {
      type: "Type",
      sku: "SKU",
      onHand: "On hand",
      reserved: "Held",
      available: "Available",
      threshold: "Alert level",
      usedBy: "Used in recipes",
      status: "Status",
    },
  },

  menus: {
    import: "Import",
    export: "Export",
    importStock: "Import stock (CSV)",
    exportList: "Export this list (CSV)",
    exportAll: "Export all (CSV)",
  },

  bulk: {
    selectAll: "Select all on this page",
    selectRow: (name: string) => `Select ${name}`,
    selected: (count: number) => `${items(count)} selected`,
    clear: "Clear",
    update: "Update selected",
    dialogTitle: (count: number) => `Update ${items(count)}`,
    dialogDescription: "Only the fields you fill in are changed. Leave a field as “Keep as it is” to leave it alone. Stock counts are not changed here: use Import or Manage stock.",
    keep: "Keep as it is",
    apply: "Apply changes",
    cancel: "Cancel",
    yes: "Yes",
    no: "No",
    fields: {
      lowThreshold: "Alert level (low stock at or below)",
      lowThresholdUnit: "Alert level unit",
      purchaseCost: "Cost per unit (₹)",
      costPercent: "Change cost by %",
      active: "In use",
      madeToOrder: "Made to order",
      componentType: "Component type",
    },
    hints: {
      lowThreshold: "A whole number or up to three decimals, e.g. 10 or 2.5. Use 0 for no alert.",
      costPercent: "e.g. 10 raises the cost by 10%; -5 lowers it by 5%.",
    },
    errors: {
      none: "Tick at least one item first.",
      tooMany: "Too many items ticked at once. Update up to 200 at a time.",
      nothing: "Fill in at least one field to change.",
      threshold: "Enter the alert level as a number, 0 or more.",
      cost: "Enter the cost in rupees, like 120 or 120.50.",
      percent: "Enter a percentage between -90 and 500 that is not 0.",
      generic: "Could not update. Please try again.",
    },
    done: (updated: number, skipped: number) =>
      skipped > 0
        ? `${items(updated)} updated. ${items(skipped)} left as they were (a value did not fit that item).`
        : `${items(updated)} updated.`,
  },

  import: {
    metaTitle: "Import inventory",
    eyebrow: "Stock",
    title: "Import inventory from a CSV",
    description:
      "Update alert levels and costs, receive stock, and (for B2B components) add new components, all from one file. Nothing is changed until every row is checked and you confirm.",
    back: "Back to inventory",
    scopes: { b2c: "Top brands (B2C)", b2b: "Build your brand (B2B)" },
    scopeLabel: "Inventory",
    fileLabel: "CSV file",
    fileHint: "Use the file from Export: it has the right columns. Quantities are in the item's own unit (pieces, ml or g). Leave a cell blank to leave that value as it is.",
    check: "Check file",
    checking: "Checking…",
    apply: (count: number) => `Import ${items(count)}`,
    applying: "Importing…",
    another: "Choose another file",
    columnsTitle: "Columns this import reads",
    columnsB2c: [
      ["slug", "Required. The product's slug, to find its stock."],
      ["lowThreshold", "Alert level in pieces."],
      ["purchaseCost", "Cost per piece in rupees."],
      ["receiveQty", "Pieces that arrived, added as a new batch."],
      ["batchNo", "Batch number for what arrived (made up if blank)."],
      ["mfgDate / expiryDate", "Dates as 2026-12-31."],
      ["reason", "Note kept with the stock movement."],
    ] as const,
    columnsB2b: [
      ["sku or name", "Required. Finds the component; if none matches, a new one is made."],
      ["kind", "New components only: packaging or base."],
      ["unit", "New components only: pcs, ml or g (packaging is always pcs)."],
      ["type", "bottle, tube, jar, pouch, cap, box, label, base or other."],
      ["lowThreshold", "Alert level in the component's unit."],
      ["madeToOrder / active", "yes or no."],
      ["receiveQty", "Amount that arrived, in the component's unit."],
      ["reason", "Note kept with the stock movement."],
    ] as const,
    summary: (ok: number, bad: number) =>
      bad > 0
        ? `${items(ok)} ready, ${items(bad)} with a problem. Fix the file and check it again; nothing is imported while any row has a problem.`
        : `${items(ok)} ready to import.`,
    resultTitle: "Result",
    table: { row: "Row", item: "Item", what: "What happens", problem: "Problem" },
    actions: { update: "Update", create: "Add component", unchanged: "No change" },
    done: (updated: number, created: number) =>
      `Done: ${items(updated)} updated, ${items(created)} added.`,
    errors: {
      file: "Choose a CSV file first.",
      tooLarge: "That file is too large (up to 2 MB).",
      encoding: "That file is not UTF-8 text. Save it as CSV (UTF-8) and try again.",
      empty: "The file has no rows below the heading row.",
      tooMany: "Too many rows. Import up to 2,000 at a time.",
      scope: "Pick an inventory to import into.",
      noKey: "The file needs a heading named slug (B2C) or sku / name (B2B).",
      noMatch: "No product with this slug has stock tracking.",
      duplicate: "This item appears twice in the file.",
      keyBlank: "This row has no slug, SKU or name.",
      threshold: "Alert level must be a whole number of 0 or more.",
      cost: "Cost must be rupees like 120 or 120.50.",
      quantity: "Quantity must be a whole number above 0.",
      date: "Dates must look like 2026-12-31.",
      expiryBeforeMfg: "Expiry is before the manufacturing date.",
      expired: "That expiry date has already passed.",
      yesNo: "Use yes or no.",
      kind: "Kind must be packaging or base.",
      unit: "Unit must be pcs, ml or g (packaging is always pcs).",
      type: "Unknown component type.",
      name: "A new component needs a name.",
      skuTaken: "This SKU belongs to another item.",
      stock: "Stock could not be received for this row.",
      generic: "Could not read this file. Please try again.",
    },
  },
};
