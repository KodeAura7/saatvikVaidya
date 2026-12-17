// Traffic (/admin/traffic): page views on the public site. Keep user-facing
// text here so Hindi can be added later.

import type { PageSection } from "@/lib/page-sections";

export const traffic = {
  nav: "Traffic",
  keywords: "analytics visitors page views visits modules popular pages",
  metaTitle: "Traffic",
  eyebrow: "Overview",
  title: "Traffic",
  description:
    "Which parts of the site people open, and who opens them. Admins and search-engine bots aren't counted, and no cookies are used.",
  filterLabel: "Choose a period",
  from: "From",
  to: "To",
  by: "Show by",
  groupings: { day: "Day", week: "Week", month: "Month" },
  apply: "Show",
  reset: "Reset",
  range: (from: string, to: string) => `From ${from} to ${to}, India time.`,

  figures: {
    views: "Page views",
    viewsHelp: "Every page opened.",
    visitors: "Visitors",
    visitorsHelp: "Different people each day, added up.",
    perVisitor: "Pages per visitor",
    signedIn: "By signed-in members",
    signedInHelp: (share: string) => `${share} of page views.`,
  },
  columns: { views: "Views", visitors: "Visitors", share: "Share" },

  trend: {
    title: "Over time",
    period: { day: "Day", week: "Week from", month: "Month" },
  },
  sections: {
    title: "Modules",
    note: "Each part of the site, most visited first.",
    module: "Module",
  },
  pages: {
    title: "Most viewed pages",
    note: "The 25 pages opened most. Numbers in addresses (order and quiz ids) are shown as :id.",
    page: "Page",
  },
  audiences: {
    title: "Who visits",
    note: "By account type. Visitors who aren't signed in are guests.",
    type: "Account type",
    guest: "Guests (not signed in)",
    unknown: "Account type removed",
  },
  devices: {
    title: "Devices",
    device: "Device",
    names: {
      mobile: "Phone",
      tablet: "Tablet",
      desktop: "Computer",
      unknown: "Unknown",
    } as Record<string, string>,
  },
  empty: "No page views in this period yet.",
  data: {
    title: "Export and import",
    exportTitle: "Export CSV",
    exportNote:
      "Downloads the day-by-day figures for the period above. Choose which types to include; the file can be loaded back with Import.",
    legend: "Records to export",
    all: "Select all",
    none: "Clear",
    exportButton: "Download CSV",
    types: {
      total: { title: "Daily totals", body: "All page views and visitors for each day." },
      section: { title: "Modules", body: "Views and visitors for each part of the site." },
      path: { title: "Pages", body: "Views and visitors for each page." },
      audience: { title: "Account types", body: "Views by account type and guests." },
      device: { title: "Devices", body: "Phone, tablet and computer." },
    } as Record<string, { title: string; body: string }>,
    importTitle: "Import CSV",
    importNote:
      "Loads daily figures from a file exported here. Figures for the same day, type and key are replaced. Days still counted from live page views (the last 90 days) are skipped.",
    importFile: "CSV file",
    importPick: "Types to import",
    confirm: "I understand this replaces existing daily figures.",
    importButton: "Import CSV",
    errors: {
      noFile: "Choose a CSV file.",
      confirm: "Tick the box to confirm.",
      noTypes: "Choose at least one type.",
      encoding: "That doesn't look like a CSV file.",
      tooLarge: "That file is too large (5 MB at most).",
      columns: (names: string) => `The first row must have these columns: ${names}.`,
      empty: "The file has no rows.",
      tooMany: (max: number) => `Too many rows (${max.toLocaleString("en-IN")} at most).`,
      failed: "The import failed. Nothing was changed.",
    },
    done: (n: number) => `${n.toLocaleString("en-IN")} ${n === 1 ? "row" : "rows"} imported.`,
    skipped: {
      kind: (n: number) => `${n} skipped: type not chosen.`,
      recent: (n: number) => `${n} skipped: recent days are counted from live page views.`,
      invalid: (n: number) => `${n} skipped: missing or wrong values.`,
    },
  },
  privacyNote:
    "How it's counted: the browser reports each page after it has loaded. A visitor is recognised for one day only, from a scrambled code that can't be traced back to a person; no account is linked to a view. Detailed rows are kept 90 days, then only daily totals.",

  sectionNames: {
    home: "Home page",
    shop: "Top Brands (shop)",
    cart: "Cart and checkout",
    brand: "Build Your Brand",
    courses: "Courses",
    doctorTalk: "Dr. Talk",
    quiz: "Quiz & Win",
    coins: "Saatvik Coins",
    ebooks: "Ebooks",
    orders: "Orders and tracking",
    account: "My account",
    feedback: "Real Feedback",
    partner: "Partner & Grow",
    why: "Why Saatvik",
    info: "Policies",
  } satisfies Record<PageSection, string>,
} as const;
