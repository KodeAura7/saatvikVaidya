// Strings for Build Your Brand (P2.1): /launch, /my-brand, the admin
// brand-order pages, the CSV import and the brand messages. Keep
// user-facing text here so Hindi can be added later.

const count = (n: number) => n.toLocaleString("en-IN");

export const brand = {
  launch: {
    metaTitle: "Build Your Brand",
    eyebrow: "Build Your Brand",
    title: "Your product, your label.",
    titleEmphasis: "We'll make the rest.",
    intro:
      "Add the products you want to your brand cart and set how many of each. Then add your logo and packaging details once for the whole order, and pay. Your cart is saved to your account.",
    stepsLabel: "Build Your Brand steps",
    /** Shown under the steps bar on every Build Your Brand step. */
    discountNote: "Order more pieces and your discount gets bigger.",
    steps: [
      "Choose a product",
      "Design your label",
      "Checkout & track",
    ] as const,
    /** Second line under each step in the steps bar. */
    stepDetails: [
      "Pick the formulation and batch",
      "Add brand and marketer details",
      "Approve the proof, then pay",
    ] as const,
    /** The v2 page hero: kicker, title, line and the side note. */
    hero: {
      kicker: "Formulation studio",
      title: "Build Your Brand",
      line: "Choose a formulation, personalise your label and track your batch from review to dispatch.",
      noteStatus: "Built for professionals",
      noteTitle: "Every order is reviewed",
      noteLine:
        "Our team checks the product, quantity and label details and sends you a label proof before anything is printed.",
    },
    /** Signed-out visitors see the catalogue and a prompt to sign in. */
    guest: {
      title: "Sign in to start your brand",
      line: "Browse the formulations and prices freely. Sign in or register to add products to your brand cart, upload your logo and place the order.",
      signIn: "Sign in to start",
      cardAction: "Sign in to customise",
      cardActionLabel: (name: string) => `Sign in to customise ${name}`,
    },
    /** The live product preview card on the signed-out view. */
    preview: {
      eyebrow: "Live product preview",
      badge: "GMP",
      yourLogo: "Your logo",
      kicker: (form: string) => `${form} · Private label`,
      title: "Your product. Your identity.",
      line: "Upload your logo, add your Marketed By details and order in simple steps of the minimum.",
      quantity: "Select quantity",
      quantityLabel: (name: string) => `Quantity for ${name}`,
      minimumNote: (n: number, unit: string) => `Minimum ${count(n)} ${unit}`,
      branded: "Branded price",
      perUnit: "/unit",
      total: "Estimated total",
      units: (n: number, unit: string) => `${count(n)} ${unit}`,
      footnote:
        "Minimums and prices vary by formulation and pack size. GST included.",
      labelTitle: "Label preview",
      yourBrand: "Your brand",
      marketedBy: (name: string) => `Marketed by ${name}`,
      product: "Product",
      products: (n: number) => (n === 1 ? "1 product" : `${count(n)} products`),
      brand: "Brand",
      labelNote:
        "A guide to how your details sit on the pack. Our team checks the final label text before production.",
    },
    catalogueTitle: "Featured formulations",
    cartWord: "Cart",
    cartLabel: (n: number) =>
      `Brand cart, ${n} ${n === 1 ? "product" : "products"}`,
    /** UI v3: the client's v10 Build Your Brand catalogue. */
    v3: {
      familyLabel: "Formulation family",
      family: { AYURVEDIC: "Classical", PATENT: "Patent" } as Record<
        "PATENT" | "AYURVEDIC",
        string
      >,
      browse: "Browse the catalogue",
      title: (type: "PATENT" | "AYURVEDIC", system?: "AYURVEDA" | "UNANI") =>
        `${type === "PATENT" ? "Patent" : "Classical"} / ${system === "UNANI" ? "Unani" : "Ayurveda"}`,
      systemLabel: "System",
      systemTabsLabel: "System of medicine",
      systems: { AYURVEDA: "Ayurveda", UNANI: "Unani" } as Record<
        "AYURVEDA" | "UNANI",
        string
      >,
      showMore: "Show more products",
      allPacks: "All packs",
      tile: {
        classical: (system: string) => `Classical · ${system}`,
        patent: "Patent",
        designPreview: "Design preview",
        packSizes: (n: number) => `${n} pack sizes`,
        netRate: "Net rate",
        netRateFor: (pack: string) => `Net rate · ${pack}`,
        select: "Select pack",
      },
      packsLabel: "Pack size",
      topic: "Filter by disease / care area",
      topicNote: "For catalogue discovery, not treatment advice.",
      allCareAreas: "All care areas",
      searchPlaceholder: "Search a product or pack",
      sortLabel: "Sort",
      apply: "Apply",
      categories: "Categories",
      all: "All",
    },
    types: {
      PATENT: "Patent medicines",
      AYURVEDIC: "Ayurvedic medicines",
    } as Record<"PATENT" | "AYURVEDIC", string>,
    viewAll: "View all",
    yourBrand: (form: string) => `Your brand · ${form}`,
    sideForm: "Product form",
    sideArea: "Shop by Disease",
    allFormulations: "All formulations",
    allAreas: "Shop by Disease",
    allFormsOption: "All product",
    stepOf: (n: number, total: number) => `Step ${n} of ${total}`,
    back: "Back",
    continue: "Save and continue",
    edit: "Edit",
    editLabel: (section: string) => `Edit ${section.toLowerCase()}`,
    off: {
      title: "We're not taking new orders right now",
      line: "Please try again later.",
    },
  },

  product: {
    title: "Choose your products",
    line: "Add as many products as you like to your brand cart. Each shows its minimum order, branded price and any bulk prices.",
    searchLabel: "Search products",
    searchPlaceholder: "Search by name",
    search: "Search",
    formsLabel: "Browse by product type",
    allForms: "All forms",
    empty:
      "No products match these filters. Try another search or clear the filters.",
    clearAll: "Clear all filters",
    results: (n: number) => (n === 1 ? "1 product" : `${count(n)} products`),
    resultsFor: (n: number, q: string) =>
      `${n === 1 ? "1 product" : `${count(n)} products`} for “${q}”`,
    catalogueTag: "Private label",
    filters: {
      label: "Filter and sort branded products",
      toggle: "Filters & sort",
      toggleCount: (n: number) => `Filters & sort (${n})`,
      form: "Product type",
      area: "Shop by Disease",
      maker: "Brand",
      any: "All",
      sort: "Sort by",
      apply: "Apply",
      clear: "Clear all",
      active: "Active filters",
      remove: (label: string) => `Remove filter: ${label}`,
      search: (q: string) => `“${q}”`,
      price: "Branded price per unit",
      priceMin: "Lowest price",
      priceMax: "Highest price",
      priceRange: (low: string, high: string) => `${low} to ${high}`,
      priceFrom: (low: string) => `From ${low}`,
      priceUpTo: (high: string) => `Up to ${high}`,
      sorts: {
        featured: "Featured",
        "price-asc": "Price: low to high",
        "price-desc": "Price: high to low",
        name: "Name: A to Z",
        newest: "Newest",
      },
    },
    none: {
      title: "No products are open for branded orders yet",
      line: "Our team is adding them. Please check back soon, or call us to talk it through.",
    },
    minimum: (n: number, unit: string) => `Minimum ${count(n)} ${unit}`,
    steps: (n: number) => `Order in steps of ${count(n)}`,
    price: (price: string) => `${price} each`,
    priceNote: "Branded price, GST included",
    add: "Add to brand cart",
    addLabel: (name: string) => `Add ${name} to your brand cart`,
    addMore: (n: number) => `Add ${count(n)} more`,
    addMoreLabel: (name: string, n: number) =>
      `Add ${count(n)} more ${name} to your brand cart`,
    /** From the stock of the components the product is made of. */
    available: (n: number, unit: string) =>
      `Can make up to ${count(n)} ${unit} now`,
    outOfStock: "Out of stock for now",
    outOfStockLine:
      "We're restocking the packaging for this product. Please check back soon, or call us.",
    inCart: "In cart",
    inCartLine: (n: number, unit: string) => `${count(n)} ${unit} in your cart`,
    added: "Added to your brand cart",
    bulkFrom: (n: number, unit: string, price: string) =>
      `Bulk: ${price} each from ${count(n)} ${unit}`,
    listLabel: "Products for your brand",
    cartBar: {
      label: "Your brand cart",
      summary: (products: number, units: number, total: string) =>
        `${products === 1 ? "1 product" : `${count(products)} products`} · ${count(units)} units · ${total}`,
      view: "View brand cart",
    },
  },

  cart: {
    title: "Your brand cart",
    line: "Set how many of each product. Quantities go in steps of each product's minimum, and bulk prices apply on their own as quantities grow.",
    listLabel: "Products in your brand cart",
    count: (n: number) => (n === 1 ? "1 product" : `${count(n)} products`),
    empty: {
      title: "Your brand cart is empty",
      line: "Add products from the catalogue to start your branded order.",
      browse: "Browse products",
    },
    quantityFor: (name: string, unit: string) =>
      `Quantity of ${name} (${unit})`,
    decrease: (name: string, n: number) =>
      `Fewer ${name}, take off ${count(n)}`,
    increase: (name: string, n: number) => `More ${name}, add ${count(n)}`,
    steps: (n: number, unit: string) =>
      `Minimum ${count(n)} ${unit}, in steps of ${count(n)}`,
    snapped: (n: number, min: number) =>
      `Quantities go in steps of ${count(min)}, so this is now ${count(n)}.`,
    max: "Your entered price is too high",
    each: (price: string) => `${price} each`,
    bulkApplied: "Bulk price",
    lineTotal: "Line total",
    tiersLabel: (name: string) => `Prices for ${name}`,
    tier: (n: number, unit: string, price: string) =>
      `${count(n)}+ ${unit}: ${price} each`,
    currentTier: "your price",
    nextTier: (n: number, unit: string, price: string) =>
      `Add ${count(n)} more ${unit} to pay ${price} each.`,
    remove: "Remove",
    removeLabel: (name: string) => `Remove ${name} from your brand cart`,
    removed: "Removed from your brand cart",
    unavailable:
      "This product isn't available for branded orders now. Remove it to continue.",
    overStock: (n: number, unit: string) =>
      n > 0
        ? `We can make up to ${count(n)} ${unit} of this right now. Lower the quantity to continue.`
        : "This product is out of stock for now. Remove it to continue, or call us.",
    invalid: (min: number) =>
      `Choose a quantity in steps of ${count(min)}, starting at ${count(min)}.`,
    overLimit: "Your entered price is too high",
    tooManyLines: (max: number) =>
      `A brand cart can hold up to ${count(max)} products. Place this order first, then start another.`,
    summaryTitle: "Cart total",
    itemsLabel: "Products",
    continue: "Continue to delivery & payment",
    addMore: "Add another product",
    errors: {
      unavailable: "That product isn't available for branded orders now.",
      notInCart:
        "That product is no longer in your brand cart. The page has been refreshed.",
      quantity: (min: number) =>
        `Choose a quantity in steps of ${count(min)}, starting at ${count(min)}.`,
      aboveStock: (n: number) =>
        n > 0
          ? `We can make up to ${count(n)} of this right now.`
          : "This product is out of stock for now.",
      tooLarge: "Your entered price is too high",
      tooManyLines: (max: number) =>
        `A brand cart can hold up to ${count(max)} products.`,
      generic: "We couldn't update your brand cart. Please try again.",
    },
  },

  /** The product page ("View & customise") and the Quantity & brand step. */
  customise: {
    view: "View & customise",
    viewLabel: (name: string) => `View and customise ${name}`,
    back: "All formulations",
    backToProducts: "Back to products",
    designView: "Pack design preview",
    designPick: "Select your Preferred sticker Design",
    designNote:
      "For design selection only. Final label and wording require review.",
    previewBadge: "Design preview",
    cataloguePack: "Catalogue pack",
    baseRate: "Base net rate / pack",
    batchTitle: "Choose your batch",
    batchMin: (n: number) => `Min. ${n}`,
    batchSave: (pct: number) => `Save ${pct}%`,
    next: "Next: add your brand name, upload your logo and review the sticker before payment.",
    details: {
      form: "Form",
      pack: "Pack",
      batch: "Batch size",
      rate: "Net rate",
    },
    batch: (n: number, unit: string) => `${count(n)} ${unit}`,
    rate: (price: string) => `${price} / unit`,
    variantLabel: "Label theme",
    themes: {
      "classic-green": "Classic Green",
      "saffron-glow": "Saffron Glow",
      "royal-maroon": "Royal Maroon",
      "minimal-white": "Minimal White",
    } as Record<string, string>,
    packKicker: "Classic Ayurveda",
    packBrand: "Your Brand",
    packMarketed: "Mktd. by Your clinic",
    packMrp: "MRP ₹ —",
    continue: "Continue — select label",
    quantityTitle: "Number of packs",
    quantityMin: (min: number) => `Minimum: ${min} packs, in steps of ${min}.`,
    yourRate: "Your net rate / pack",
    batchTotal: (n: number) => `Batch total · ${n} packs`,
    signIn: "Sign in to continue",
    inCart:
      "This product is already in your brand cart. Continuing keeps its quantity and saves the new label theme.",
    errors: {
      generic: "We couldn't add this product. Please try again.",
    },
    notFound: "This product isn't open for branded orders.",
  },

  brandStep: {
    detailsKicker: "Step 2 / Personalisation",
    quantityTitle: "1. Quantity",
    quantityLine: "Products are made in batches. Each + adds one full batch.",
    quantityMeta: (units: number, batch: number) =>
      `${count(units)} units · ${batch === 1 ? "1 batch" : `${count(batch)} batches`}`,
    addAnother: "+ Add another product",
    themeLine: (theme: string, price: string) => `${theme} • ${price}/unit`,
    profileName: "My brand",
    detailsTitle: "What should appear on your label?",
    brandName: "Brand name",
    brandNamePlaceholder: "e.g. Arogya Clinic",
    mrpTitle: "MRP per pack",
    mrpHelp: (price: string, max: string) =>
      `Printed on the pack. Not below ${price}, your net rate, and not above ${max}.`,
    mrpLabel: (name: string) => `MRP per pack of ${name}`,
    marketedByName: "Marketed By · legal name",
    address: "Marketed By · Complete Address",
    addressHelp: "House or shop number, building and street.",
    addressPlaceholder: "Street, area, city and state",
    pin: "Marketed By · PIN code",
    phone: "Contact phone",
    email: "Contact email",
    logo: "Brand logo",
    logoHelp: "PNG or JPG, square works best",
    logoPlaceholder: "Logo",
    logoRequired: "Add your logo, the pack can't be printed without it.",
    upload: "Upload logo",
    replaceLogo: "Replace logo",
    continue: "Continue to delivery & payment",
    saving: "Saving…",
    hint: "Fill brand name, logo, marketer details and the MRP for each product.",
    summaryUnits: (n: number) => `${count(n)} units`,
    summaryNote: "GST and delivery added in the next step",
    previewTitle: "Live label preview",
    errors: {
      brandName: "Enter your brand name (up to 80 characters).",
      marketedByName:
        "Enter the legal name of the marketer (up to 120 characters).",
      address: "Enter the full postal address (up to 300 characters).",
      pin: "Enter a 6-digit PIN code.",
      phone: "Enter a phone number of 8 to 15 digits.",
      email: "Enter a valid email address.",
      mrp: {
        missing: "Enter the MRP in rupees.",
        low: (price: string) =>
          `The MRP can't be below your net rate of ${price}.`,
        high: (max: string) =>
          `The MRP can't be above ${max} for this product.`,
      },
      notReady: "Set a valid quantity for every product first.",
      generic: "We couldn't save your brand details. Please try again.",
    },
  },

  packaging: {
    title: "Your packaging",
    line: "Pick the brand to print. Our team checks it with you before printing.",
    logo: {
      label: "Logo",
      help: "PNG, JPG or PDF, up to 5 MB.",
      upload: "Upload logo",
      replace: "Replace logo",
      uploading: "Uploading…",
      uploaded: "Logo uploaded",
      previewAlt: (brandName: string) =>
        `Your logo${brandName ? ` for ${brandName}` : ""}`,
      pdf: "PDF logo",
      view: "Open the file",
      errors: {
        empty: "That file is empty. Choose another one.",
        tooLarge: (max: string) =>
          `That file is too large. The limit is ${max}.`,
        fileType:
          "Upload a PNG, JPG or PDF file. SVG and other types aren't accepted.",
        rateLimited: "Too many uploads. Please wait a while and try again.",
        signedOut: "Your session ended. Sign in again to upload.",
        failed: "The upload didn't work. Please try again.",
      },
    },
    notes: "Notes for our team",
    notesHelp: "Anything else we should know about this order.",
    optional: "Optional",
    errors: {
      logo: "Add a logo to this brand before you continue.",
      notes: "Keep the notes under 1,000 characters.",
      noProfile: "Choose a brand, or add a new one.",
      labels:
        "Some labels are too long for their pack. Shorten the highlighted text.",
      form: "Check the highlighted fields.",
    },
  },

  /** Saved brand profiles, like saved addresses. */
  profiles: {
    title: "Your brands",
    line: "Save each brand once and pick it whenever you add more products.",
    listLabel: "Your saved brands",
    empty: {
      title: "No saved brand yet",
      line: "Add your brand's name, logo and details. You can use it again on every order.",
    },
    add: "Add a new brand",
    addFirst: "Add your brand",
    badgeDefault: "Default",
    badgeSelected: "Used for this order",
    noLogo: "No logo yet",
    logoNeeded: "Add a logo to use this brand on an order.",
    use: "Use this brand",
    useLabel: (name: string) => `Use ${name} for this order`,
    makeDefault: "Make default",
    makeDefaultLabel: (name: string) => `Make ${name} the default brand`,
    edit: "Edit",
    editLabel: (name: string) => `Edit ${name}`,
    remove: "Delete",
    removeLabel: (name: string) => `Delete ${name}`,
    removeConfirm: (name: string) =>
      `Delete ${name}? Orders you already placed are not changed.`,
    removeYes: "Yes, delete",
    removeNo: "Keep it",
    colours: (primary: string | null, secondary: string | null) =>
      [
        primary && `Main colour ${primary}`,
        secondary && `Second colour ${secondary}`,
      ]
        .filter(Boolean)
        .join(", "),
    form: {
      newTitle: "Add a brand",
      editTitle: (name: string) => `Edit ${name}`,
      line: "These are the shared details. Each product's label starts from them, and you can change any of it for one product later.",
      save: "Save brand",
      saveNew: "Save and add logo",
      cancel: "Back to your brands",
      makeDefault: "Use as my default brand",
      groups: {
        identity: "Brand",
        descriptions: "Descriptions",
        company: "Company and contact",
        colours: "Colours",
      },
    },
    fields: {
      profileName: "Name in your list",
      profileNameHelp: "Only you see this, e.g. Ayush range.",
      brandName: "Brand name",
      brandNameHelp: "As it should appear on the pack.",
      tagline: "Tagline",
      shortDescription: "Short description",
      shortDescriptionHelp: "For small packs like tubes. Up to 160 characters.",
      longDescription: "Long description",
      longDescriptionHelp:
        "For bottles, jars and pouches. Up to 600 characters.",
      marketedByName: "Marketed by: name",
      marketedByNameHelp:
        "The business that sells the product, as printed on the pack.",
      marketedByAddress: "Marketed by: address",
      contactPhone: "Contact number",
      contactPhoneHelp:
        "Printed for customer care. Include the STD code for a landline.",
      marketedByPin: "Marketed by: PIN code",
      contactEmail: "Contact email",
      licenceNumbers: "Licence numbers",
      licenceNumbersHelp:
        "e.g. manufacturing licence and FSSAI number, one per line.",
      primaryColour: "Main colour",
      secondaryColour: "Second colour",
      colourNone: "Not chosen",
      /** Where the colour picker starts when nothing is chosen (never saved). */
      colourStart: "#000000",
      colourPick: "Choose a colour",
      colourClear: "Clear",
    },
    messages: {
      saved: "Brand saved.",
      deleted: "Brand deleted.",
      defaultSet: "Default brand changed.",
      chosen: "Brand chosen for this order.",
    },
    errors: {
      profileName: "Enter a name for this brand (up to 60 characters).",
      brandName: "Enter your brand name (up to 80 characters).",
      tagline: "Keep the tagline under 120 characters.",
      shortDescription:
        "Keep the short description under 160 characters, on one line.",
      longDescription: "Keep the long description under 600 characters.",
      marketedByName: "Keep the name under 120 characters.",
      marketedByAddress: "Keep the address under 300 characters.",
      contactPhone: "Enter a phone number of 8 to 15 digits.",
      marketedByPin: "Enter a 6-digit PIN code.",
      contactEmail: "Enter a valid email address.",
      licenceNumbers: "Keep the licence numbers under 300 characters.",
      colour: "Choose a colour, or clear it.",
      tooMany: (max: number) =>
        `You can save up to ${max} brands. Delete one to add another.`,
      notFound: "We couldn't find that brand.",
      form: "Check the highlighted fields.",
      generic: "That didn't work. Please try again.",
    },
  },

  /** Per-product label details on step 3. */
  labels: {
    theme: "Label theme",
    packMrp: "MRP per pack",
    title: "Label for each product",
    line: "Each label starts from your brand, fitted to that product's pack. Change anything for one product without changing your saved brand.",
    productLabel: (name: string) => `Label for ${name}`,
    area: (name: string, width: number, height: number) =>
      `${name} pack · printable area ${width} × ${height} mm`,
    logo: (width: number, height: number, placement: string) =>
      `Logo up to ${width} × ${height} mm, ${placement}`,
    placements: {
      "top-left": "top left",
      "top-center": "top centre",
      "top-right": "top right",
      center: "in the centre",
      "bottom-center": "bottom centre",
    },
    fields: {
      brandName: "Brand name",
      tagline: "Tagline",
      description: "Description",
      ingredients: "Ingredients",
      usage: "How to use",
      marketedByName: "Marketed by: name",
      marketedByAddress: "Marketed by: address",
      contactPhone: "Contact number",
      licenceNumbers: "Licence numbers",
    },
    descriptionShort: "Uses your short description",
    descriptionLong: "Uses your long description",
    fromProduct: "Starts from the product's own text",
    left: (n: number, limit: number) => `${n} of ${limit} characters left`,
    over: (n: number, limit: number) =>
      `${n} characters too long: this label fits ${limit}.`,
    blankBrand: "The brand name can't be empty.",
    shortened: "Shortened to fit this pack. Edit it if you like.",
    changed: "Changed for this product",
    reset: "Reset to your brand",
    resetLabel: (field: string, product: string) =>
      `Reset ${field} for ${product} to your brand`,
    notPrinted: (fields: string) => `Not printed on this pack: ${fields}.`,
    summaryOver: (n: number) =>
      n === 1
        ? "1 label has text that is too long."
        : `${n} labels have text that is too long.`,
    overBadge: "Too long",
    changedBadge: "Edited",
    empty: "Add products to your brand cart first.",
    review: {
      title: "Labels",
      none: "No label details",
      edited: "Edited for a product",
    },
  },

  review: {
    title: "Review and pay",
    line: "Check everything below, choose where to deliver, then pay.",
    products: "Products",
    confirm:
      "I have checked the brand, logo, marketer details and selected designs for every pack.",
    packaging: "Packaging",
    themeMrp: (theme: string, mrp: string) => `Label ${theme} · MRP ${mrp}`,
    units: (n: number, unit: string) => `${count(n)} ${unit}`,
    noLogo: "No logo yet",
    summaryTitle: "Order summary",
    itemDetail: (n: number, unit: string, price: string) =>
      `${count(n)} ${unit} · ${price} each`,
    place: "Place order and pay",
    note: "You'll see the payment screen next. Prices are checked again when you place the order.",
    errors: {
      address: "Choose a delivery address.",
      draft:
        "Something in your order is missing. Go back through the steps and try again.",
      changed:
        "A price or product in your brand cart changed. Check your cart and try again.",
      paymentsOff: "Online payment is not available right now.",
      checkoutOff:
        "We're not taking new orders right now. Please try again later.",
      generic: "We couldn't place your order. Please try again.",
    },
  },

  myBrand: {
    metaTitle: "My Brand",
    eyebrow: "My Brand",
    title: "Your branded orders.",
    titleEmphasis: "Every label, in one place.",
    heroLine:
      "Follow each branded order from payment to label proof, production and dispatch, and pick up an unfinished brand cart where you left it.",
    note: {
      status: "Built for professionals",
      title: "Every order is reviewed",
      line: "We send a label proof for your approval before anything is printed.",
    },
    start: "Start your brand",
    continueDraft: "Continue your order",
    draftLine: (products: number) =>
      `You have ${products === 1 ? "1 product" : `${count(products)} products`} in your brand cart.`,
    another: "Order more products in your own packaging.",
    empty: {
      title: "No branded orders yet",
      line: "Order products in your own packaging: add them to your brand cart, add your logo, choose how many and pay.",
    },
    more: (n: number) => `and ${count(n)} more`,
    listLabel: "Your branded orders",
    orderLabel: (number: string) => `Order ${number}`,
    units: (n: number, unit: string) => `${count(n)} ${unit}`,
    placedOn: (date: string) => `Placed ${date}`,
    view: "View",
    viewLabel: (number: string) => `View order ${number}`,
  },

  detail: {
    metaTitle: (number: string) => `Brand order ${number}`,
    eyebrow: "Brand order",
    back: "All brand orders",
    testNote: "This was a test payment: no money was taken.",
    timelineLabel: "Order progress",
    timeline: {
      confirmed: "Confirmed",
      production: "Production",
      quality: "Quality check",
      dispatch: "Dispatch",
    },
    next: {
      pending_payment:
        "Waiting for payment. Your order goes ahead once it's paid.",
      payment_failed: "The last payment didn't go through. You can try again.",
      cancelled: "This order was cancelled.",
    },
    /** What happens next, by stage of a paid order. */
    stageNext: {
      awaiting_proof:
        "Your order is confirmed. Our team will start making it soon.",
      proof_sent:
        "Your label proof is ready. Please check it below and approve it, or ask for changes.",
      changes_requested:
        "We've got your changes. Our team will send a new proof soon.",
      proof_approved: "Proof approved. Printing will start soon.",
      in_production:
        "Your packaging is being printed and your order is being made.",
      quality_check: "Your order is being checked before it leaves us.",
      dispatched: "Your order is on its way.",
      delivered: "Delivered. Thank you for ordering with us.",
      cancelled: "This order was cancelled.",
    },
    stageLabels: {
      awaiting_proof: "Confirmed",
      proof_sent: "Proof ready",
      changes_requested: "Changes requested",
      proof_approved: "Proof approved",
      in_production: "In production",
      quality_check: "Quality check",
      dispatched: "Dispatched",
      delivered: "Delivered",
      cancelled: "Cancelled",
    },
    pay: "Pay now",
    tryAgain: "Try again",
    packaging: "Packaging",
    brandName: "Brand name",
    tagline: "Tagline",
    marketedBy: "Marketed by",
    contactPhone: "Contact number",
    contactEmail: "Contact email",
    licenceNumbers: "Licence numbers",
    shortDescription: "Short description",
    longDescription: "Long description",
    colours: "Colours",
    notes: "Notes",
    logo: "Logo",
    downloadLogo: "Download logo",
    labelsTitle: "Labels as ordered",
    labelsLine:
      "The label text for each product, exactly as it was ordered. Your proofs use this.",
    noLabel: "No label details were saved with this order.",
    deliverTo: "Delivering to",
    payment: "Payment",
    none: "None",
  },

  proof: {
    title: "Label proof",
    line: "This is how your label will be printed. Nothing is printed until you approve a proof.",
    version: (n: number) => `Version ${n}`,
    latest: "Latest",
    sentOn: (date: string) => `Sent ${date}`,
    note: "Note from our team",
    view: "Open proof",
    download: "Download proof",
    viewLabel: (n: number) => `Open proof version ${n}`,
    downloadLabel: (n: number) => `Download proof version ${n}`,
    statuses: {
      pending: "Waiting for you",
      approved: "Approved",
      changes_requested: "Changes requested",
      superseded: "Replaced by a newer version",
    },
    yourComment: "Your changes",
    approve: "Approve this proof",
    approveHelp: "Approving lets us start printing. It can't be undone.",
    changes: "Ask for changes",
    commentLabel: "What should change?",
    commentHelp: "Tell us what to fix, in up to 1,000 characters.",
    send: "Send changes",
    earlier: "Earlier versions",
    approved: "Proof approved. We'll start printing soon.",
    changesSent: "Thank you. We've sent your changes to our team.",
    errors: {
      comment: "Tell us what should change (up to 1,000 characters).",
      not_allowed:
        "This proof can't be decided now. Refresh the page to see where your order is.",
      not_found: "We couldn't find that order.",
      invalid:
        "Something is wrong with what you sent. Please check it and try again.",
      generic: "We couldn't save that. Please try again.",
    },
    history: "Order history",
    historyLine: (stage: string, date: string, who: string) =>
      `${stage} · ${date} · ${who}`,
    actors: { admin: "Our team", customer: "You", system: "Automatic" },
    tracking: "Delivery",
    courier: (name: string, awb: string) => `${name}, tracking number ${awb}`,
  },

  admin: {
    nav: "Brand orders",
    metaTitle: "Brand orders",
    eyebrow: "Build Your Brand",
    title: "Brand orders",
    description:
      "Orders in the customer's own packaging, with their logo and label details.",
    searchLabel: "Search",
    searchPlaceholder: "Order number, brand, name or phone",
    statusFilter: "Status",
    count: (n: number) =>
      n === 1 ? "1 brand order" : `${count(n)} brand orders`,
    empty: "No brand orders yet.",
    columns: {
      order: "Order",
      brand: "Brand",
      customer: "Customer",
      total: "Total",
      status: "Status",
      date: "Placed",
      actions: "Actions",
    },
    units: (n: number, unit: string) => `${count(n)} ${unit}`,
    view: "View",
    viewLabel: (number: string) => `View brand order ${number}`,
    detail: {
      metaTitle: (number: string) => `Brand order ${number}`,
      back: "All brand orders",
      customer: "Customer",
      userType: "Account type",
      verification: "Verification",
      email: "Email",
      phone: "Phone",
      deletedUser: "Account deleted",
      packaging: "Packaging",
      logo: "Logo",
      downloadLogo: "Download logo",
      labelsTitle: "Labels as ordered",
      labelsLine:
        "The approved label text for each product. Print exactly this.",
      noLabel: "No label details were saved with this order.",
      products: "Products",
      product: "Product",
      quantity: "Quantity",
      unitPrice: "Price each",
      lineTotal: "Line total",
      total: "Total",
      payment: "Payment",
      attempt: (n: number) => `Attempt ${count(n)}`,
      deliverTo: "Deliver to",
      fullOrder: "Payment, invoice and delivery",
      uploadTitle: "Send a new proof",
      uploadHelp: "PDF, PNG or JPG, up to 10 MB.",
      fileLabel: "Proof file",
      noteLabel: "Note for the customer",
      noteHelp: "Up to 500 characters.",
      upload: "Send proof",
      uploading: "Sending...",
      uploaded: (version: number) => `Version ${version} sent to the customer.`,
      status: "Status",
      updateStatus: (label: string) => `Update status to ${label}`,
      finished: "This order is finished.",
      cancelled: "This order was cancelled.",
      cancelTitle: "Cancel order",
      cancelLine:
        "Possible until production starts. The payment is refunded (a test refund here) and the customer is told.",
      cancel: "Cancel order",
      cancelNote: "Reason (optional)",
      cancelNotAllowed:
        "This order can't be cancelled: production has started or it is already closed.",
      cancelConfirmBody:
        "The payment is refunded (a test refund here) and the customer is told. This can't be undone.",
      cancelDone: "Order cancelled and the payment refunded.",
      refund: (reference: string) => `Refund ${reference}`,
      results: {
        moved: (label: string) => `Moved to ${label}.`,
        unchanged: "Already done. Nothing changed.",
        not_found: "That order wasn't found.",
        not_paid: "The order isn't paid, so it can't go ahead.",
        not_allowed: "That step isn't allowed from where the order is now.",
        invalid: "Check the note: it's too long.",
        empty: "That file is empty.",
        tooLarge: "That file is too big (10 MB at most).",
        fileType: "Send a PDF, PNG or JPG file.",
        shipping_off:
          "Delivery isn't switched on, so the order can't be dispatched.",
        rateLimited: "Too many proofs just now. Please wait a while.",
        noFile: "Choose a file first.",
        generic: "We couldn't do that. Please try again.",
      },
    },
  },

  catalogue: {
    section: "Build Your Brand",
    help: "Let customers order this product in their own packaging. The minimum is also the step: a minimum of 4 allows 4, 8, 12 and so on.",
    eligible: "Open for branded orders",
    minQty: "Minimum (and step)",
    unitPrice: "Branded price each (₹, incl. GST)",
    unitPriceHelp: "One price for every customer.",
    maxMrp: "Highest MRP per pack (₹)",
    maxMrpHelp:
      "The most a buyer may print as MRP. Leave empty for 10 times the branded price.",
    unitLabel: "Unit name",
    unitLabelHelp: "Plural, e.g. bottles, jars or packs.",
    labelSpec: "Label size (pack type)",
    labelSpecHelp:
      "Decides which label fields fit, how long they can be and where the logo goes.",
    labelSpecGeneral: "General pack (default)",
    tiersHelp:
      "Optional bulk prices for bigger branded orders, from a quantity upwards. Each tier needs a quantity above the minimum and above the tier before, and a lower price. Leave rows empty to skip them.",
    tierMin: (n: number) => `Bulk price ${n}: from units`,
    tierPrice: (n: number) => `Bulk price ${n}: price each (₹)`,
    listBadge: "Brand",
    importLink: "Import brand terms (CSV)",
    errors: {
      minQty: `Enter a whole number from 1 to ${count(10_000)}.`,
      unitPrice: "Enter a price above ₹0, up to ₹1,00,000.",
      maxMrp:
        "Enter a highest MRP not below the branded price, up to ₹1,00,000.",
      unitLabel: "Enter the unit name (up to 30 characters).",
      labelSpec: "Choose one of the listed label sizes.",
      needed:
        "Fill in the minimum, price and unit name to open this product for branded orders.",
      tierMin: `Enter a quantity above the minimum and the tier before, up to ${count(100_000)}.`,
      tierPrice: "Enter a price below the branded price and the tier before.",
      tierIncomplete: "Fill in both the quantity and the price, or neither.",
      tierNeedsTerms:
        "Set the minimum and branded price before adding bulk tiers.",
    },
  },

  import: {
    metaTitle: "Import brand terms",
    eyebrow: "Catalogue",
    title: "Import brand terms",
    description:
      "Upload a CSV with one row per product: product (slug or exact name), minimum, price and unit. Check the preview, then apply. Products not in the file are left as they are.",
    template:
      "Columns: product, minimum, price, unit. Price is in rupees per unit, GST included.",
    example:
      "product,minimum,price,unit\npunarnava-mandoor,50,180,bottles\nVasavaleha,4,260,jars",
    fileLabel: "CSV file",
    fileHelp: "Up to 200 KB and 500 rows.",
    preview: "Preview",
    apply: "Apply import",
    applied: (n: number) =>
      n === 1 ? "1 product updated." : `${count(n)} products updated.`,
    nothing:
      "There is nothing to apply. Fix the rows with errors and preview again.",
    previewTitle: "Preview",
    summary: (ok: number, bad: number) =>
      `${count(ok)} ${ok === 1 ? "row" : "rows"} ready, ${count(bad)} with errors.`,
    blocked: "Fix every row with an error and preview again before applying.",
    changed: "The catalogue changed since the preview. Preview again.",
    columns: {
      line: "Line",
      product: "Product",
      minimum: "Minimum",
      price: "Price each",
      unit: "Unit",
      result: "Result",
    },
    ok: "Ready",
    back: "Back to catalogue",
    errors: {
      file: "Choose a CSV file.",
      tooLarge: "The file is larger than 200 KB.",
      tooMany: "The file has more than 500 rows.",
      empty: "The file has no rows.",
      header:
        "The first row must be the headings: product, minimum, price, unit.",
      encoding: "The file must be plain text (CSV, UTF-8).",
      product: "No product with this slug or name.",
      ambiguous: "More than one product has this name. Use the slug.",
      duplicate: "This product is already in an earlier row.",
      minimum: `Minimum must be a whole number from 1 to ${count(10_000)}.`,
      price: "Price must be above ₹0 and up to ₹1,00,000.",
      unit: "Unit must be 1 to 30 characters.",
      columns: "This row needs exactly 4 values.",
    },
  },

  /** Brand-order wording on the shared payment screens (/checkout/pay, /checkout/failed). */
  checkout: {
    backToMyBrand: "Back to My Brand",
    failedLine: (number: string) =>
      `Brand order ${number} is waiting for payment. Your logo and details are saved, so you can try again.`,
  },

  /** Messages sent through the dev notifier (printed to the server log). */
  /** Emails and SMS about brand orders (src/server/notify/brand.ts). */
  messages: {
    paid: {
      subject: (number: string) =>
        `Payment received: brand order ${number} is confirmed`,
      preheader:
        "We're preparing your label proof. Nothing is printed until you approve it.",
      heading: "Payment received. Your brand order is confirmed!",
      line: (number: string) =>
        `Thank you! We've received the payment for brand order ${number}.`,
      next: "What happens next: our team prepares your label proof and shares it with you. Nothing is printed until you approve it.",
      sms: (number: string, total: string) =>
        `Saatvik Vaidya: payment of ${total} received for brand order ${number}. We'll share your label proof soon.`,
    },
    proofSent: {
      subject: (number: string, version: number) =>
        `Your label proof (version ${version}) for order ${number} is ready`,
      preheader: "Please check it and approve it, or ask for changes.",
      heading: "Your label proof is ready to check.",
      line: (number: string, version: number) =>
        `We've shared version ${version} of your label proof for brand order ${number}.`,
      noteTitle: "Note from our team",
      ask: "Please check it and approve it, or ask for changes. Nothing is printed until you approve.",
      button: "Open your proof",
      sms: (number: string) =>
        `Saatvik Vaidya: your label proof for brand order ${number} is ready. Please check and approve it in My Brand.`,
    },
    stage: {
      subject: (number: string, label: string) =>
        `Brand order ${number}: ${label}`,
      headings: {
        in_production: "Your order is in production.",
        quality_check: "Your order is in quality check.",
        dispatched: "Your order is on its way!",
        delivered: "Your order has been delivered.",
      },
      lines: {
        in_production:
          "Your proof is approved and your order is now in production.",
        quality_check: "Your order is made and is now in quality check.",
        dispatched: "Your order has been dispatched.",
        delivered: "Your order has been delivered. Thank you!",
      },
      button: "View your order",
      sms: (number: string, line: string) =>
        `Saatvik Vaidya: brand order ${number}. ${line}`,
    },
    decision: {
      subjectApproved: (number: string, brandName: string) =>
        `Proof approved: ${number} (${brandName})`,
      subjectChanges: (number: string, brandName: string) =>
        `Changes requested: ${number} (${brandName})`,
      headingApproved: "The customer approved the proof.",
      headingChanges: "The customer asked for changes.",
      approved: (
        number: string,
        customer: string,
        brandName: string,
        version: number,
      ) =>
        `${customer} approved version ${version} of the proof for brand order ${number} (${brandName}). Production can start.`,
      changes: (
        number: string,
        customer: string,
        brandName: string,
        version: number,
      ) =>
        `${customer} asked for changes to version ${version} of the proof for brand order ${number} (${brandName}).`,
      comment: "Their comment",
      buttonApproved: "Start production",
      buttonChanges: "Send a new proof",
    },
    admin: {
      subject: (number: string, brandName: string, total: string) =>
        `Brand order ${number} is paid: ${brandName} (${total})`,
      heading: (number: string) => `Brand order ${number} is paid`,
      line: (customer: string, brandName: string, total: string) =>
        `${customer} paid ${total} for their brand order (${brandName}). Please prepare the label proof.`,
      button: "Open the order",
    },
  },
};
