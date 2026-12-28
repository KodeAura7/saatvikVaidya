import { indianState, indianStates } from "@/lib/india";

// PIN code lookup rules (docs/SPEC_REGISTRATION_DR_TALK.md, "PIN code lookup
// and manual address entry"). Pure functions, so the rules that keep a
// user's corrections safe are tested without a browser:
// - a lookup starts only for six digits;
// - a suggestion fills untouched fields only;
// - a late answer for an earlier PIN is ignored;
// - changing the PIN after edits asks before replacing anything.

/** The format check for the lookup (a stricter check runs when saving). */
export const pinLookupPattern = /^\d{6}$/;

export const isSixDigitPin = (pin: string) => pinLookupPattern.test(pin);

/** The fields a lookup can suggest. "state" holds a state code. */
export const locationFields = ["locality", "city", "district", "state"] as const;
export type LocationField = (typeof locationFields)[number];

export type LocationValues = Record<LocationField, string>;

/** Fields the user typed or chose themselves (or that were saved earlier). */
export type TouchedFields = Partial<Record<LocationField, boolean>>;

/** One locality (post office area) the provider listed for a PIN. */
export type PinPlace = {
  locality: string;
  city: string;
  district: string;
  /** State code from src/lib/india.ts, or "" if the provider's name is unknown. */
  state: string;
};

export type PinLookupResult =
  | { status: "found"; places: PinPlace[] }
  | { status: "not_found" }
  | { status: "unavailable" };

// ─── Provider answer ───────────────────────────────────────────────────────

const stateAliases: Record<string, string> = {
  orissa: "OD",
  uttaranchal: "UK",
  pondicherry: "PY",
  "jammu and kashmir": "JK",
  "andaman and nicobar islands": "AN",
  "andaman and nicobar": "AN",
  "dadra and nagar haveli": "DH",
  "daman and diu": "DH",
  "dadra and nagar haveli and daman and diu": "DH",
  "the dadra and nagar haveli and daman and diu": "DH",
  "delhi": "DL",
  "nct of delhi": "DL",
};

const normaliseStateName = (name: string) =>
  name.toLowerCase().replace(/&/g, " and ").replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();

/** The state code for the provider's state name, or "". */
export function stateCodeFromName(name: string): string {
  const key = normaliseStateName(name);
  if (!key) return "";
  const alias = stateAliases[key];
  if (alias) return alias;
  return indianStates.find((state) => normaliseStateName(state.name) === key)?.code ?? "";
}

const clean = (value: unknown, max: number): string => {
  if (typeof value !== "string") return "";
  const trimmed = value.trim().replace(/\s+/g, " ");
  return trimmed.toUpperCase() === "NA" ? "" : trimmed.slice(0, max);
};

/**
 * The places in the India Post answer for a PIN:
 * `[{ Status: "Success", PostOffice: [{ Name, District, State, Block }] }]`.
 * Anything else (including "No records found") is an empty list. Only these
 * text fields are read, each cut to a safe length.
 */
export function parsePostalResponse(body: unknown): PinPlace[] {
  if (!Array.isArray(body)) return [];
  const first: unknown = body[0];
  if (typeof first !== "object" || first === null) return [];
  const offices = (first as { PostOffice?: unknown }).PostOffice;
  if (!Array.isArray(offices)) return [];
  const places: PinPlace[] = [];
  const seen = new Set<string>();
  for (const office of offices.slice(0, 50) as unknown[]) {
    if (typeof office !== "object" || office === null) continue;
    const record = office as Record<string, unknown>;
    const locality = clean(record.Name, 120);
    const district = clean(record.District, 100);
    const city = clean(record.Block, 100) || clean(record.Division, 100) || district;
    if (!locality || !district) continue;
    const key = locality.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    places.push({ locality, city, district, state: stateCodeFromName(clean(record.State, 80)) });
  }
  return places;
}

// ─── Applying a suggestion ─────────────────────────────────────────────────

export type Suggestion = {
  /** Values to offer; locality is left out when there are several. */
  values: Partial<LocationValues>;
  /** Localities for the dropdown (more than one means the user chooses). */
  localities: string[];
};

/** What one lookup suggests: everything for one match, the shared parts for several. */
export function suggestionFor(places: readonly PinPlace[]): Suggestion {
  const [first] = places;
  if (!first) return { values: {}, localities: [] };
  const values: Partial<LocationValues> = {
    city: first.city,
    district: first.district,
    ...(first.state ? { state: first.state } : {}),
  };
  if (places.length === 1) values.locality = first.locality;
  return { values, localities: places.map((place) => place.locality) };
}

/** `current` with the suggestion filled into untouched fields only. */
export function applySuggestion(
  current: LocationValues,
  touched: TouchedFields,
  suggestion: Suggestion,
): LocationValues {
  const next = { ...current };
  for (const field of locationFields) {
    const suggested = suggestion.values[field];
    if (suggested !== undefined && !touched[field]) next[field] = suggested;
  }
  return next;
}

/** `current` with the suggestion filled into every field ("Use Suggested Details"). */
export function replaceWithSuggestion(current: LocationValues, suggestion: Suggestion): LocationValues {
  const next = { ...current };
  for (const field of locationFields) {
    const suggested = suggestion.values[field];
    if (suggested !== undefined) next[field] = suggested;
  }
  return next;
}

/** True if the user has details of their own that a new suggestion would replace. */
export function hasEditedDetails(
  current: LocationValues,
  touched: TouchedFields,
  suggestion: Suggestion,
): boolean {
  return locationFields.some((field) => {
    const suggested = suggestion.values[field];
    return touched[field] && current[field] !== "" && suggested !== undefined && suggested !== current[field];
  });
}

/** What to do when a lookup answer arrives. */
export type LookupOutcome =
  | { action: "apply" }
  | { action: "ask" }
  | { action: "none" };

/**
 * Applies at once when nothing the user edited would change; asks when the
 * suggestion differs from details they edited or saved.
 */
export function outcomeFor(
  current: LocationValues,
  touched: TouchedFields,
  suggestion: Suggestion,
): LookupOutcome {
  if (Object.keys(suggestion.values).length === 0) return { action: "none" };
  return hasEditedDetails(current, touched, suggestion) ? { action: "ask" } : { action: "apply" };
}

// ─── Late answers ──────────────────────────────────────────────────────────

export type LookupGuard = {
  /** Starts a lookup for `pin`, cancelling the one before it. */
  begin(pin: string): { id: number; signal: AbortSignal };
  /** True while `id` is still the newest lookup for `pin`. */
  isCurrent(id: number, pin: string): boolean;
  /** Cancels the lookup in flight; its answer will be ignored. */
  cancel(): void;
};

/**
 * Tracks the newest lookup. An answer is used only if `isCurrent` says so,
 * so a slow answer for an earlier PIN never fills fields (or ends a newer
 * lookup's spinner).
 */
export function createLookupGuard(): LookupGuard {
  let latestId = 0;
  let latestPin = "";
  let controller: AbortController | null = null;
  return {
    begin(pin) {
      controller?.abort();
      controller = new AbortController();
      latestId += 1;
      latestPin = pin;
      return { id: latestId, signal: controller.signal };
    },
    isCurrent(id, pin) {
      return id === latestId && pin === latestPin && controller?.signal.aborted === false;
    },
    cancel() {
      controller?.abort();
      latestId += 1;
      latestPin = "";
    },
  };
}

// ─── Printed address ───────────────────────────────────────────────────────

/**
 * One line for a label or invoice: the complete address followed by the
 * locality, city, district and state, leaving out any part the user already
 * wrote in the complete address (older addresses are free text) and a
 * district that repeats the city. Cut to `max` characters.
 */
export function composeAddress(
  parts: {
    address?: string | null;
    locality?: string | null;
    city?: string | null;
    district?: string | null;
    /** State code. */
    state?: string | null;
  },
  max = 300,
): string {
  const address = (parts.address ?? "").trim();
  const haystack = address.toLowerCase();
  const extras: string[] = [];
  const add = (value: string | null | undefined) => {
    const text = (value ?? "").trim();
    if (!text) return;
    const lower = text.toLowerCase();
    if (haystack.includes(lower) || extras.some((extra) => extra.toLowerCase() === lower)) return;
    extras.push(text);
  };
  add(parts.locality);
  add(parts.city);
  add(parts.district);
  add(parts.state ? (indianState(parts.state)?.name ?? parts.state) : null);
  const joined = [address, ...extras].filter(Boolean).join(", ");
  return joined.length > max ? joined.slice(0, max).trimEnd() : joined;
}
