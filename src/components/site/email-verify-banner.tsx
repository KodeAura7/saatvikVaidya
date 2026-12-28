"use client";

import { useActionState } from "react";
import { usePathname } from "next/navigation";
import { MailCheck } from "lucide-react";
import { resendVerificationAction } from "@/app/(site)/email-verified/actions";
import { Button } from "@/components/ui/button";
import { emailVerified as copy } from "@/content/email-verified";
import { idleForm } from "@/server/admin/form";

/**
 * Asks a signed-in member to confirm their email. Nothing is blocked while it
 * is open: it is a reminder with "Resend link". Hidden on the page the link
 * lands on, which has its own message.
 */
export function EmailVerifyBanner({ email }: { email: string }) {
  const pathname = usePathname();
  const [state, action, pending] = useActionState(resendVerificationAction, idleForm);
  if (pathname === "/email-verified") return null;
  const done = state.status === "success";
  return (
    <div
      role="region"
      aria-label={copy.banner.label}
      className="border-b border-line bg-orange-soft text-orange-ink"
    >
      <form action={action} className="shell flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-small">
        <input type="hidden" name="next" value={pathname} />
        <MailCheck aria-hidden className="size-4 shrink-0" />
        <p className="min-w-0 flex-1" role={state.status === "idle" ? undefined : "status"}>
          {state.status === "idle" ? (
            <>
              <b className="font-bold">{copy.banner.title}</b>{" "}
              <span className="max-sm:hidden">{copy.banner.detail(email)}</span>
            </>
          ) : (
            state.message
          )}
        </p>
        {!done && (
          <Button type="submit" variant="link" loading={pending} className="shrink-0 font-bold">
            {copy.banner.resend}
          </Button>
        )}
      </form>
    </div>
  );
}
