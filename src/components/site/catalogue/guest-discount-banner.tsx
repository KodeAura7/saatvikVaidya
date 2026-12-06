import Link from "next/link";
import { catalogue as copy } from "@/content/catalogue";
import { signInPath } from "@/lib/auth-routes";

/** Shown to signed-out visitors above prices: register for bulk discounts. */
export function GuestDiscountBanner({ next }: { next: string }) {
  return (
    <div
      data-testid="guest-discount-banner"
      className="border-b border-line bg-success-soft"
    >
      <div className="shell flex flex-wrap items-center justify-center gap-x-4 gap-y-2 py-3 text-center text-small font-bold text-ink">
        <span>{copy.card.guestBanner.text}</span>
        <Link
          href={signInPath(next)}
          className="rounded-sm bg-brand px-3.5 py-1.5 text-[13px] font-extrabold text-white"
        >
          {copy.card.guestBanner.action}
        </Link>
      </div>
    </div>
  );
}
