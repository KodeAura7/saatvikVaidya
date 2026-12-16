import type { ReactNode } from "react";
import { Eyebrow } from "@/components/ui/badge";
import { cn } from "@/lib/cn";

export type AdminPageHeaderProps = {
  eyebrow: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Usually one button or link, e.g. "Add user". */
  action?: ReactNode;
  className?: string;
};

/** Eyebrow, page title and an optional action, stacked on phones. A wide action
 * (several buttons) wraps below the title instead of squeezing it. */
export function AdminPageHeader({
  eyebrow,
  title,
  description,
  action,
  className,
}: AdminPageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-8",
        className,
      )}
    >
      <div className="min-w-0 sm:flex-1">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="mt-1 text-xl leading-tight font-extrabold tracking-[-0.02em] break-words text-ink sm:text-2xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-2xl text-[13px] text-muted">{description}</p>
        )}
      </div>
      {action && <div className="max-w-full sm:flex sm:max-w-[62%] sm:shrink-0 sm:justify-end max-sm:*:w-full">{action}</div>}
    </div>
  );
}
