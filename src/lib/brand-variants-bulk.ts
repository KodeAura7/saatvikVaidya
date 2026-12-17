// Shared by the bulk variants page and its server code (no "server-only").
import type { BrandThemeKey } from "@/lib/brand-theme";

export const VARIANT_PAGE_SIZE = 25;
/** The most products one Save writes, one at a time. */
export const MAX_BULK_SAVE = 50;

export type VariantPhoto = { id: number; alt: string; variant: string | null };
export type VariantProduct = {
  id: number;
  name: string;
  packSize: string;
  variants: { key: string; name: string; style: BrandThemeKey }[];
  images: VariantPhoto[];
};
