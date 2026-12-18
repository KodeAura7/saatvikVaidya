// Shared by the bulk variants page and its server code (no "server-only").
import type { BrandThemeKey } from "@/lib/brand-theme";

/** The most products one Save writes, one at a time. */
export const MAX_BULK_SAVE = 50;
/** The most Build Your Brand products the bulk page loads at once. */
export const MAX_VARIANT_PRODUCTS = 600;

export type VariantPhoto = { id: number; alt: string; variant: string | null };
export type VariantProduct = {
  id: number;
  name: string;
  packSize: string;
  /** "AYURVEDA" or "UNANI". */
  system: string;
  formKey: string;
  formName: string;
  areaKeys: string[];
  variants: { key: string; name: string; style: BrandThemeKey }[];
  images: VariantPhoto[];
};
export type VariantOption = { key: string; name: string };
