import "server-only";
import {
  isSixDigitPin,
  parsePostalResponse,
  type PinLookupResult,
} from "@/lib/pin-address";

// Looks up a PIN code at the free India Post service
// (https://api.postalpincode.in/pincode/{pin}). Only the six digits are sent:
// no name, phone, address or account detail. Any failure (timeout, error
// status, odd answer, no network) becomes "unavailable", which the form turns
// into manual entry; it never blocks saving an address.

const defaultBaseUrl = "https://api.postalpincode.in/pincode";

/** Tests point this at a closed port so they never reach the real service. */
const baseUrl = () => process.env.PIN_LOOKUP_BASE_URL?.trim() || defaultBaseUrl;

/** How long we wait for the provider before giving up. */
export const PIN_LOOKUP_TIMEOUT_MS = 4000;

const CACHE_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 2000;

type Cached = { at: number; result: PinLookupResult };
const cache = new Map<string, Cached>();

/** Empties the cache (tests). */
export function clearPinLookupCache(): void {
  cache.clear();
}

export async function lookupPin(
  pin: string,
  options: { fetchImpl?: typeof fetch; now?: number } = {},
): Promise<PinLookupResult> {
  if (!isSixDigitPin(pin)) return { status: "not_found" };
  const now = options.now ?? Date.now();
  const hit = cache.get(pin);
  if (hit && now - hit.at < CACHE_MS) return hit.result;

  let result: PinLookupResult;
  try {
    const response = await (options.fetchImpl ?? fetch)(`${baseUrl()}/${pin}`, {
      signal: AbortSignal.timeout(PIN_LOOKUP_TIMEOUT_MS),
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return { status: "unavailable" };
    const places = parsePostalResponse(await response.json());
    result = places.length > 0 ? { status: "found", places } : { status: "not_found" };
  } catch {
    return { status: "unavailable" };
  }

  // Answers (found or really not found) are kept; failures are not, so the
  // next try asks the provider again.
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(pin, { at: now, result });
  return result;
}
