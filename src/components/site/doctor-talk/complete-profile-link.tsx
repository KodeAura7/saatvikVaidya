import Link from "next/link";
import { cn } from "@/lib/cn";
import { threads as copy } from "@/content/threads";

/**
 * For members who may comment but not publish: a short line with a link to
 * complete their profile. It is not a composer, and nothing here is
 * disabled: such members go straight to the feed.
 */
export function CompleteProfileLink({ className }: { className?: string }) {
  return (
    <p className={cn("text-small text-muted", className)}>
      {copy.completeProfile.text}{" "}
      <Link
        href={copy.completeProfile.href}
        className="font-bold text-brand underline underline-offset-2"
      >
        {copy.completeProfile.cta}
      </Link>
    </p>
  );
}
