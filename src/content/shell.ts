// Strings for the site shell: header, nav rail, footer, mobile dock and the
// modals they open. Keep user-facing text here so Hindi can be added later.

/** Homepage sections the nav rail and footer link to, by section id. */
export const homeSections = {
  launch: "Build Your Brand",
  brands: "Top Brands",
  courses: "Courses",
  coins: "Saatvik Coins",
  quiz: "Quiz & Win",
  feedback: "Verified Feedback",
  partner: "Partner & Grow",
  why: "Why Saatvik",
} as const;

export type HomeSectionId = keyof typeof homeSections;

export type NavItem = {
  id: HomeSectionId;
  label: string;
  /** Shows a "Soon" tag (Partner & Grow is undecided, see docs/PLAN.md). */
  soon?: boolean;
};

/** Nav rail order, as in the mockup. A8 filters it by enabled sections. */
export const navItems: readonly NavItem[] = (
  Object.keys(homeSections) as HomeSectionId[]
).map((id) => ({ id, label: homeSections[id], soon: id === "partner" }));

/** Screen-reader text for a nav link's new-notification badge. */
export const navBadgeLabel = (count: number) => `${count} new`;

export type SiteNavTone = "plain" | "brand";

export type SiteNavLink = {
  href: string;
  label: string;
  /** `brand` is the solid forest-green Dr. Talk link (v10 `sx-green`). */
  tone?: SiteNavTone;
};

/** A Practice desk link; `soon` items are not built yet and are not links. */
export type DeskLink = { href: string; label: string; soon?: boolean };

/**
 * The main nav, in the client's v10 order (UI v3). The logo goes home. Quiz,
 * Coins and orders live in the Practice desk row below.
 */
export const siteNav: readonly SiteNavLink[] = [
  { href: "/doctor-talk", label: "Dr. Talk", tone: "brand" },
  { href: "/courses", label: "Courses" },
  { href: "/launch", label: "Build Your Brand" },
  { href: "/products", label: "Top Brands" },
  { href: "/partner", label: "Partner & Grow" },
  { href: "/feedback", label: "Real Feedback" },
];

/**
 * The Practice desk row under the main nav (desktop) and the phone dock
 * (under 760 px), as in the client's v10 mockup. Patient Orders and Dr. Tool
 * are not built yet and show a "Soon" tag.
 */
export const deskNav: readonly DeskLink[] = [
  { href: "/coins", label: "Coins" },
  { href: "#patient-orders", label: "Patient Orders", soon: true },
  { href: "#dr-tool", label: "Dr. Tool", soon: true },
  { href: "/quiz", label: "Quiz & Win" },
  { href: "/orders", label: "My Orders" },
];

/** Footer link columns (U.4). `modal:` entries open a site modal. */
export const footerColumns = [
  {
    title: "Explore",
    links: [
      { href: "/doctor-talk", label: "Dr. Talk" },
      { href: "/quiz", label: "Quiz & Win" },
      { href: "/courses", label: "Courses" },
      { href: "/feedback", label: "Saatvik Reels" },
    ],
  },
  {
    title: "Products",
    links: [
      { href: "/launch", label: "Build Your Brand" },
      { href: "/products", label: "Top Brands" },
      { href: "modal:track-order", label: "Track Order" },
      { href: "/coins", label: "Saatvik Coins" },
      { href: "/ebooks", label: "Ebooks" },
    ],
  },
] as const;

export const policyLinks = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/shipping", label: "Shipping" },
  { href: "/rewards-policy", label: "Rewards Policy" },
] as const;

export type PolicyHref = (typeof policyLinks)[number]["href"];

export const shell = {
  skipLink: "Skip to content",
  brand: {
    homeLabel: "Saatvik Vaidya home",
    first: "Saatvik",
    second: "Vaidya",
    mark: "SV",
    tagline: "हमारा आयुर्वेद, हमारा गर्व",
    /** Shown as text under the header logo (31 Oct 2026). */
    slogan: "Empowering Doctors!",
  },
  search: {
    label: "Search the website",
    placeholder: "Find a product, course or tool",
    shortcutHint: "⌘ K",
    openSearch: "Search",
    popularTitle: "Popular searches",
    /** The finder dialog (v10 `.sx-finder`). */
    dialogTitle: "Search Saatvik",
    close: "Close",
    fieldLabel: "What do you need?",
    dialogPlaceholder: "Try kidney, quiz, patient orders…",
    searchSite: (term: string) => `Search the site for “${term}”`,
    noSection: "No section matches. Press Enter to search the whole site.",
  },
  header: {
    trackOrder: "Track Order",
    /** Short visible labels beside the header icons, from 1100 px (UI v3). */
    updatesShort: "Updates",
    cartShort: "Cart",
    bag: (count: number) => `Bag, ${count} ${count === 1 ? "item" : "items"}`,
    profileTitle: "My Profile",
    profileSubtitle: "Sign in / Register",
    callUs: "Call us",
    logoAlt: "Saatvik Vaidya — हमारा आयुर्वेद, हमारा गर्व",
  },
  /** The orange bar above the header, built from the coin rules (U.4). */
  announcement: {
    earn: (orderRupees: string, coins: string) =>
      `₹${orderRupees} order = ${coins} Saatvik Coins`,
    rate: (coinsPerRupee: string) => `${coinsPerRupee} Coins = ₹1`,
    validity: (days: number) => (days > 0 ? `Valid for ${days} days` : "Never expire"),
    cta: "View Coins",
  },
  nav: {
    label: "Sections",
    soon: "Soon",
    deskLabel: "Practice desk",
    deskTitle: "Practice desk",
    hindi: "हिंदी",
    english: "English",
    hindiLabel: "हिंदी में देखें",
    englishLabel: "View in English",
  },
  footer: {
    platformTitle: "Platform",
    platformLinks: ["launch", "brands", "courses", "coins"],
    ebooks: "Ebooks",
    supportTitle: "Support",
    trackOrder: "Track Order",
    reportProblem: "Report a problem",
    supportLinks: ["feedback", "partner", "why"],
    assistanceTitle: "Need assistance?",
    call: (phone: string) => `Call ${phone}`,
    copyright: (year: number) => `© ${year} Saatvik Vaidya`,
    rights: "All rights reserved.",
    builtFor: "Built for Ayurveda professionals",
    hindiLine: "हमारा आयुर्वेद, हमारा गर्व",
    policiesLabel: "Policies",
    mainLabel: "Footer",
    about: "About Saatvik",
    partner: "Partner & Grow",
    why: "Why Saatvik",
  },
  sticky: {
    label: "Quick contact",
    feedback: "Feedback",
    whatsapp: "WhatsApp",
    whatsappHint: "Chat with us on WhatsApp",
  },
  dock: {
    label: "Quick navigation",
    coins: "Coins",
    updates: "Updates",
    quiz: "Quiz & Win",
    orders: "Order",
    you: "You",
  },
  trackOrder: {
    eyebrow: "Track order",
    title: "Know exactly what happens next.",
    description:
      "Enter your order number and the mobile number or email used for the order.",
    myOrdersLead: "Signed in? See every order in",
    myOrders: "My orders",
    helpLead: "Need an update now?",
    call: (phone: string) => `Call ${phone}`,
    close: "Close",
  },
} as const;
