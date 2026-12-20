import Link from "next/link";
import { X } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { inventoryTools } from "@/content/inventory-tools";

export type FilterChip = { key: string; label: string; href: string };

/** Every picked filter as a chip that removes just that value, and a link that clears them all. */
export function FilterChips({ chips, clearHref }: { chips: FilterChip[]; clearHref: string }) {
  if (chips.length === 0) return null;
  return (
    <div role="group" aria-label={inventoryTools.activeFilters} className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
      {chips.map((chip) => (
        <Link
          key={chip.key}
          href={chip.href}
          scroll={false}
          aria-label={inventoryTools.removeFilter(chip.label)}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-brand bg-brand-soft py-1 pr-2 pl-3 text-sm font-bold text-brand hover:bg-brand hover:text-white"
        >
          {chip.label}
          <X aria-hidden className="size-3.5" />
        </Link>
      ))}
      <Link href={clearHref} scroll={false} className={buttonClasses({ variant: "link" })}>
        {inventoryTools.clearAll}
      </Link>
    </div>
  );
}
