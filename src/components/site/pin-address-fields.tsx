"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, inputClasses, useFieldIds } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { addressLookup as copy } from "@/content/address";
import { cn } from "@/lib/cn";
import { indianState, indianStates } from "@/lib/india";
import {
  applySuggestion,
  createLookupGuard,
  isSixDigitPin,
  locationFields,
  outcomeFor,
  replaceWithSuggestion,
  suggestionFor,
  type LocationField,
  type LocationValues,
  type PinLookupResult,
  type Suggestion,
  type TouchedFields,
} from "@/lib/pin-address";

// The ONE address block of the site: PIN Code, Locality / Area / Village,
// City / Town, District, State and Complete Address, with the PIN lookup
// described in docs/SPEC_REGISTRATION_DR_TALK.md. Used by saved addresses and
// checkout (shipping and billing), the Step 2 professional profile and the
// Build Your Brand "Marketed by" details. Delivery availability is checked
// elsewhere.
//
// The rules that protect what the user typed live in src/lib/pin-address.ts
// (tested): a suggestion fills untouched fields only, a late answer for an
// earlier PIN is ignored, and a new PIN after edits asks before replacing.
// Opening a saved address never runs a lookup.

const LOOKUP_TIMEOUT_MS = 6000;

const stateOptions = [
  { value: "", label: copy.fields.chooseState },
  ...indianStates.map((state) => ({ value: state.code, label: state.name })),
];

/** The form field names this block writes (the caller's form reads them). */
export type PinAddressNames = {
  pincode: string;
  locality: string;
  city: string;
  district: string;
  state: string;
  address: string;
};

export type PinAddressInitial = Partial<Record<keyof PinAddressNames, string>>;

export type PinAddressFieldsProps = {
  names: PinAddressNames;
  /** Saved values. Saved location details count as the user's own. */
  initial?: PinAddressInitial;
  /** Error text for each field (from the server), by logical key. */
  errors?: Partial<Record<keyof PinAddressNames, string | undefined>>;
  /** The Complete Address field. */
  addressField: {
    label: string;
    help?: string;
    maxLength: number;
    /** Label for the field, shown as "(optional)" when false. */
    required?: boolean;
    rows?: number;
  };
  /** Which of the location fields must be filled (default: PIN, city and state). */
  required?: readonly (keyof PinAddressNames)[];
  disabled?: boolean;
  autoComplete?: boolean;
  className?: string;
  /** Called with every field's value after each change (for forms that keep their own state). */
  onValuesChange?: (values: Record<keyof PinAddressNames, string>) => void;
};

type Status = "idle" | "loading" | "not_found";

type Prompt = { pin: string; suggestion: Suggestion };

const defaultRequired = ["pincode", "city", "state"] as const;

function describe(suggestion: Suggestion): string {
  const { values } = suggestion;
  const state = values.state ? indianState(values.state)?.name : undefined;
  return [values.locality, values.city, values.district, state].filter(Boolean).join(", ");
}

export function PinAddressFields({
  names,
  initial = {},
  errors = {},
  addressField,
  required = defaultRequired,
  disabled,
  autoComplete = true,
  className,
  onValuesChange,
}: PinAddressFieldsProps) {
  const listId = useId();
  const promptId = useId();
  const localityRef = useRef<HTMLInputElement>(null);

  const initialLocation: LocationValues = {
    locality: initial.locality ?? "",
    city: initial.city ?? "",
    district: initial.district ?? "",
    state: initial.state ?? "",
  };
  const initialPin = initial.pincode ?? "";
  // Saved details are the user's own: never replaced without asking, and
  // never looked up again just because the form opened.
  const initialTouched: TouchedFields = {};
  for (const field of locationFields) if (initialLocation[field]) initialTouched[field] = true;
  const hasSavedDetails = Object.keys(initialTouched).length > 0;

  const [pin, setPin] = useState(initialPin);
  const [pinBlurred, setPinBlurred] = useState(false);
  const [location, setLocation] = useState<LocationValues>(initialLocation);
  const [localities, setLocalities] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [manual, setManual] = useState(false);
  const [address, setAddress] = useState(initial.address ?? "");

  const onValuesChangeRef = useRef(onValuesChange);
  useEffect(() => {
    onValuesChangeRef.current = onValuesChange;
  });
  useEffect(() => {
    onValuesChangeRef.current?.({
      pincode: pin,
      locality: location.locality,
      city: location.city,
      district: location.district,
      state: location.state,
      address,
    });
  }, [pin, location, address]);

  // What the async lookup reads at the moment its answer arrives.
  const locationRef = useRef(location);
  const touchedRef = useRef<TouchedFields>(initialTouched);
  const lookedUpPinRef = useRef(hasSavedDetails && isSixDigitPin(initialPin) ? initialPin : "");
  const guardRef = useRef(createLookupGuard());

  const commit = (next: LocationValues) => {
    locationRef.current = next;
    setLocation(next);
  };

  async function lookUp(pinToLook: string) {
    const guard = guardRef.current;
    const { id, signal } = guard.begin(pinToLook);
    setStatus("loading");
    setPrompt(null);
    let result: PinLookupResult;
    try {
      const response = await fetch(`/api/pin-lookup?pin=${pinToLook}`, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(LOOKUP_TIMEOUT_MS)]),
        headers: { accept: "application/json" },
      });
      result = response.ok ? ((await response.json()) as PinLookupResult) : { status: "unavailable" };
    } catch {
      result = { status: "unavailable" };
    }
    // A late answer for an earlier PIN (or one cancelled by "Enter Address
    // Manually") is dropped here.
    if (!guard.isCurrent(id, pinToLook)) return;

    if (result.status !== "found" || !Array.isArray(result.places) || result.places.length === 0) {
      lookedUpPinRef.current = pinToLook;
      setStatus("not_found");
      return;
    }
    setStatus("idle");
    const suggestion = suggestionFor(result.places);
    setLocalities(suggestion.localities.length > 1 ? suggestion.localities : []);
    const hadEarlierLookup = lookedUpPinRef.current !== "";
    const outcome = hadEarlierLookup
      ? outcomeFor(locationRef.current, touchedRef.current, suggestion)
      : { action: "apply" as const };
    if (outcome.action === "ask") {
      setPrompt({ pin: pinToLook, suggestion });
      return;
    }
    lookedUpPinRef.current = pinToLook;
    commit(applySuggestion(locationRef.current, touchedRef.current, suggestion));
  }

  function onPinChange(value: string) {
    setPin(value);
    if (!isSixDigitPin(value)) {
      // Fewer than six digits: no lookup, and drop any one in flight.
      guardRef.current.cancel();
      setStatus("idle");
      setPrompt(null);
      return;
    }
    if (value === lookedUpPinRef.current) return;
    void lookUp(value);
  }

  function onLocationChange(field: LocationField, value: string) {
    touchedRef.current = { ...touchedRef.current, [field]: true };
    commit({ ...locationRef.current, [field]: value });
  }

  function enterManually() {
    guardRef.current.cancel();
    setStatus("idle");
    setPrompt(null);
    setManual(true);
    // Everything now counts as the user's own: a lookup never fills over it.
    touchedRef.current = { locality: true, city: true, district: true, state: true };
    localityRef.current?.focus();
  }

  function keepMyDetails() {
    if (prompt) lookedUpPinRef.current = prompt.pin;
    setPrompt(null);
  }

  function useSuggested() {
    if (!prompt) return;
    lookedUpPinRef.current = prompt.pin;
    const next = replaceWithSuggestion(locationRef.current, prompt.suggestion);
    const touched = { ...touchedRef.current };
    for (const field of locationFields) {
      if (prompt.suggestion.values[field] !== undefined) delete touched[field];
    }
    touchedRef.current = touched;
    commit(next);
    setPrompt(null);
  }

  const isRequired = (key: keyof PinAddressNames) => required.includes(key);
  const pinInvalid = pin !== "" && !isSixDigitPin(pin) && (pinBlurred || /\D/.test(pin));
  const pinError = pinInvalid ? copy.pinError : errors.pincode;
  const ac = (token: string) => (autoComplete ? token : "off");

  return (
    <div className={cn("grid gap-4 sm:grid-cols-2", className)}>
      <div className="flex flex-col">
        <Input
          name={names.pincode}
          label={copy.fields.pincode}
          help={copy.pinNote}
          error={pinError}
          value={pin}
          onChange={(event) => onPinChange(event.target.value.trim())}
          onBlur={() => setPinBlurred(true)}
          autoComplete={ac("postal-code")}
          inputMode="numeric"
          maxLength={6}
          required={isRequired("pincode")}
          optional={!isRequired("pincode")}
          disabled={disabled}
        />
        <p role="status" aria-live="polite" className="mt-1.5 text-xs text-muted empty:hidden">
          {status === "loading" ? copy.looking : manual ? copy.manualNote : null}
        </p>
      </div>
      <div className="flex items-start sm:pt-6">
        <Button variant="secondary" size="sm" onClick={enterManually} disabled={disabled}>
          {copy.manual}
        </Button>
      </div>

      {status === "not_found" && (
        <p role="status" className="rounded-lg bg-brand-soft p-3.5 text-sm font-medium text-brand-dark sm:col-span-2">
          {copy.notFound}
        </p>
      )}

      {prompt && (
        <div
          role="group"
          aria-labelledby={promptId}
          className="flex flex-col gap-3 rounded-lg border border-line-strong bg-surface p-4 sm:col-span-2"
        >
          <p id={promptId} className="text-sm font-extrabold text-ink">
            {copy.replace.title}
          </p>
          <p className="text-sm text-muted">{copy.replace.suggested(describe(prompt.suggestion))}</p>
          <div className="flex flex-wrap gap-3 max-sm:*:w-full">
            <Button variant="secondary" size="sm" onClick={keepMyDetails}>
              {copy.replace.keep}
            </Button>
            <Button variant="dark" size="sm" onClick={useSuggested}>
              {copy.replace.use}
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-col">
        <Input
          ref={localityRef}
          name={names.locality}
          label={copy.fields.locality}
          help={localities.length > 1 ? copy.chooseLocality : undefined}
          error={errors.locality}
          value={location.locality}
          onChange={(event) => onLocationChange("locality", event.target.value)}
          list={localities.length > 1 ? listId : undefined}
          maxLength={120}
          autoComplete="off"
          required={isRequired("locality")}
          optional={!isRequired("locality")}
          disabled={disabled}
        />
        {localities.length > 1 && (
          <datalist id={listId} aria-label={copy.localityListLabel}>
            {localities.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        )}
      </div>
      <Input
        name={names.city}
        label={copy.fields.city}
        error={errors.city}
        value={location.city}
        onChange={(event) => onLocationChange("city", event.target.value)}
        maxLength={100}
        autoComplete={ac("address-level2")}
        required={isRequired("city")}
        optional={!isRequired("city")}
        disabled={disabled}
      />
      <Input
        name={names.district}
        label={copy.fields.district}
        error={errors.district}
        value={location.district}
        onChange={(event) => onLocationChange("district", event.target.value)}
        maxLength={100}
        autoComplete="off"
        required={isRequired("district")}
        optional={!isRequired("district")}
        disabled={disabled}
      />
      <StateSelect
        name={names.state}
        value={location.state}
        error={errors.state}
        required={isRequired("state")}
        disabled={disabled}
        autoComplete={ac("address-level1")}
        onChange={(value) => onLocationChange("state", value)}
      />
      <AddressText
        name={names.address}
        value={address}
        onChange={setAddress}
        error={errors.address}
        field={addressField}
        disabled={disabled}
        autoComplete={ac("street-address")}
      />
    </div>
  );
}

function StateSelect({
  name,
  value,
  error,
  required,
  disabled,
  autoComplete,
  onChange,
}: {
  name: string;
  value: string;
  error?: string;
  required: boolean;
  disabled?: boolean;
  autoComplete: string;
  onChange: (value: string) => void;
}) {
  const ids = useFieldIds(undefined, { error });
  return (
    <Field ids={ids} label={copy.fields.state} error={error} optional={!required}>
      <select
        id={ids.inputId}
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy}
        autoComplete={autoComplete}
        required={required}
        disabled={disabled}
        className={cn(inputClasses, "cursor-pointer")}
      >
        {stateOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function AddressText({
  name,
  value,
  onChange,
  error,
  field,
  disabled,
  autoComplete,
}: {
  name: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  field: PinAddressFieldsProps["addressField"];
  disabled?: boolean;
  autoComplete: string;
}) {
  const ids = useFieldIds(undefined, { help: field.help, error });
  return (
    <Field
      ids={ids}
      label={field.label}
      help={field.help}
      error={error}
      optional={field.required === false}
      className="sm:col-span-2"
    >
      <textarea
        id={ids.inputId}
        name={name}
        rows={field.rows ?? 2}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={field.maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy}
        autoComplete={autoComplete}
        required={field.required !== false}
        disabled={disabled}
        className={cn(inputClasses, "h-auto py-3 leading-normal")}
      />
    </Field>
  );
}
