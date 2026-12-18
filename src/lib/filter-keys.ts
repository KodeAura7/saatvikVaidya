import { z } from "zod";

/**
 * Category keys from a URL: `?area=a&area=b` (or `?area=a,b`). Invalid keys are
 * dropped and repeats removed, so an old or mistyped link still shows products.
 */
export const keysParam = z
  .unknown()
  .optional()
  .transform((raw) => {
    const parts = (Array.isArray(raw) ? raw : [raw]).flatMap((value) => (typeof value === "string" ? value.split(",") : []));
    const keys = parts.map((part) => part.trim().toLowerCase()).filter((part) => /^[a-z0-9-]{1,64}$/.test(part));
    return [...new Set(keys)].slice(0, 24);
  });
