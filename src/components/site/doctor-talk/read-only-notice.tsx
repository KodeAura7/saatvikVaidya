import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/cn";
import { threads as copy } from "@/content/threads";

/**
 * Shown instead of the reply box (and above the list) to members who can't
 * post: highlighted, with a nudge to verify their account.
 */
export function ReadOnlyNotice({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div
      role="note"
      className={cn(
        "flex items-start gap-3 rounded-lg border border-gold bg-gold-soft text-gold-ink",
        compact ? "p-3 text-xs" : "p-4 text-small",
        className,
      )}
    >
      <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0">
        <p className="font-bold">{copy.verifyPrompt}</p>
        <p className="mt-0.5">{copy.readOnlyNote}</p>
        <Link
          href="/account#account-status"
          className="mt-1.5 inline-block font-bold underline underline-offset-2"
        >
          {copy.verifyCta}
        </Link>
      </div>
    </div>
  );
}
