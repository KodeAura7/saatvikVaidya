"use client";

import { useActionState } from "react";
import { addRoleAction } from "@/app/(site)/account/roles/actions";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Field, inputClasses, useFieldIds } from "@/components/ui/field";
import { roles as copy } from "@/content/roles";
import { categoryGroups, type CategoryDefinition } from "@/lib/categories";
import { idleForm } from "@/server/admin/form";

/** Choose another role to hold; it opens that role's Step 2 form. */
export function AddRoleForm({ options }: { options: readonly CategoryDefinition[] }) {
  const [state, action, pending] = useActionState(addRoleAction, idleForm);
  const ids = useFieldIds(undefined, { help: copy.page.addHelp, error: undefined });
  return (
    <form action={action} className="flex flex-col gap-4" aria-label={copy.page.addTitle}>
      {state.status === "error" && state.message && <FormAlert>{state.message}</FormAlert>}
      <Field ids={ids} label={copy.page.categoryLabel} help={copy.page.addHelp}>
        <select
          id={ids.inputId}
          name="userTypeKey"
          defaultValue=""
          disabled={pending}
          aria-describedby={ids.describedBy}
          className={inputClasses}
        >
          <option value="" disabled>
            {copy.page.choose}
          </option>
          {categoryGroups.map((group) => {
            const inGroup = options.filter((option) => option.group === group.key);
            if (inGroup.length === 0) return null;
            return (
              <optgroup key={group.key} label={group.label}>
                {inGroup.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
      </Field>
      <Button type="submit" loading={pending} className="self-start max-sm:w-full">
        {copy.page.addSubmit}
      </Button>
    </form>
  );
}
