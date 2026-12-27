"use client";

import { useActionState } from "react";
import Link from "next/link";
import { saveInterestsAction } from "@/app/(site)/account/interests/actions";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { interests as copy } from "@/content/interests";
import { interestKeys, type InterestKey } from "@/lib/interests";
import { idleForm } from "@/server/admin/form";

/**
 * The "What interests you?" multi-select. With `skipHref` (Step 3) it also
 * offers "Skip for Now" and goes on to `next` after saving; under My Profile
 * it only saves.
 */
export function InterestsForm({
  selected,
  next,
  skipHref,
  legendId,
}: {
  selected: readonly InterestKey[];
  next?: string;
  skipHref?: string;
  legendId: string;
}) {
  const [state, action, pending] = useActionState(saveInterestsAction, idleForm);
  return (
    <form action={action} className="flex flex-col gap-3" aria-labelledby={legendId}>
      {next && <input type="hidden" name="next" value={next} />}
      {state.status !== "idle" && state.message && (
        <FormAlert tone={state.status === "success" ? "success" : "error"}>{state.message}</FormAlert>
      )}
      <div role="group" aria-labelledby={legendId} className="grid gap-x-4 sm:grid-cols-2">
        {interestKeys.map((key) => (
          <Checkbox key={key} name="interests" value={key} defaultChecked={selected.includes(key)}>
            {copy.options[key]}
          </Checkbox>
        ))}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" loading={pending} className="max-sm:w-full">
          {copy.save}
        </Button>
        {skipHref && (
          <Link href={skipHref} className={buttonClasses({ variant: "secondary", className: "max-sm:w-full" })}>
            {copy.skip}
          </Link>
        )}
      </div>
    </form>
  );
}
