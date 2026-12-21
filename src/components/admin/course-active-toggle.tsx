"use client";

import { useState, useTransition } from "react";
import { courseBuilder } from "@/content/course-builder";
import { cn } from "@/lib/cn";

/** The Active / Inactive switch in the course list; saves as soon as it is pressed. */
export function CourseActiveToggle({
  id,
  title,
  active,
  action,
}: {
  id: number;
  title: string;
  active: boolean;
  action: (id: number, active: boolean) => Promise<{ ok: boolean }>;
}) {
  const [on, setOn] = useState(active);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const flip = () => {
    const next = !on;
    setOn(next);
    setFailed(false);
    start(async () => {
      const result = await action(id, next);
      if (!result.ok) {
        setOn(!next);
        setFailed(true);
      }
    });
  };
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={courseBuilder.list.toggle(title)}
        disabled={pending}
        onClick={flip}
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors",
          "before:absolute before:-inset-2 before:content-['']",
          on ? "border-brand bg-brand" : "border-line-strong bg-surface-alt",
          pending && "opacity-60",
        )}
      >
        <span
          aria-hidden
          className={cn("size-5 rounded-full bg-white shadow transition-transform", on ? "translate-x-6" : "translate-x-1")}
        />
      </button>
      {failed && (
        <span role="alert" className="text-small font-semibold text-danger">
          {courseBuilder.list.toggleFailed}
        </span>
      )}
    </span>
  );
}
