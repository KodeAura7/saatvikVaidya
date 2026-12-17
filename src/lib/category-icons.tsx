import type { ReactNode } from "react";

/**
 * The icons an admin can give a category. Each has a colour tone (the
 * `data-side-tone` of v10-sidebar.css). A category may instead carry its own
 * uploaded image, stored as a data URL.
 */
export type CategoryIconDef = { key: string; label: string; tone: string; mark: ReactNode };

export const categoryIcons: CategoryIconDef[] = [
  { key: "tablet", label: "Tablet", tone: "tabs", mark: (<><path d="M19.5 4.5a5.2 5.2 0 0 1 0 7.4l-7.6 7.6a5.25 5.25 0 1 1-7.4-7.4l7.6-7.6a5.2 5.2 0 0 1 7.4 0Z" /><path d="m8.3 8.3 7.4 7.4" /></>) },
  { key: "capsule", label: "Capsule", tone: "sets", mark: (<><rect x="2.5" y="8" width="19" height="8" rx="4" /><path d="M12 8v8" /></>) },
  { key: "liquids", label: "Bottle", tone: "liquids", mark: (<><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M9 6v3l-3 4v6a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6l-3-4V6" /><path d="M7 15h10" /></>) },
  { key: "syrup", label: "Syrup", tone: "paste", mark: (<><path d="M9 2h6M10 2v4M14 2v4" /><rect x="6" y="6" width="12" height="16" rx="2.5" /><path d="M6 12h12M10 16h4" /></>) },
  { key: "dropper", label: "Dropper", tone: "care", mark: (<><path d="M17 3l4 4-3 3-4-4zM14 6l-9 9-1 5 5-1 9-9" /><path d="m6.5 13.5 4 4" /></>) },
  { key: "powder", label: "Powder bowl", tone: "powder", mark: (<><path d="M3 13h18c-.7 4.7-3.5 7-9 7s-8.3-2.3-9-7Z" /><path d="m5 13 5-6 3 3 2-2 4 5" /></>) },
  { key: "mortar", label: "Mortar", tone: "oil", mark: (<><path d="M4 11h16c0 5-3 8-8 8s-8-3-8-8Z" /><path d="M8 19v2h8v-2M14 3l-4 8" /></>) },
  { key: "oil", label: "Oil drop", tone: "oil", mark: (<><path d="M12 2S5.5 10 5.5 15a6.5 6.5 0 1 0 13 0C18.5 10 12 2 12 2Z" /><path d="M9 15c0 2 1 3 3 3" /></>) },
  { key: "paste", label: "Jar", tone: "paste", mark: (<><rect x="5" y="6" width="14" height="4" rx="1.5" /><rect x="6" y="10" width="12" height="11" rx="2" /><path d="M9 15h6" /></>) },
  { key: "care", label: "Pump bottle", tone: "care", mark: (<><rect x="7" y="8" width="10" height="13" rx="2" /><path d="M10 8V5h4v3m-2-3V3h6" /><path d="M10 14h4" /></>) },
  { key: "tea", label: "Tea cup", tone: "tea", mark: (<><path d="M3 9h15v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6Z" /><path d="M18 10h1a3 3 0 0 1 0 6h-2M7 6c2-2 0-2 2-4m3 4c2-2 0-2 2-4" /></>) },
  { key: "leaf", label: "Leaf", tone: "tea", mark: (<><path d="M5 19C5 9 11 4 20 4c0 9-5 15-15 15Z" /><path d="M5 19 13 11" /></>) },
  { key: "herb", label: "Herb sprig", tone: "tabs", mark: (<><path d="M12 22V9" /><path d="M12 13c-4 0-6-2-6-6 4 0 6 2 6 6ZM12 10c0-4 2-6 6-6 0 4-2 6-6 6Z" /></>) },
  { key: "flower", label: "Flower", tone: "paste", mark: (<><circle cx="12" cy="12" r="2.5" /><path d="M12 9.5C10 6 10.5 3 12 3s2 3 0 6.5ZM14.5 12c3.5-2 6.5-1.5 6.5 0s-3 2-6.5 0ZM12 14.5c2 3.5 1.5 6.5 0 6.5s-2-3 0-6.5ZM9.5 12C6 14 3 13.5 3 12s3-2 6.5 0Z" /></>) },
  { key: "heart", label: "Heart", tone: "paste", mark: (<path d="M12 20S3 14.5 3 8.5A4.5 4.5 0 0 1 12 6.8 4.5 4.5 0 0 1 21 8.5C21 14.5 12 20 12 20Z" />) },
  { key: "sparkle", label: "Sparkle", tone: "powder", mark: (<><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 16v4M17 18h4" /></>) },
  { key: "sun", label: "Sun", tone: "powder", mark: (<><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></>) },
  { key: "moon", label: "Moon", tone: "sets", mark: (<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />) },
  { key: "shield", label: "Shield", tone: "tabs", mark: (<><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="m9 12 2 2 4-4" /></>) },
  { key: "face", label: "Face & skin", tone: "care", mark: (<><circle cx="12" cy="12" r="9" /><path d="M9 10v1M15 10v1M8.5 15c2 2 5 2 7 0" /></>) },
  { key: "drop", label: "Water drop", tone: "care", mark: (<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" />) },
  { key: "joint", label: "Bone & joint", tone: "liquids", mark: (<path d="M7 4a2.5 2.5 0 0 0-3 3.5A2.5 2.5 0 0 0 6.5 10l7.5 7.5a2.5 2.5 0 1 0 3.5 3.5 2.5 2.5 0 0 0 3.5-3 2.5 2.5 0 0 0-3.5-2.5L10 10a2.5 2.5 0 0 0-3-6Z" />) },
  { key: "pulse", label: "Heartbeat", tone: "paste", mark: (<path d="M3 12h4l2-6 4 12 2-6h6" />) },
  { key: "stethoscope", label: "Stethoscope", tone: "tabs", mark: (<><path d="M6 3v6a4 4 0 0 0 8 0V3M10 13v2a4 4 0 0 0 8 0v-2" /><circle cx="18" cy="11" r="2" /></>) },
  { key: "scale", label: "Weight & wellness", tone: "tea", mark: (<><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 9a5 5 0 0 1 8 0M12 9l2-2" /></>) },
  { key: "sets", label: "Kit / combo", tone: "sets", mark: (<><rect x="3" y="5" width="12" height="14" rx="2" /><path d="M15 9h5l1 2v8h-6M6 9h6m-6 3h4" /></>) },
  { key: "other", label: "Box", tone: "powder", mark: (<><path d="m3 8 9-5 9 5v9l-9 5-9-5Z" /><path d="m3 8 9 5 9-5m-9 5v9" /></>) },
  { key: "gift", label: "Gift", tone: "paste", mark: (<><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v9h14v-9M12 8v13M12 8c-3 0-5-1-5-3s3-2 5 3c2-5 5-5 5-3s-2 3-5 3Z" /></>) },
  { key: "star", label: "Star", tone: "powder", mark: (<path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.3l1.1-6.2L3 9.7l6.2-.9z" />) },
];

const byKey = new Map(categoryIcons.map((icon) => [icon.key, icon]));

/** Icon for categories that have none saved: by the category's key, else the tablet. */
const keyFallback: Record<string, string> = {
  "vati-gutika": "tablet", guggulu: "tablet", "herbal-tablets": "tablet", tablet: "tablet",
  capsule: "capsule", capsules: "capsule",
  "asava-arishta": "liquids", kwath: "liquids", syrup: "liquids", juice: "liquids", liquid: "liquids",
  churna: "powder", bhasma: "powder", powder: "powder",
  "taila-ghrita": "oil", oils: "oil", avaleha: "paste", wellness: "tea",
  "personal-care": "care", kits: "sets", set: "sets", kupipakwa: "other",
};

export const MAX_ICON_BYTES = 60_000;
const dataUrl = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/]+=*$/;

export function isIconValue(value: string): boolean {
  return byKey.has(value) || (value.length <= Math.ceil((MAX_ICON_BYTES * 4) / 3) + 40 && dataUrl.test(value));
}

/** The icon a rail row shows: the tone, and either a built-in mark or an uploaded image. */
export function resolveIcon(icon: string | null | undefined, key: string): { tone: string; mark?: ReactNode; image?: string } {
  if (icon && dataUrl.test(icon)) return { tone: "upload", image: icon };
  const def = byKey.get(icon ?? "") ?? byKey.get(keyFallback[key] ?? "") ?? byKey.get("tablet")!;
  return { tone: def.tone, mark: def.mark };
}
