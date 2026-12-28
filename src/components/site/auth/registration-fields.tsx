"use client";

import type { ReactNode, Ref } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { signIn as copy } from "@/content/sign-in";
import type { Registration } from "@/lib/auth-client";
import { isValidIndianMobile } from "@/lib/phone";
import type { SignUpUserType } from "@/server/content/user-types";
import { CategoryPicker } from "./category-picker";

export type RegistrationValues = {
  firstName: string;
  lastName: string;
  /** The 10 national digits of the mobile / WhatsApp number. */
  mobile: string;
  /** The chosen UserType id as a string ("" until chosen). */
  userTypeId: string;
  terms: boolean;
  marketing: boolean;
};

export const emptyRegistration: RegistrationValues = {
  firstName: "",
  lastName: "",
  mobile: "",
  userTypeId: "",
  terms: false,
  marketing: false,
};

export type RegistrationField =
  | "firstName"
  | "lastName"
  | "mobile"
  | "userType"
  | "terms";
export type RegistrationErrors = Partial<Record<RegistrationField, string>>;

/** Same rules as the server (src/server/auth/schemas.ts), checked early. */
export function validateRegistration(
  values: RegistrationValues,
): RegistrationErrors {
  const errors: RegistrationErrors = {};
  const first = values.firstName.trim();
  const last = values.lastName.trim();
  if (first.length < 1 || first.length > 80)
    errors.firstName = copy.register.firstNameError;
  if (last.length < 1 || last.length > 80)
    errors.lastName = copy.register.lastNameError;
  if (!isValidIndianMobile(values.mobile))
    errors.mobile = copy.register.mobileError;
  if (!values.userTypeId) errors.userType = copy.register.userTypeError;
  if (!values.terms) errors.terms = copy.register.termsError;
  return errors;
}

export function toRegistration(values: RegistrationValues): Registration {
  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    mobile: `+91${values.mobile}`,
    userTypeId: Number(values.userTypeId),
    termsAccepted: values.terms,
    marketingOptIn: values.marketing,
  };
}

/** Where to move focus for the first field with an error. */
export function focusFirstError(
  form: HTMLFormElement | null,
  errors: Partial<Record<string, string>>,
  order: readonly string[],
) {
  const first = order.find((field) => errors[field]);
  if (!first || !form) return;
  const target = form.querySelector<HTMLElement>(
    `[data-field="${first}"] input:not([type=hidden]), [data-field="${first}"] [role=radio]`,
  );
  target?.focus();
}

export type RegistrationFieldsProps = {
  values: RegistrationValues;
  onChange: (patch: Partial<RegistrationValues>) => void;
  errors: RegistrationErrors;
  userTypes: readonly SignUpUserType[];
  disabled?: boolean;
  /** The number is already known (phone sign-up): don't ask for it again. */
  hideMobile?: boolean;
  /** Gets the first-name input, so a step can focus it when it opens. */
  nameRef?: Ref<HTMLInputElement>;
  /** Rendered after the mobile number and before "I am a…" (email + password). */
  children?: ReactNode;
};

/**
 * The details a new account needs, shared by phone and email sign-up, in the
 * spec's order: First Name, Last Name, Mobile / WhatsApp Number, (email and
 * password), "I am a…", the required terms line and the separate, unchecked,
 * optional promotional box.
 */
export function RegistrationFields({
  values,
  onChange,
  errors,
  userTypes,
  disabled,
  hideMobile,
  nameRef,
  children,
}: RegistrationFieldsProps) {
  return (
    <div className="flex flex-col gap-4">
      <div data-field="firstName">
        <Input
          ref={nameRef}
          label={copy.register.firstName}
          autoComplete="given-name"
          maxLength={80}
          value={values.firstName}
          onChange={(event) => onChange({ firstName: event.target.value })}
          error={errors.firstName}
          disabled={disabled}
        />
      </div>
      <div data-field="lastName">
        <Input
          label={copy.register.lastName}
          autoComplete="family-name"
          maxLength={80}
          value={values.lastName}
          onChange={(event) => onChange({ lastName: event.target.value })}
          error={errors.lastName}
          disabled={disabled}
        />
      </div>
      {!hideMobile && (
        <div data-field="mobile">
          <PhoneInput
            label={copy.register.mobile}
            value={values.mobile}
            onValueChange={(mobile) => onChange({ mobile })}
            error={errors.mobile}
            disabled={disabled}
          />
        </div>
      )}
      {children}
      <div data-field="userType">
        <CategoryPicker
          userTypes={userTypes}
          value={values.userTypeId}
          onChange={(userTypeId) => onChange({ userTypeId })}
          error={errors.userType}
          disabled={disabled}
        />
      </div>
      <div className="-my-1">
        <div data-field="terms">
          <Checkbox
            checked={values.terms}
            onChange={(event) => onChange({ terms: event.target.checked })}
            error={errors.terms}
            disabled={disabled}
            required
          >
            {copy.register.termsLead}{" "}
            <LegalLink href="/terms">{copy.register.termsLink}</LegalLink>{" "}
            {copy.register.termsJoin}{" "}
            <LegalLink href="/privacy">{copy.register.privacyLink}</LegalLink>.
          </Checkbox>
        </div>
        <Checkbox
          checked={values.marketing}
          onChange={(event) => onChange({ marketing: event.target.checked })}
          disabled={disabled}
        >
          {copy.register.marketing}
        </Checkbox>
      </div>
    </div>
  );
}

/** Opens in a new tab so the half-filled form isn't lost. */
function LegalLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="font-bold text-brand underline underline-offset-2"
    >
      {children}
      <span className="sr-only"> {copy.register.newTab}</span>
    </a>
  );
}
