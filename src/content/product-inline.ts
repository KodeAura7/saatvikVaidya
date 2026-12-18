// Strings for editing the catalogue table in place (form, category, practice
// areas). Keep user-facing text here so Hindi can be added later.

const products = (n: number) =>
  `${n.toLocaleString("en-IN")} ${n === 1 ? "product" : "products"}`;

export const productInline = {
  barStatus: (n: number) => `${products(n)} changed, not saved yet`,
  save: "Save changes",
  cancel: "Cancel",
  saving: "Saving…",
  editLabel: (field: string, name: string) => `${field} for ${name}`,
  /** Not "Practice area…", which would clash with the filter button of that name. */
  areasLabel: "Areas",
  noAreas: "None",
  areasSelected: (n: number) => `${n} selected`,
  saved: (n: number) => `${products(n)} saved.`,
  partial: (saved: number, failed: number) =>
    `${products(saved)} saved. ${products(failed)} could not be saved and are still marked as changed.`,
  errors: {
    invalid: "Those changes could not be saved. Reload the page and try again.",
    generic:
      "Something went wrong while saving. Your changes are still here; try again.",
  },
  leave: {
    title: "You have unsaved changes",
    body: (n: number) =>
      `${products(n)} in the table changed and not saved. Save them first, or cancel the changes, before you go to another section.`,
    save: "Save and continue",
    discard: "Cancel changes and continue",
    stay: "Keep editing",
  },
} as const;
