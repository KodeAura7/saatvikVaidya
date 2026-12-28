"use client";

import { useActionState } from "react";
import { profileAction } from "@/app/(site)/account/professional/actions";
import { roleProfileAction } from "@/app/(site)/account/roles/[id]/actions";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Button } from "@/components/ui/button";
import { PinAddressFields } from "@/components/site/pin-address-fields";
import { Field, inputClasses, useFieldIds } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { fieldCopy, profile as copy } from "@/content/profile";
import type { ProfileKind } from "@/lib/categories";
import {
  addressGroupKeys,
  completeAddressKey,
  profileFieldsFor,
  type FieldSpec,
  type ProfileValues,
} from "@/lib/professional-profile";
import { idleForm } from "@/server/admin/form";

export type ProfessionalFormProps = {
  kind: ProfileKind;
  /** The saved draft (or submitted values). */
  initial: ProfileValues;
  /** Form keys our team asked to correct. */
  flagged: readonly string[];
  /** The status allows editing and submitting. */
  editable: boolean;
  /** "Resubmit" instead of "Submit for Review". */
  resubmit: boolean;
  /** An additional role's id (A9): the form then saves and submits that role. */
  roleId?: number;
};

/**
 * The Step 2 form for one profile kind. Required fields come first ("Details
 * for review"), the rest are optional background. Progress can be saved at
 * any time; unaffected fields are kept when our team asks for a correction.
 */
export function ProfessionalForm({ kind, initial, flagged, editable, resubmit, roleId }: ProfessionalFormProps) {
  const [state, action, pending] = useActionState(roleId ? roleProfileAction : profileAction, idleForm);
  const values = state.values ?? initial;
  const fields = profileFieldsFor(kind);
  const required = fields.filter((field) => field.required);
  const optional = fields.filter((field) => !field.required);
  const errors = state.fieldErrors ?? {};

  const completeKey = completeAddressKey(kind);
  const renderAddress = (field: FieldSpec) => {
    // The address block is drawn once, where its first field sits.
    if (!completeKey || field.key !== addressGroupKeys.pincode) return null;
    const label = fieldCopy(kind, completeKey);
    const keys = { ...addressGroupKeys, address: completeKey };
    const initialValues = {
      pincode: values[keys.pincode] ?? "",
      locality: values[keys.locality] ?? "",
      city: values[keys.city] ?? "",
      district: values[keys.district] ?? "",
      state: values[keys.state] ?? "",
      address: values[keys.address] ?? "",
    };
    const flaggedError = (key: string) => errors[key] ?? (flagged.includes(key) ? copy.page.correct : undefined);
    return (
      <PinAddressFields
        key={`address:${Object.values(initialValues).join("|")}`}
        names={keys}
        initial={initialValues}
        errors={{
          pincode: flaggedError(keys.pincode),
          locality: flaggedError(keys.locality),
          city: flaggedError(keys.city),
          district: flaggedError(keys.district),
          state: flaggedError(keys.state),
          address: flaggedError(keys.address),
        }}
        addressField={{ label: label.label, help: label.help, maxLength: 300, required: false }}
        required={[]}
        disabled={!editable || pending}
      />
    );
  };

  const renderField = (field: FieldSpec) =>
    field.group === "address" ? renderAddress(field) : (
    <ProfileField
      key={`${field.key}:${values[field.key] ?? ""}`}
      kind={kind}
      field={field}
      value={values[field.key] ?? ""}
      error={errors[field.key] ?? (flagged.includes(field.key) ? copy.page.correct : undefined)}
      disabled={!editable || pending}
    />
  );

  return (
    <form action={action} noValidate className="flex flex-col gap-5" aria-label={copy.page.title}>
      {roleId !== undefined && <input type="hidden" name="roleId" value={roleId} />}
      {state.status !== "idle" && state.message && (
        <FormAlert tone={state.status === "success" ? "success" : "error"}>{state.message}</FormAlert>
      )}
      {required.length > 0 && (
        <fieldset className="flex flex-col gap-4" disabled={!editable}>
          <legend className="mb-1 font-heading text-h4 text-ink">{copy.page.detailsTitle}</legend>
          {required.map(renderField)}
        </fieldset>
      )}
      {optional.length > 0 && (
        <fieldset className="flex flex-col gap-4" disabled={!editable}>
          <legend className="mb-1 font-heading text-h4 text-ink">{copy.page.optionalTitle}</legend>
          {optional.map(renderField)}
        </fieldset>
      )}
      {editable && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="submit" name="intent" value="save" variant="secondary" loading={pending} className="max-sm:w-full">
            {copy.page.save}
          </Button>
          <Button type="submit" name="intent" value="submit" loading={pending} className="max-sm:w-full">
            {resubmit ? copy.page.resubmit : copy.page.submit}
          </Button>
        </div>
      )}
    </form>
  );
}

function ProfileField({
  kind,
  field,
  value,
  error,
  disabled,
}: {
  kind: ProfileKind;
  field: FieldSpec;
  value: string;
  error?: string;
  disabled: boolean;
}) {
  const text = fieldCopy(kind, field.key);
  const ids = useFieldIds(undefined, { help: text.help, error });
  const label = text.label;
  if (field.type === "select") {
    return (
      <Field ids={ids} label={label} help={text.help} error={error} optional={!field.required}>
        <select
          id={ids.inputId}
          name={field.key}
          defaultValue={value}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={ids.describedBy}
          className={inputClasses}
        >
          <option value="">—</option>
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </Field>
    );
  }
  if (field.type === "textarea") {
    return (
      <Field ids={ids} label={label} help={text.help} error={error} optional={!field.required}>
        <textarea
          id={ids.inputId}
          name={field.key}
          defaultValue={value}
          maxLength={field.max}
          rows={3}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={ids.describedBy}
          className={`${inputClasses} h-auto py-3`}
        />
      </Field>
    );
  }
  return (
    <Input
      name={field.key}
      label={label}
      help={text.help}
      error={error}
      optional={!field.required}
      defaultValue={value}
      maxLength={field.max}
      inputMode={field.type === "number" ? "numeric" : field.type === "email" ? "email" : undefined}
      type={field.type === "email" ? "email" : "text"}
      disabled={disabled}
    />
  );
}
