"use client";

import { useActionState, useId } from "react";
import { switchRoleAction } from "@/app/(site)/account/roles/actions";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { roles as copy } from "@/content/roles";
import { cn } from "@/lib/cn";
import { idleForm } from "@/server/admin/form";

export type SwitcherRole = { id: number | null; label: string; active: boolean };

/**
 * The "Active profile" switcher: the role a member acts as in Dr. Talk (the
 * composer identity and the name line on their posts). Rendered only for
 * accounts with more than one role. What the active role may do is decided by
 * the server from the role's approved status, not from this choice.
 */
export function ActiveRoleSwitcher({
  roles,
  className,
}: {
  roles: readonly SwitcherRole[];
  className?: string;
}) {
  const [state, action, pending] = useActionState(switchRoleAction, idleForm);
  const id = useId();
  const current = roles.find((role) => role.active) ?? roles[0];
  return (
    <form action={action} className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className="text-small font-extrabold text-ink">
        {copy.switcher.label}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          id={id}
          name="roleId"
          defaultValue={current.id === null ? "primary" : String(current.id)}
          disabled={pending}
          className={cn(inputClasses, "cursor-pointer sm:max-w-80")}
        >
          {roles.map((role) => (
            <option key={role.id ?? "primary"} value={role.id === null ? "primary" : String(role.id)}>
              {role.label}
            </option>
          ))}
        </select>
        <Button type="submit" variant="secondary" loading={pending} className="max-sm:w-full">
          {copy.switcher.submit}
        </Button>
      </div>
      <p className="text-small text-muted">{copy.switcher.help}</p>
      {state.message && (
        <FormAlert tone={state.status === "error" ? "error" : "success"}>{state.message}</FormAlert>
      )}
    </form>
  );
}
