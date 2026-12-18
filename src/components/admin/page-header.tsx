import type { ReactNode } from "react";
import { Eyebrow } from "@/components/ui/badge";
import { cn } from "@/lib/cn";

export type AdminPageHeaderProps = {
  /** Left out in compact mode. */
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Usually one button or link, e.g. "Add user". */
  action?: ReactNode;
  className?: string;
  /** A tight header for record-heavy screens: no eyebrow or description, a smaller title. */
  compact?: boolean;
};

/** Eyebrow, page title and an optional action, stacked on phones. A wide action
 * (several buttons) wraps below the title instead of squeezing it. */
export function AdminPageHeader({
  eyebrow,
  title,
  description,
  action,
  className,
  compact,
}: AdminPageHeaderProps) {
  return (
    <div
      className={cn(
        "flex sm:flex-row sm:justify-between",
        compact ? "flex-row flex-wrap items-center justify-between gap-2 sm:gap-4" : "flex-col gap-3 sm:items-end sm:gap-8",
        className,
      )}
    >
      <div className="min-w-0 sm:flex-1">
        {!compact && eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h1
          className={cn(
            "leading-tight font-extrabold tracking-[-0.02em] break-words text-ink",
            compact ? "text-lg" : "mt-1 text-xl sm:text-2xl",
          )}
        >
          {title}
        </h1>
        {!compact && description && (
          <p className="mt-1 max-w-2xl text-[13px] text-muted">{description}</p>
        )}
      </div>
      {action && <div className="max-w-full sm:flex sm:max-w-[62%] sm:shrink-0 sm:justify-end max-sm:*:w-full">{action}</div>}
    </div>
  );
}
