"use client";

import { useActionState, useRef, useState, type FocusEvent, type FormEvent } from "react";
import { adminHome as copy, type HomeField, type HomeKindKey, homeKinds } from "@/content/admin-site";
import { admin as adminCopy } from "@/content/admin";
import { idleForm, type FormState } from "@/server/admin/form";
import { Input } from "@/components/ui/input";
import { checkHomeKeyAction } from "@/app/admin/content/home-actions";
import { IconField } from "./icon-field";
import { KeyField } from "./content-fields";
import {
  CheckboxField,
  FormActions,
  FormError,
  FormSection,
  SelectField,
  TextAreaField,
  TextField,
  useFormValues,
  type FieldValues,
} from "./form-fields";

type Values = ReturnType<typeof useFormValues>;

/** "Tablet & Capsule" becomes "tablet-capsule": lowercase letters, numbers and dashes. */
export function slugifyKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/, "");
}

/** Key input that follows the name until it is edited, and checks the key against other items on blur. */
function useAutoKey(kind: HomeKindKey, values: Values, enabled: boolean) {
  const initialKey = values.text("key");
  const [key, setKey] = useState(initialKey);
  const [clash, setClash] = useState<string | undefined>();
  const edited = useRef(initialKey !== "");
  const latest = useRef(initialKey);

  const check = async (value: string) => {
    if (!value || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(value)) return;
    try {
      const { owner } = await checkHomeKeyAction(kind, value);
      if (latest.current !== value) return; // the key changed while checking
      setClash(owner ? copy.keyTakenBy(homeKinds[kind].label === "category" ? "Category" : "item", owner) : undefined);
    } catch {
      // The server re-checks on save, so a failed live check is not shown.
    }
  };
  const change = (value: string) => {
    latest.current = value;
    setKey(value);
    setClash(undefined);
  };
  const onInput = (event: FormEvent<HTMLFormElement>) => {
    if (!enabled) return;
    const target = event.target as unknown as HTMLInputElement;
    if (target.name === "name" && !edited.current) change(slugifyKey(target.value));
    else if (target.name === "key") {
      edited.current = target.value !== "";
      change(target.value);
    }
  };
  const onBlur = (event: FocusEvent<HTMLFormElement>) => {
    if (!enabled) return;
    const name = (event.target as unknown as HTMLInputElement).name;
    if (name === "name" || name === "key") void check(latest.current);
  };
  return { key, clash, onInput, onBlur, setKey: change };
}

function Field({ field, values }: { field: HomeField; values: Values }) {
  const common = {
    name: field.name,
    label: field.label,
    help: field.help,
    values,
    className: field.wide ? "sm:col-span-2" : undefined,
  };
  switch (field.type) {
    case "checkbox":
      return <CheckboxField {...common} />;
    case "select":
      return <SelectField {...common} options={field.options ?? []} />;
    case "textarea":
      return <TextAreaField {...common} maxLength={field.max} optional={field.optional} />;
    case "json":
      return (
        <TextAreaField
          {...common}
          help={field.help ?? copy.jsonHelp}
          rows={10}
          spellCheck={false}
          className="font-mono sm:col-span-2"
          optional={field.optional}
        />
      );
    case "icon":
      return <IconField {...common} />;
    case "number":
      return <TextField {...common} type="number" inputMode="numeric" />;
    default:
      return <TextField {...common} maxLength={field.max} optional={field.optional} />;
  }
}

/** Create or edit one homepage item; the fields come from the kind's spec. */
export function HomeContentForm({
  kind,
  action,
  initial,
  mode,
}: {
  kind: HomeKindKey;
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  initial: FieldValues;
  mode: "new" | "edit";
}) {
  const [state, formAction, pending] = useActionState(action, idleForm);
  const values = useFormValues(initial, state);
  const spec = homeKinds[kind];
  const nameField = spec.fields.find((field) => field.name === "name");
  const hasName = nameField !== undefined;
  const auto = useAutoKey(kind, values, mode === "new" && hasName);
  return (
    <form
      action={formAction}
      noValidate
      onInput={auto.onInput}
      onBlur={auto.onBlur}
      className="mt-6 flex max-w-4xl flex-col gap-5"
    >
      <FormError state={state} />
      <FormSection title={mode === "new" ? copy.newTitle(spec.label) : copy.editTitle(spec.label)}>
        {hasName && nameField ? <Field field={nameField} values={values} /> : null}
        {mode === "new" && hasName ? (
          <Input
            name="key"
            label={adminCopy.common.key}
            help={adminCopy.common.keyHelp}
            value={auto.key}
            onChange={(event) => auto.setKey(event.target.value)}
            error={auto.clash ?? values.error("key")}
            maxLength={64}
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            required
            className="font-mono"
          />
        ) : (
          <KeyField mode={mode} values={values} half={hasName} />
        )}
        {spec.fields
          .filter((field) => !(hasName && field.name === "name"))
          .map((field) => (
            <Field key={field.name} field={field} values={values} />
          ))}
      </FormSection>
      <FormActions
        submitLabel={mode === "new" ? adminCopy.common.create : adminCopy.common.save}
        cancelHref={`/admin/content/${spec.path}`}
        pending={pending}
      />
    </form>
  );
}
