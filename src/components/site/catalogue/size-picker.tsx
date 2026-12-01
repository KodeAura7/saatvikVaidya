import Link from "next/link";
import { catalogue as copy } from "@/content/catalogue";
import { cn } from "@/lib/cn";
import type { SizeOption } from "@/server/catalogue/sizes";

/**
 * The sizes of one medicine (1 kg, 500 gm...) as links: each size is its own
 * product page, with its own price, minimum and stock. Nothing shows when
 * the product comes in one size.
 */
export function SizePicker({
  sizes,
  currentId,
  hrefFor,
  className,
}: {
  sizes: SizeOption[];
  currentId: number;
  hrefFor: (slug: string) => string;
  className?: string;
}) {
  if (sizes.length < 2) return null;
  return (
    <nav aria-label={copy.sizes.choose} className={className}>
      <p className="text-[11px] font-extrabold tracking-wide text-muted uppercase">
        {copy.sizes.label}
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-2">
        {sizes.map((size) => {
          const current = size.id === currentId;
          return (
            <li key={size.id}>
              <Link
                href={hrefFor(size.slug)}
                aria-current={current ? "page" : undefined}
                replace
                scroll={false}
                className={cn(
                  "inline-flex min-h-11 min-w-16 items-center justify-center rounded-sm border px-3.5 text-sm font-bold whitespace-nowrap transition",
                  current
                    ? "border-brand bg-brand-soft font-extrabold text-brand"
                    : "border-line bg-surface text-ink hover:border-brand/60",
                )}
              >
                {size.packSize}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
