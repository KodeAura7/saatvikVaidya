// Admin copy for site settings and homepage content (P1.9). Keep user-facing
// text here so Hindi can be added later.

export const adminSettings = {
  metaTitle: "Settings",
  eyebrow: "Site",
  title: "Settings",
  description:
    "Phone number, footer text, announcement bar, delivery fee, the site-wide discount, seller details and the site switches. Every change is kept in the history.",
  saved: "Settings saved.",
  unchanged: "Nothing changed.",
  formError: "Please fix the highlighted fields.",
  save: "Save",
  historyTitle: "Recent changes",
  historyEmpty: "No changes yet.",
  historyBy: (name: string) => `by ${name}`,
  historySeed: "by the seed or a removed admin",
  groups: {
    courseSections: {
      title: "Course page sections",
      intro: "Every course page shows these sections. The heading and the text here are used whenever a course has no text of its own; each course can override its text on its own edit page.",
      audienceTitle: "Heading: who it is for",
      audienceText: "Default text: who it is for",
      exploreTitle: "Heading: what you will explore",
      exploreItems: "Default points: what you will explore",
      exploreItemsHelp: "One point per line, up to 8. Shown as a numbered list.",
      takeawayTitle: "Heading: what you take away",
      takeawayText: "Default text: what you take away",
      statusTitle: "Heading: programme status",
      statusText: "Default text: programme status",
      watchTitle: "Heading: watch overview",
      watchNote: "Default line above the video",
      documentsTitle: "Heading: course documents",
      documentsNote: "Default line above the document",
      documentsButton: "Document button text",
      watchDocsHelp: "The video and document sections appear on a course once it has a video link or a document link.",
    },
    contact: {
      title: "Contact and footer",
      phone: "Phone number",
      phoneHelp: 'Shown as "+91 92203 58400". The call link is made from it.',
      supportNote: "Support note",
      supportNoteHelp: 'The "Need assistance?" line in the footer.',
      footerTagline: "Footer tagline",
      footerTaglineHelp: "One line under the logo in the footer.",
      popularSearches: "Popular searches",
      popularSearchesHelp:
        "One per line, up to 8. Shown when someone opens the header search.",
    },
    announcement: {
      title: "Announcement bar",
      enabled: "Show the announcement bar",
      enabledHelp: "A slim bar above the header on every page.",
      text: "Announcement text",
      textHelp: "Up to 200 characters.",
      href: "Link target",
      hrefHelp:
        'Optional. A site path such as "/coins", or "modal:sign-in". Leave empty for plain text.',
    },
    shipping: {
      title: "Delivery fee",
      fee: "Delivery fee (₹)",
      feeHelp: "Added at checkout. Prices already include GST.",
      freeFrom: "Free delivery from (₹)",
      freeFromHelp: "Order value from which delivery is free. Leave empty for never.",
    },
    discount: {
      title: "Discount on all products",
      percent: "Discount (%)",
      percentHelp:
        "Taken off every price for everyone, including professional and bulk prices. Shown on the site as a percentage off with the old price struck through. Enter 0 to turn it off.",
    },
    brandBatches: {
      title: "Build Your Brand: batch savings",
      help: 'Shown on every Build Your Brand product as "Save n%" batches, unless the product has batch prices of its own. Quantity and percent both rise from one row to the next. Leave a row empty to not use it.',
      qty: (n: number) => `Batch ${n}: from quantity`,
      percent: (n: number) => `Batch ${n}: save (%)`,
    },
    payment: {
      title: "Payment details (QR and bank)",
      payeeName: "Name shown to customers",
      upiId: "UPI ID",
      upiIdHelp:
        'For example "saatvik@okaxis". Customers get a QR code for it with the amount and order number filled in. Leave empty to show no QR code.',
      bankName: "Bank name",
      accountNumber: "Account number",
      ifsc: "IFSC code",
      ifscHelp: "For example HDFC0001234.",
      note: "Note for customers",
      noteHelp: "Optional. Shown under the payment details, up to 300 characters.",
    },
    seller: {
      title: "Seller details on invoices",
      legalName: "Legal name",
      addressLines: "Address",
      addressLinesHelp: "One to three lines.",
      city: "City",
      stateCode: "State",
      pincode: "PIN code",
      gstin: "GSTIN",
      gstinHelp:
        "15 characters. The first two digits must match the state's GST code.",
    },
    switches: {
      title: "Site switches",
      checkout: "Checkout",
      checkoutHelp:
        "Off: nobody can place a new order. Carts and existing orders still work.",
      coins: "Saatvik Coins",
      coinsHelp: "Off: no earning or redeeming. The other coin rules are edited in Coins.",
      ebooks: "Ebook downloads",
      ebooksHelp: "Off: no ebook can be downloaded. Each book also has its own switch.",
      maintenance: "Maintenance mode",
      maintenanceHelp:
        "On: everyone except signed-in admins sees the maintenance page. Admins can still sign in.",
      maintenanceComingSoonHelp:
        "Locked on by the server setting SITE_COMING_SOON: visitors see the Coming soon page until it is removed and the site redeployed. Admins can still sign in.",
      maintenanceMessage: "Maintenance message",
      maintenanceMessageHelp: "Shown on the maintenance page.",
    },
  },
  errors: {
    phone: 'Use the format "+91 98765 43210".',
    text: "Fill this in (and keep it short).",
    list: "Add one to eight lines, each up to 60 characters.",
    link: 'Use a site path such as "/coins", or "modal:sign-in".',
    announcementText: "Add the text to show.",
    percent: "Enter a whole number from 0 to 90.",
    batch: "Enter whole numbers, and fill both the quantity and the percent.",
    batchOrder:
      "Quantity and percent must be higher than the row above (percent 1 to 90, quantity 2 or more).",
    money: "Enter an amount in rupees, such as 80 or 99.50.",
    addressLines: "Add one to three lines, each up to 120 characters.",
    state: "Choose a state.",
    pincode: "Enter a 6-digit PIN code.",
    upi: 'Enter a UPI ID such as "name@bank", or leave empty.',
    account: "Enter 6 to 24 digits, or leave empty.",
    ifsc: "Enter an IFSC code such as HDFC0001234, or leave empty.",
    gstin: "Enter a valid GSTIN that starts with the state's GST code.",
  },
};

export const adminHome = {
  nav: { sections: "Sections", hero: "Hero slides", offers: "Offers", stats: "Trust stats", quickActions: "Quick actions", categories: "Categories", feedback: "Feedback", why: "Why Saatvik", quizCategories: "Quiz categories", threadCategories: "Dr. Talk categories", resources: "Learning resources", courseFeedback: "Course feedback", talkReports: "Dr. Talk reports", talkTags: "Dr. Talk tags" },
  notFound: "That item could not be found.",
  keyTaken: "That key is already used. Choose another.",
  keyTakenBy: (what: string, name: string) => `This key is already used by the ${what === "Category" ? "category" : "item"} "${name}". Choose a different key.`,
  keyInvalid: "Use lowercase letters, numbers and dashes only.",
  formError: "Please fix the highlighted fields.",
  add: (label: string) => `Add ${label}`,
  newTitle: (label: string) => `New ${label}`,
  editTitle: (name: string) => `Edit ${name}`,
  columns: { title: "Title", key: "Key", status: "Status", sortOrder: "Order", actions: "Actions", items: "Items" },
  viewItems: (count: number, name: string) => `View the ${count} ${count === 1 ? "item" : "items"} in ${name}`,
  search: { label: "Search this list", placeholder: "Title or key" },
  empty: "Nothing here yet.",
  jsonHelp: "JSON. Keep the same structure as the existing items.",
  jsonError: "This isn't valid for this slide type. Check the JSON.",
  sections: {
    metaTitle: "Homepage sections",
    eyebrow: "Homepage",
    title: "Sections",
    description:
      "Switch homepage sections on or off and set the order they appear in. Lower numbers show first.",
    columns: { section: "Section", shown: "Shown", order: "Order", heading: "Heading" },
    shown: "Shown",
    save: "Save sections",
    saved: "Sections saved.",
    edit: "Edit heading",
    editTitle: (name: string) => `Edit the ${name} heading`,
    errors: { order: "Enter a whole number." },
    labels: {
      hero: "Hero slides",
      trust: "Trust strip",
      reels: "Reels",
      offers: "Offers",
      "quick-actions": "Quick actions",
      launch: "Build Your Brand",
      brands: "Brands",
      courses: "Courses and Saatvik Live",
      coins: "Saatvik Coins",
      quiz: "Quiz & Win",
      feedback: "Feedback",
      community: "Community",
      partner: "Profile completion",
      why: "Why Saatvik",
    } as Record<string, string>,
    fields: {
      eyebrow: "Eyebrow",
      title: "Title",
      titleEmphasis: "Title, second line",
      titleEmphasisHelp: "Shown in orange under the title.",
      description: "Description",
      linkLabel: "Link label",
      linkHref: "Link target",
    },
  },
};

export type HomeKindKey =
  | "hero"
  | "offer"
  | "stat"
  | "quick-action"
  | "category"
  | "feedback"
  | "why"
  | "quiz-category"
  | "thread-category"
  | "resource";

export type HomeFieldType = "text" | "textarea" | "select" | "checkbox" | "number" | "json" | "icon";

export type HomeField = {
  name: string;
  label: string;
  type: HomeFieldType;
  help?: string;
  optional?: boolean;
  max?: number;
  options?: readonly { value: string; label: string }[];
  wide?: boolean;
};

const tone = [
  { value: "ORANGE", label: "Orange" },
  { value: "TEAL", label: "Teal" },
  { value: "BLUE", label: "Blue" },
  { value: "GOLD", label: "Gold" },
  { value: "NAVY", label: "Navy" },
  { value: "GREEN", label: "Green" },
] as const;

const link = (name: string, label = "Link target"): HomeField => ({
  name,
  label,
  type: "text",
  optional: true,
  max: 200,
  help: 'A site path such as "/coins", or "modal:sign-in". Leave empty for "coming soon".',
});

const placement: HomeField[] = [
  { name: "sortOrder", label: "Sort order", type: "number", help: "Lower numbers show first." },
  { name: "active", label: "Show on the site", type: "checkbox" },
];

export type HomeKindSpec = {
  label: string;
  plural: string;
  path: string;
  /** The field shown as the row's name in lists. */
  titleField: string;
  fields: HomeField[];
};

export const homeKinds: Record<HomeKindKey, HomeKindSpec> = {
  hero: {
    label: "hero slide",
    plural: "Hero slides",
    path: "hero",
    titleField: "title",
    fields: [
      { name: "eyebrow", label: "Eyebrow", type: "text", max: 80 },
      { name: "title", label: "Title", type: "text", max: 160 },
      { name: "titleEmphasis", label: "Title, second line", type: "text", max: 160, optional: true },
      { name: "body", label: "Text", type: "textarea", max: 400, wide: true },
      { name: "primaryLabel", label: "Main button label", type: "text", max: 80 },
      link("primaryHref", "Main button target"),
      { name: "secondaryLabel", label: "Second button label", type: "text", max: 80, optional: true },
      link("secondaryHref", "Second button target"),
      {
        name: "panelKind",
        label: "Right-hand panel",
        type: "select",
        options: [
          { value: "LAUNCH_STUDIO", label: "Build Your Brand studio" },
          { value: "BRAND_SHOWCASE", label: "Brand showcase" },
          { value: "LEARNING_BOARD", label: "Learning board" },
        ],
      },
      { name: "panel", label: "Panel content", type: "json", wide: true, help: "JSON for the chosen panel type. Copy the structure of an existing slide." },
      { name: "proof", label: "Social-proof row", type: "json", optional: true, wide: true, help: 'Optional JSON: { "initials": ["DR"], "title": "…", "subtitle": "…" }.' },
      ...placement,
    ],
  },
  offer: {
    label: "offer",
    plural: "Offers",
    path: "offers",
    titleField: "title",
    fields: [
      { name: "tone", label: "Colour", type: "select", options: tone },
      { name: "iconText", label: "Icon text", type: "text", max: 8, help: "A short symbol or word, up to 8 characters." },
      { name: "eyebrow", label: "Eyebrow", type: "text", max: 80 },
      { name: "title", label: "Title", type: "text", max: 160 },
      { name: "body", label: "Text", type: "textarea", max: 300, wide: true },
      { name: "linkLabel", label: "Link label", type: "text", max: 80, help: "Also the arrow link's accessible name." },
      link("linkHref"),
      ...placement,
    ],
  },
  stat: {
    label: "trust stat",
    plural: "Trust stats",
    path: "stats",
    titleField: "label",
    fields: [
      { name: "value", label: "Figure", type: "text", max: 40, help: 'For example "150+".' },
      { name: "label", label: "Label", type: "text", max: 80 },
      ...placement,
    ],
  },
  "quick-action": {
    label: "quick action",
    plural: "Quick actions",
    path: "quick-actions",
    titleField: "title",
    fields: [
      { name: "tone", label: "Colour", type: "select", options: tone },
      { name: "iconText", label: "Icon text", type: "text", max: 8 },
      { name: "title", label: "Title", type: "text", max: 80 },
      { name: "description", label: "Description", type: "text", max: 160, wide: true },
      link("href"),
      ...placement,
    ],
  },
  category: {
    label: "category",
    plural: "Categories",
    path: "categories",
    titleField: "name",
    fields: [
      {
        name: "kind",
        label: "Type",
        type: "select",
        options: [
          { value: "FORM", label: "Product form" },
          { value: "PRACTICE_AREA", label: "Practice area" },
        ],
      },
      { name: "name", label: "Name", type: "text", max: 80 },
      { name: "glyph", label: "Devanagari mark", type: "text", max: 8, optional: true, help: 'A short mark shown on the tile, such as "चू".' },
      {
        name: "icon",
        label: "Icon",
        type: "icon",
        optional: true,
        wide: true,
        help: "Shown on the category's row in the Categories list. Pick one, or upload your own (PNG, JPG, WebP or SVG, up to 60 KB).",
      },
      {
        name: "showInTopBrands",
        label: "Show on Top Brands",
        type: "checkbox",
        help: "A product form is listed in the Categories list of the Top Brands page; a practice area is listed in its care-area filter.",
      },
      {
        name: "showInBuildBrand",
        label: "Show on Build Your Brand",
        type: "checkbox",
        help: "A product form is listed in the Categories list of the Build Your Brand page; a practice area is listed in its care-area filter.",
      },
      ...placement,
    ],
  },
  feedback: {
    label: "feedback",
    plural: "Feedback",
    path: "feedback",
    titleField: "caption",
    fields: [
      { name: "imageSrc", label: "Image path", type: "text", max: 200, help: 'A path under public/, such as "/media/feedback-1.jpg".' },
      { name: "imageAlt", label: "Image description", type: "text", max: 200 },
      { name: "badge", label: "Badge", type: "text", max: 60 },
      { name: "quote", label: "Quote", type: "textarea", max: 600, wide: true },
      { name: "caption", label: "Caption", type: "text", max: 160 },
      { name: "linkLabel", label: "Link label", type: "text", max: 80 },
      link("linkHref"),
      { name: "featured", label: "Show large (featured)", type: "checkbox" },
      ...placement,
    ],
  },
  why: {
    label: "step",
    plural: "Why Saatvik steps",
    path: "why",
    titleField: "title",
    fields: [
      { name: "title", label: "Title", type: "text", max: 80 },
      { name: "body", label: "Text", type: "textarea", max: 300, wide: true },
      ...placement,
    ],
  },
  "quiz-category": {
    label: "quiz category",
    plural: "Quiz categories",
    path: "quiz-categories",
    titleField: "name",
    fields: [
      { name: "name", label: "Name", type: "text", max: 80, help: "The heading its quizzes are grouped under on /quiz." },
      { name: "glyph", label: "Box mark", type: "text", max: 8, optional: true, help: 'A short mark shown on its quizzes\' boxes, such as "वात". A quiz can set its own.' },
      ...placement,
    ],
  },
  "thread-category": {
    label: "Dr. Talk category",
    plural: "Dr. Talk categories",
    path: "thread-categories",
    titleField: "name",
    fields: [
      { name: "name", label: "Name", type: "text", max: 80, help: 'Doctors pick it when they start a thread, and it is a filter on /doctor-talk, such as "Kidney care".' },
      { name: "sortOrder", label: "Sort order", type: "number", help: "Lower numbers show first." },
      { name: "active", label: "Show on the site", type: "checkbox", help: "Hidden categories are not offered for new threads; their threads still show under Latest." },
    ],
  },
  resource: {
    label: "learning resource",
    plural: "Learning resources",
    path: "resources",
    titleField: "title",
    fields: [
      { name: "title", label: "Title", type: "text", max: 160 },
      { name: "description", label: "Short description", type: "textarea", max: 400, optional: true, wide: true },
      {
        name: "url",
        label: "Link",
        type: "text",
        max: 500,
        wide: true,
        help: 'A full address such as "https://…/guide.pdf", or a site path such as "/media/guide.pdf". Shown under Ebooks & resources on /courses.',
      },
      {
        name: "resourceType",
        label: "Type",
        type: "select",
        options: [
          { value: "pdf", label: "PDF (download)" },
          { value: "video", label: "Video" },
          { value: "article", label: "Article" },
          { value: "link", label: "Website" },
        ],
      },
      { name: "topic", label: "Topic", type: "text", max: 60, help: 'Used as a filter, such as "Kidney care". Use the same spelling for the same topic.' },
      ...placement,
    ],
  },
};

export const homeKindByPath = Object.fromEntries(
  (Object.entries(homeKinds) as [HomeKindKey, HomeKindSpec][]).map(([kind, spec]) => [spec.path, kind]),
) as Record<string, HomeKindKey>;

/** The Categories list (search, filters, columns, sorting, ticking rows). */
export const adminCategories = {
  count: (n: number) => `${n.toLocaleString("en-IN")} ${n === 1 ? "category" : "categories"}`,
  searchLabel: "Search categories",
  searchPlaceholder: "Name or key",
  statusFilter: "Status",
  kindFilter: "Type",
  shownOnFilter: "Shown on",
  kinds: { FORM: "Product form", PRACTICE_AREA: "Practice area" },
  shownOn: { top: "Top Brands", brand: "Build Your Brand" },
  statuses: { active: "Active", hidden: "Hidden" },
  perPageLabel: "Rows per page",
  activeFilters: "Active filters",
  removeFilter: (label: string) => `Remove filter ${label}`,
  clearAllFilters: "Clear all",
  columnsButton: "Columns",
  columnsTitle: "Show columns",
  columnsReset: "Reset to default",
  moveUp: "Move {label} up",
  moveDown: "Move {label} down",
  columnLabels: {
    name: "Name",
    key: "Key",
    kind: "Type",
    items: "Items",
    topBrands: "Top Brands",
    buildBrand: "Build Your Brand",
    status: "Status",
    order: "Order",
    updated: "Updated",
  },
  yes: "Yes",
  no: "No",
  notApplicable: "–",
  sorts: [
    { value: "order", label: "Display order" },
    { value: "name", label: "Name A to Z" },
    { value: "-name", label: "Name Z to A" },
    { value: "-items", label: "Most items" },
    { value: "items", label: "Fewest items" },
    { value: "-updated", label: "Recently updated" },
  ],
  items: {
    title: (name: string) => `Items in ${name}`,
    countForm: (n: number) => `${n.toLocaleString("en-IN")} ${n === 1 ? "product uses" : "products use"} this product form.`,
    countArea: (n: number) => `${n.toLocaleString("en-IN")} ${n === 1 ? "product is" : "products are"} in this practice area.`,
    empty: "No products are attached to this category yet.",
    lines: { top: "Top Brands", brand: "Build Your Brand" },
    showing: (shown: number, total: number) => `Showing the first ${shown.toLocaleString("en-IN")} of ${total.toLocaleString("en-IN")}.`,
    viewAll: "View all in the catalogue",
    open: (name: string) => `Open ${name}`,
  },
  inline: {
    editLabel: (field: string, name: string) => `${field} for ${name}`,
    invalid: "Those changes could not be saved. Reload the page and try again.",
    saved: (n: number) => `${n.toLocaleString("en-IN")} ${n === 1 ? "category" : "categories"} saved.`,
    partial: (saved: number, failed: number) =>
      `${saved.toLocaleString("en-IN")} saved. ${failed.toLocaleString("en-IN")} could not be saved (a key may already be in use, or a product form still has products) and ${failed === 1 ? "is" : "are"} still marked as changed.`,
    barStatus: (n: number) => `${n.toLocaleString("en-IN")} ${n === 1 ? "category" : "categories"} changed, not saved yet`,
    leaveBody: (n: number) =>
      `${n.toLocaleString("en-IN")} ${n === 1 ? "category" : "categories"} in the table changed and not saved. Save them first, or cancel the changes, before you go to another section.`,
  },
  bulk: {
    selectAll: "Select all categories on this page",
    selectRow: (name: string) => `Select ${name}`,
    selected: (n: number) => `${n.toLocaleString("en-IN")} ${n === 1 ? "category" : "categories"} selected`,
    clear: "Clear",
    show: "Show selected",
    hide: "Hide selected",
    delete: "Delete selected",
    none: "Tick at least one category.",
    generic: "That didn't work. Please try again.",
    shown: (n: number) => (n === 0 ? "They were all shown already." : `${n} ${n === 1 ? "category" : "categories"} shown on the site.`),
    hidden: (n: number) => (n === 0 ? "They were all hidden already." : `${n} ${n === 1 ? "category" : "categories"} hidden from the site.`),
    deleted: (deleted: number, blocked: number) =>
      [
        deleted > 0 ? `${deleted} ${deleted === 1 ? "category" : "categories"} deleted.` : "",
        blocked > 0
          ? `${blocked} ${blocked === 1 ? "was" : "were"} kept because products still use ${blocked === 1 ? "it" : "them"}.`
          : "",
      ]
        .filter(Boolean)
        .join(" ") || "Nothing was deleted.",
    deleteDialog: {
      title: (n: number) => `Delete ${n.toLocaleString("en-IN")} ${n === 1 ? "category" : "categories"}?`,
      body: "This can't be undone. A product form that still has products is kept.",
      confirm: "Delete",
      cancel: "Cancel",
    },
  },
};
