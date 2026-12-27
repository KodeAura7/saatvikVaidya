// Strings for the catalogue: /products, /products/[slug] and /search. Keep
// user-facing text here so Hindi can be added later.

import type { CatalogueSort } from "@/lib/catalogue";

const count = (n: number) => n.toLocaleString("en-IN");

export const catalogue = {
  /** UI v3 (client's v10 Top Brands page). */
  v3: {
    kicker: "Clinic sourcing",
    title: "Top Brands",
    intro: "Stock your clinic from trusted brands. Choose packs, review your cart and follow each delivery.",
    cart: "Cart",
    browse: "Browse the catalogue",
    allBrandsTitle: "All brands",
    categories: "Product Type",
    allForms: "All",
    photoPending: "Photo pending",
    comingSoon: "Coming soon",
    priceTba: "Price to be announced",
    comingSoonNote: "This product is coming soon. We will announce its price and open it for orders shortly.",
    searchPlaceholder: "Search a product or pack",
    apply: "Apply",
    sortLabel: "Sort",
    allPacks: "All packs",
    packsLabel: "Pack size",
    topic: "Filter by disease / care area",
    topicNote: "For catalogue discovery, not treatment advice.",
    allCareAreas: "All care areas",
    packSizes: (n: number) => `${n} pack sizes`,
    mrpFor: (pack: string) => `MRP · ${pack}`,
    select: "Select pack",
    showMore: "Show more products",
    selectLabel: (name: string) => `Select a pack of ${name}`,
  },

  listing: {
    metaTitle: "Products",
    metaDescription:
      "Classical Ayurveda formulations from Saatvik Vaidya's selected brands, with clear retail and professional prices.",
    brandTabsLabel: "Brands",
    allBrands: "All brands",
    stepsLabel: "How ordering works",
    steps: [
      { title: "Choose a brand", detail: "Explore original packs" },
      { title: "Build your cart", detail: "Choose pack and quantity" },
      { title: "Pay & track", detail: "Review your confirmed invoice" },
    ],
    eyebrow: "Top Brands",
    title: "Professional ordering, made simple.",
    titleEmphasis: "Clear, fair prices.",
    description:
      "Browse selected Ayurveda brands, see live availability and build one order from each product's minimum quantity onward.",
    note: {
      status: "Built for professionals",
      title: "Professional Net Rate",
      text: "Approved Ayurveda professionals see their net rate on every product, with the MRP alongside.",
    },
    sectionTitle: "Available products",
    sectionLine: "Order from the minimum quantity. Increase one unit at a time.",
    livePill: "Live stock preview",
    orderList: "Order List",
    orderListLabel: (n: number) =>
      n === 1 ? "Order List: 1 item. Open the cart" : `Order List: ${count(n)} items. Open the cart`,
    results: (n: number) =>
      n === 1 ? "1 product" : `${count(n)} products`,
    resultsFor: (n: number, q: string) =>
      `${n === 1 ? "1 product" : `${count(n)} products`} for “${q}”`,
    empty: {
      title: "No products match these filters",
      line: "Try removing a filter, or browse the whole catalogue.",
      action: "Show all products",
    },
  },

  filters: {
    label: "Filter and sort products",
    toggle: "Filters & sort",
    toggleCount: (n: number) => `Filters & sort (${n})`,
    form: "Form",
    area: "Shop by Disease",
    system: "Categories",
    allSystems: "All categories",
    systems: { AYURVEDA: "Ayurveda", UNANI: "Unani" } as Record<string, string>,
    brand: "Brand",
    any: "All",
    allBrands: "All brands",
    allProductForms: "All product forms",
    allAreas: "Shop by Disease",
    searchLabel: "Search products",
    searchPlaceholder: "Search products or brands",
    sort: "Sort by",
    apply: "Apply",
    clear: "Clear all",
    active: "Active filters",
    remove: (label: string) => `Remove filter: ${label}`,
    search: (q: string) => `“${q}”`,
    sorts: {
      featured: "Featured",
      "price-asc": "Price: low to high",
      "price-desc": "Price: high to low",
      name: "Name: A to Z",
      newest: "Newest",
    } satisfies Record<CatalogueSort, string>,
    formsLabel: "Browse by form",
    allForms: "All forms",
  },

  card: {
    sample: "Sample",
    outOfStock: "Out of stock",
    minOrder: (n: number) => `Min. order ${count(n)}`,
    mrp: "MRP",
    yourPrice: "Your price",
    percentOff: (n: number) => `${n}% off`,
    guestBanner: {
      text: "Register now to get up to 50% discount",
      action: "Register now",
    },
    inStock: "In stock",
    netRate: "Professional Net Rate",
    ourPrice: "Our price",
    /**
     * A product in more than one pack: the card's own size (its price is the
     * one shown) and the others, e.g. "1 kg · also in 500 gm".
     */
    alsoIn: (pack: string, others: string[]) => `${pack} · also in ${others.join(", ")}`,
  },

  /** The size picker on a product page (one medicine in several packs). */
  sizes: {
    label: "Size",
    choose: "Choose a size",
  },

  pagination: {
    label: (page: number, total: number) => `Page ${page} of ${total}`,
    previous: "Previous",
    next: "Next",
  },

  /** The homepage catalogue card's button. */
  viewAllProducts: "View all products",

  sampleNote:
    "These are sample products while the full catalogue is prepared. Names, prices and stock are examples only.",

  product: {
    backToProducts: "Back to products",
    deliveryNote: "Review your delivery details and confirmed invoice before paying.",
    breadcrumb: "Breadcrumb",
    products: "Products",
    sampleBadge: "Sample product",
    sampleNote:
      "This is a sample product to show how the catalogue works. Its prices and stock are examples.",
    gallery: {
      label: "Product images",
      show: (n: number, total: number) => `Show image ${n} of ${total}`,
      noImage: "Image coming soon",
    },
    by: "by",
    packSize: "Pack size",
    price: {
      label: "Price",
      mrp: "MRP",
      mrpInclusive: "MRP, inclusive of all taxes",
      professional: "Your professional price",
      bulkLabel: "Your price from 1 unit",
      inclusive: (rate: number) => `Inclusive of ${rate}% GST`,
      save: (amount: string) => `You save ${amount} on MRP`,
      bulkTitle: "Bulk prices for you",
      bulkQuantity: (n: number) => `${count(n)}+ units`,
      bulkPerUnit: "per unit",
      bulkCaption: "Bulk prices per unit by quantity",
      quantityColumn: "Quantity",
      priceColumn: "Price per unit",
    },
    hint: {
      guest: "Ayurveda professional? Sign in and get verified to see professional prices.",
      guestAction: "Sign in",
      customer:
        "Professional prices are for verified Ayurveda doctors, clinics, pharmacies and stockists.",
      unverified:
        "Your professional price shows here once your documents are approved.",
      unverifiedAction: "Check verification",
    },
    stock: {
      inStock: "In stock",
      low: (n: number) => `Only ${count(n)} left`,
      out: "Out of stock",
    },
    moq: (n: number) => `Minimum order: ${count(n)} units`,
    sections: {
      description: "About this product",
      ingredients: "Key ingredients",
      dosage: "Dosage",
      details: "Product details",
    },
    details: {
      brand: "Brand",
      form: "Form",
      practiceAreas: "Practice areas",
      packSize: "Pack size",
      gst: "GST",
      gstValue: (rate: number) => `${rate}%`,
      hsn: "HSN code",
      moq: "Minimum order",
    },
    dosageNote: "Take Ayurveda medicines under the guidance of a qualified physician.",
  },

  search: {
    metaTitle: "Search",
    metaTitleFor: (q: string) => `Search: ${q}`,
    eyebrow: "Search",
    title: "Search Saatvik Vaidya",
    description:
      "Find diseases, medicines, courses, posts, videos, books and people across Saatvik Vaidya.",
    label: "Search the site",
    placeholder: "Search diseases, medicines, courses, posts & more",
    submit: "Search",
    popular: "Popular searches",
    browseAll: "Browse all products",
    refine: "Filter these results",
    empty: {
      title: (q: string) => `Nothing found for “${q}”`,
      line: "Check the spelling, try a shorter word, or browse the catalogue.",
    },
    prompt: "Type a disease, medicine, course, book, post or a doctor's name.",
    // Result tabs, like a social app's "Posts / People / Pages".
    tabsLabel: "Search results by category",
    tabs: {
      all: "All",
      posts: "Posts",
      courses: "Courses",
      products: "Products",
      videos: "Videos",
      books: "Books",
      people: "People",
    },
    /** The titled groups inside the tabs (the All tab shows them one after another). */
    sections: {
      posts: "Dr. Talk posts",
      courses: "Courses",
      live: "Saatvik Live",
      quizzes: "Quizzes",
      topBrands: "Top Brands",
      buildYourBrand: "Build Your Brand",
      videos: "Videos",
      ebooks: "eBooks",
      resources: "Resources",
      people: "People",
    },
    tabCount: (name: string, count: number) => `${name} (${count})`,
    resultsTitle: (q: string) => `Results for “${q}”`,
    seeAll: (name: string) => `See all ${name}`,
    countFor: (count: number, one: string, many: string, q: string) =>
      `${count} ${count === 1 ? one : many} for “${q}”`,
    nouns: {
      posts: ["discussion", "discussions"],
      courses: ["course", "courses"],
      videos: ["video", "videos"],
      books: ["book", "books"],
      people: ["person", "people"],
    },
    moreNote: (shown: number) => `Showing the first ${shown}. Add a word to narrow the results.`,
    by: (name: string) => `By ${name}`,
    free: "Free",
    replies: (count: number) => `${count} ${count === 1 ? "reply" : "replies"}`,
    verified: "Verified",
    followers: (count: number) => `${count} ${count === 1 ? "follower" : "followers"}`,
    postsCount: (count: number) => `${count} ${count === 1 ? "post" : "posts"}`,
    postsSignIn: {
      title: "Sign in to search Dr. Talk posts",
      text: "Discussions are open to signed-in members. Sign in or register for free to search them.",
      action: "Sign in",
    },
    emptyTab: {
      title: (name: string, q: string) => `No ${name} for “${q}”`,
      line: "Try another word, or look in the other tabs.",
    },
    videoKinds: { post: "Dr. Talk video", course: "Course video", resource: "Video link" },
    resourceKinds: { pdf: "PDF", video: "Video", article: "Article", link: "Link" } as Record<string, string>,
    live: "Live session",
    quiz: "Quiz",
    brandProduct: (pack: string) => `Build your brand · ${pack}`,
    official: "Official account",
    browseCourses: "Browse all courses",
    browseBooks: "Browse all eBooks",
    browsePosts: "Open Dr. Talk",
    browsePeople: "Open Dr. Talk",
    browseVideos: "Open Dr. Talk",
  },
} as const;
