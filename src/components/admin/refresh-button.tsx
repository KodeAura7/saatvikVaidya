"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { admin as copy } from "@/content/admin";
import { cn } from "@/lib/cn";

/**
 * Reloads the list's data in place. The address stays as it is, so the search
 * and every filter, the sort and the page are kept.
 */
export function RefreshButton({ className }: { className?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      onClick={() => startTransition(() => router.refresh())}
      disabled={pending}
      aria-busy={pending || undefined}
      title={copy.common.refresh}
      className={cn(buttonClasses({ variant: "secondary", size: "sm", className: "md:min-h-10" }), className)}
    >
      <RefreshCw aria-hidden className={cn("size-4", pending && "animate-spin")} />
      <span className="max-sm:sr-only">{copy.common.refresh}</span>
    </button>
  );
}
