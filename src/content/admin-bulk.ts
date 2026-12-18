// Strings shared by the dense bulk-edit screens of the admin (menus, view
// switches, wrap toggle). Keep user-facing text here so Hindi can be added later.

export const adminBulk = {
  menus: {
    import: "Import",
    export: "Export",
    importProducts: "Import products (CSV)",
    importImages: "Import images",
    importVariantPhotos: "Import variant photos",
    importBrandTerms: "Import brand terms (CSV)",
    exportProducts: "Export products (CSV)",
    exportPhotos: "Export photos (ZIP)",
    exportVariantPhotos: "Export variant photos (ZIP)",
  },
  bulkVariants: "Variants and photos in bulk",
  wrap: { label: "Wrap text", on: "Text wraps", off: "Text on one line" },
  view: {
    label: "View",
    image: "Image view",
    record: "Record view",
  },
} as const;
