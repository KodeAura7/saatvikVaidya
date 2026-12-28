"use client";

import { useActionState } from "react";
import { requestCorrectionsAction } from "@/app/admin/users/actions";
import { SubmitButton } from "@/components/admin/submit-button";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Checkbox } from "@/components/ui/checkbox";
import { inputClasses } from "@/components/ui/field";
import { admin as copy } from "@/content/admin";
import { idleForm } from "@/server/admin/form";

export type CorrectionItem = { key: string; label: string };

/**
 * Ask a professional for specific corrections: a message, and the profile
 * fields and documents to fix. They see the message and a Resubmit button;
 * everything else they entered is kept.
 */
export function CorrectionsForm({
  userId,
  roleId = null,
  items,
  disabled,
}: {
  userId: string;
  /** An additional role's id (A9); omit for the member's main category. */
  roleId?: number | null;
  items: readonly CorrectionItem[];
  /** Only while the application is with the team. */
  disabled: boolean;
}) {
  const text = copy.review.corrections;
  const [state, action, pending] = useActionState(requestCorrectionsAction, idleForm);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={userId} />
      {roleId !== null && <input type="hidden" name="roleId" value={roleId} />}
      <p className="text-small text-muted">{text.lead}</p>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-extrabold text-ink">{text.noteLabel}</span>
        <textarea
          name="note"
          rows={3}
          maxLength={500}
          required
          disabled={disabled || pending}
          className={`${inputClasses} h-auto py-3`}
        />
        <span className="text-small text-muted">{text.noteHelp}</span>
      </label>
      <fieldset className="flex flex-col" disabled={disabled || pending}>
        <legend className="mb-1 text-xs font-extrabold text-ink">{text.fieldsLabel}</legend>
        {items.map((item) => (
          <Checkbox key={item.key} name="fields" value={item.key}>
            {item.label}
          </Checkbox>
        ))}
      </fieldset>
      {state.message && (
        <FormAlert tone={state.status === "error" ? "error" : "success"}>{state.message}</FormAlert>
      )}
      <SubmitButton type="submit" size="sm" variant="secondary" disabled={disabled || pending}>
        {text.submit}
      </SubmitButton>
    </form>
  );
}
