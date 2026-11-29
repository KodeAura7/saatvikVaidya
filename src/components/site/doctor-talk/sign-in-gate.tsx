import Link from "next/link";
import { Lock } from "lucide-react";
import { portalCardClasses } from "@/components/site/portal/page-hero";
import { buttonClasses } from "@/components/ui/button";
import { signInPath } from "@/lib/auth-routes";
import { cn } from "@/lib/cn";
import { threads } from "@/content/threads";

/**
 * Shown to signed-out visitors under the one preview thread. The blurred
 * boxes are empty placeholder shapes, not real posts, so nothing hidden is
 * sent to the browser. The sign-in prompt sits over them.
 */
export function SignInGate({ next, rows = 3 }: { next: string; rows?: number }) {
  return (
    <div className="relative mt-3.5">
      <div aria-hidden className="pointer-events-none grid gap-3.5 blur-sm select-none">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className={cn(portalCardClasses, "grid gap-3 p-5 max-sm:p-4")}>
            <div className="h-4 w-1/3 rounded bg-line" />
            <div className="h-5 w-3/4 rounded bg-line" />
            <div className="h-3 w-full rounded bg-line" />
            <div className="h-3 w-5/6 rounded bg-line" />
          </div>
        ))}
      </div>
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-transparent via-surface/70 to-surface p-4">
        <div className={cn(portalCardClasses, "grid max-w-sm justify-items-center gap-2 p-6 text-center")}>
          <Lock aria-hidden className="size-6 text-brand" />
          <p className="text-h3 text-ink">{threads.gate.title}</p>
          <p className="text-small text-muted">{threads.gate.text}</p>
          <Link href={signInPath(next)} className={cn(buttonClasses({}), "mt-2")}>
            {threads.signIn}
          </Link>
        </div>
      </div>
    </div>
  );
}
