"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { verification } from "@/content/verification";

/**
 * Asks a signed-in professional to verify their account. Hidden on /account,
 * where the status card and the upload form already are.
 */
export function VerifyBanner({ state }: { state: "needed" | "review" | "info_required" | "rejected" }) {
  const pathname = usePathname();
  if (pathname === "/account" || pathname.startsWith("/account/")) return null;
  const copy = verification.banner[state];
  return (
    <div
      role="region"
      aria-label={verification.banner.label}
      className="border-b border-line bg-gold-soft text-gold-ink"
    >
      <div className="shell flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-small">
        <ShieldCheck aria-hidden className="size-4 shrink-0" />
        <p className="min-w-0 flex-1">
          <b className="font-bold">{copy.title}</b>{" "}
          <span className="max-sm:hidden">{copy.detail}</span>
        </p>
        <Link
          href={state === "review" ? "/account#account-status" : "/account/professional"}
          className="inline-flex min-h-7.5 shrink-0 items-center gap-1 font-bold underline-offset-2 hover:underline"
        >
          {copy.cta}
          <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>
    </div>
  );
}
