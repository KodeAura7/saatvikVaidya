// Strings for /patient-orders (UI only for now; the functionality comes later).

import type { LineIconId } from "@/components/site/line-icon";

export const patientOrders = {
  metaTitle: "Patient Orders",
  metaDescription: "Prepare a prescription, choose packs and send a patient order from your clinic.",
  kicker: "Clinic store / Patient fulfilment",
  title: "Patient Orders",
  intro:
    "Choose packs, write medicine directions and plan meals. Preview the patient's copy before exploring a sample order.",
  tabsLabel: "Patient order steps",
  tabs: [
    { key: "all", label: "All products", icon: "box" },
    { key: "rx", label: "Prescription & charts", icon: "doc" },
    { key: "copy", label: "Patient copy", icon: "leaf" },
    { key: "quote", label: "Sample quote", icon: "rupee" },
    { key: "preview", label: "Quote preview", icon: "doc" },
    { key: "status", label: "Order status", icon: "truck" },
    { key: "friday", label: "Friday statement", icon: "rupee" },
  ] satisfies { key: string; label: string; icon: LineIconId }[],
  tags: ["Practice workspace · fictional records only", "Sample prices · no real payments"],
  catalogue: {
    over: "01 / Select packs",
    title: "Find a product for the prescription",
    body: "Browse the branded range and add exact pack sizes to a practice prescription. Stock and retail prices are not confirmed here.",
    search: "Search catalogue",
    searchPlaceholder: "Product, pack size or brand",
    brand: "Brand",
    allBrands: "All brands",
    area: "Disease / care area",
    allAreas: "All diseases / care areas",
    edit: (n: number) => `Edit prescription (${n})`,
    tagNote: "Care-area tags help you browse the catalogue; they are not prescribing advice.",
    matches: (n: number) => `${n} matching pack${n === 1 ? "" : "s"}`,
    add: "Add to Rx",
    photoPending: "Photo pending",
    empty: "No packs match. Try a different word or clear a filter.",
    more: "Show more packs",
  },
} as const;
