// Strings for /admin/catalogue/build-your-brand/variants: change label
// variants and photos of many Build Your Brand products at once. Keep
// user-facing text here so Hindi can be added later.

const products = (n: number) => `${n} ${n === 1 ? "product" : "products"}`;
const variants = (n: number) => `${n} ${n === 1 ? "variant" : "variants"}`;
const photos = (n: number) => `${n} ${n === 1 ? "photo" : "photos"}`;

export const brandVariantsBulk = {
  metaTitle: "Variants and photos in bulk",
  title: "Variants and photos in bulk",
  back: "Back to Build Your Brand",
  empty: "No Build Your Brand products yet.",
  noResults: "No products match these filters.",

  filters: {
    label: "Filters",
    search: "Search products",
    searchPlaceholder: "Search names, separate several with commas",
    system: "System",
    systemAll: "All",
    systems: { AYURVEDA: "Ayurveda", UNANI: "Unani" } as Record<string, string>,
    form: "Form",
    area: "Practice area",
    all: "All",
    reset: "Reset filters",
    changedOnly: "Changed only",
    count: (shown: number, total: number) => `${shown} of ${products(total)}`,
  },

  group: {
    select: (name: string) => `Select ${name}`,
    selectAll: "Select all shown",
    edit: (name: string) => `Open the edit page of ${name}`,
    changed: "Changed, not saved",
    general: "General photos",
    variantName: (variant: number, product: string) => `Variant ${variant} name for ${product}`,
    remove: (variant: string, product: string) => `Remove variant ${variant} from ${product}`,
    undo: (variant: string) => `Undo removing ${variant}`,
    removed: "Will be removed",
    addPhoto: "Add photo",
    addPhotoFor: (variant: string, product: string) => `Add a photo to ${variant} on ${product}`,
    addGeneral: (product: string) => `Add a general photo to ${product}`,
    deletePhoto: (alt: string) => `Delete photo ${alt}`,
    confirmDeletePhoto: "Delete this photo? This cannot be undone.",
    photoAdded: "Photo added.",
    photoDeleted: "Photo deleted.",
    photoFailed: "Could not change the photo. Try again.",
    tooLarge: (size: string) => `That photo is too large. The most is ${size}.`,
    newVariant: "New variant",
    newName: (product: string) => `Name of a new variant for ${product}`,
    newImage: (product: string) => `Image of the new variant for ${product}`,
    newPickImage: "Image",
    newAdd: "Add",
    newAddFor: (product: string) => `Add the new variant to ${product}`,
    newFull: (max: number) => `Up to ${max} variants`,
    newAdded: "Variant added.",
    newAddedNoPhoto: "Variant added, but its photo could not be uploaded. Add the photo again.",
    newFailed: { invalid: "Could not add that variant.", duplicate: "This product already has a variant with that name.", full: "This product has the most variants allowed.", notFound: "That product no longer exists." },
    counts: (variantCount: number, photoCount: number) => `${variants(variantCount)}, ${photos(photoCount)}`,
  },

  mass: {
    button: "Bulk edit",
    title: "Change selected products",
    selected: (n: number) => `${products(n)} selected`,
    action: "What to do",
    actions: { remove: "Remove the variant", rename: "Rename the variant" },
    variantName: "Variant name",
    variantNamePlaceholder: "Name it has now",
    newName: "New name",
    apply: "Apply to selected",
    clear: "Clear selection",
    needName: "Type the variant name first.",
    needNewName: "Type the new name.",
    nameTooLong: (max: number) => `Use ${max} characters or fewer.`,
    result: (done: number, missing: number, skipped: number) =>
      [
        `Changed ${products(done)}.`,
        missing > 0 ? `${products(missing)} had no variant with that name.` : "",
        skipped > 0 ? `${products(skipped)} skipped, because a product must keep one variant and names must differ.` : "",
      ]
        .filter(Boolean)
        .join(" "),
  },

  errors: {
    name: (max: number) => `Enter a name of up to ${max} characters.`,
    duplicate: "Another variant already uses this name.",
    none: "A product must keep at least one variant.",
  },

  bar: {
    changed: (n: number, hidden: number) =>
      hidden > 0 ? `${products(n)} changed (${hidden} hidden by the filters)` : `${products(n)} changed`,
    removing: (n: number) => `Will remove ${variants(n)}.`,
    nothing: "No changes yet",
    save: "Save changes",
    cancel: "Cancel",
    confirmCancel: "Discard all changes that are not saved?",
    fixErrors: "Fix the highlighted names to save.",
    tooMany: (max: number) => `Save at most ${products(max)} at a time.`,
  },

  result: {
    saved: (n: number) => `Saved ${products(n)}.`,
    partial: (saved: number, failed: number) => `Saved ${products(saved)}. ${products(failed)} could not be saved.`,
    failed: "Could not save. Try again.",
    productFailed: "Could not save this product. Check its variants and try again.",
    notFound: "This product no longer exists.",
    stale: "This product's variants changed since the page loaded. Reload the page and try again.",
  },
} as const;
