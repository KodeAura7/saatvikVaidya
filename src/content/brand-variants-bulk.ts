// Strings for /admin/catalogue/build-your-brand/variants: change label
// variants and photos of many Build Your Brand products at once. Keep
// user-facing text here so Hindi can be added later.

const products = (n: number) => `${n} ${n === 1 ? "product" : "products"}`;
const variants = (n: number) => `${n} ${n === 1 ? "variant" : "variants"}`;
const photos = (n: number) => `${n} ${n === 1 ? "photo" : "photos"}`;

export const brandVariantsBulk = {
  metaTitle: "Variants and photos in bulk",
  eyebrow: "Build Your Brand",
  title: "Variants and photos in bulk",
  description:
    "Each product is a group. Rename, recolour or remove its label variants, and add or delete photos. Variant changes are only saved when you press Save changes; photos are added and deleted straight away.",
  link: "Variants and photos in bulk",
  back: "Back to Build Your Brand",
  searchLabel: "Search products",
  searchPlaceholder: "Product name",
  count: (shown: number, total: number) => `${shown} of ${products(total)}`,
  empty: "No Build Your Brand products yet.",
  noResults: "No products match your search.",
  clearSearch: "Clear search",

  group: {
    summary: (variantCount: number, photoCount: number) => `${variants(variantCount)}, ${photos(photoCount)}`,
    select: (name: string) => `Select ${name}`,
    selectAll: "Select all products on this page",
    edit: "Open edit page",
    changed: "Not saved yet",
    general: "General photos",
    noGeneral: "No general photos.",
    variantName: (product: string) => `Variant name for ${product}`,
    variantColour: (product: string) => `Pack colour for ${product}`,
    nameLabel: "Name",
    colourLabel: "Pack colour",
    remove: (variant: string, product: string) => `Remove variant ${variant} from ${product}`,
    undo: "Undo",
    willRemove: "Will be removed when you save. Its photos become general photos.",
    noPhotos: "No photos",
    addPhoto: "Add photo",
    addPhotoFor: (variant: string, product: string) => `Add a photo to ${variant} on ${product}`,
    addGeneral: (product: string) => `Add a general photo to ${product}`,
    deletePhoto: (alt: string) => `Delete photo ${alt}`,
    confirmDeletePhoto: "Delete this photo? This cannot be undone.",
    photoAdded: "Photo added.",
    photoDeleted: "Photo deleted.",
    photoFailed: "Could not change the photo. Try again.",
    tooLarge: (size: string) => `That photo is too large. The most is ${size}.`,
  },

  mass: {
    title: "Change selected products",
    selected: (n: number) => `${products(n)} selected`,
    hint: "Applies to the variant with the name you type, in each selected product. Nothing is saved until you press Save changes.",
    action: "What to do",
    actions: { remove: "Remove the variant", rename: "Rename the variant", colour: "Set the pack colour" },
    variantName: "Variant name",
    variantNamePlaceholder: "Name it has now",
    newName: "New name",
    colour: "Pack colour",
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
    changed: (n: number) => `${products(n)} changed`,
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
