"use client";

import { useActionState } from "react";
import { resendVerificationAction } from "@/app/(site)/email-verified/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { emailVerified as copy } from "@/content/email-verified";
import { idleForm } from "@/server/admin/form";
import { FormAlert } from "./form-alert";

/**
 * "Resend link" on the verification landing page. Signed in, one button;
 * signed out (the link was opened on another device), it asks for the email.
 */
export function ResendVerification({
  signedIn,
  next,
}: {
  signedIn: boolean;
  next?: string;
}) {
  const [state, action, pending] = useActionState(resendVerificationAction, idleForm);
  return (
    <form action={action} noValidate className="mt-4 flex flex-col gap-3">
      {next && <input type="hidden" name="next" value={next} />}
      {state.status !== "idle" && state.message && (
        <FormAlert tone={state.status === "success" ? "success" : "error"}>
          {state.message}
        </FormAlert>
      )}
      {!signedIn && state.status !== "success" && (
        <Input
          name="email"
          type="email"
          label={copy.anonymous.emailLabel}
          autoComplete="email"
          inputMode="email"
          maxLength={191}
          required
        />
      )}
      {state.status !== "success" && (
        <Button type="submit" loading={pending} className="self-start max-sm:w-full">
          {signedIn ? copy.banner.resend : copy.anonymous.submit}
        </Button>
      )}
    </form>
  );
}
