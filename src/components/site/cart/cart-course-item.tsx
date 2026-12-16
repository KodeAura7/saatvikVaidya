"use client";

import { useTransition } from "react";
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { removeCourseFromCartAction } from "@/app/(site)/cart/actions";
import { useToast } from "@/components/ui/toast";
import { cart as copy } from "@/content/cart";
import { courses as coursesCopy } from "@/content/courses";
import { courseHref } from "@/lib/courses";
import { formatPaise } from "@/lib/format";
import type { CartCourseLine } from "@/server/cart/cart";

const text = coursesCopy.cartLine;

/** A course seat in the cart: one each, nothing to deliver; remove only. */
export function CartCourseItem({ line }: { line: CartCourseLine }) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const issueId = `cart-course-issue-${line.courseId}`;

  const remove = () =>
    startTransition(async () => {
      const result = await removeCourseFromCartAction({ courseId: line.courseId });
      if (result.ok) toast({ title: copy.removed, description: line.title });
      else toast({ tone: "error", title: result.message });
    });

  return (
    <li>
      <span aria-hidden className="svs-art svs-tone-tabs">
        <GraduationCap width={28} height={28} />
      </span>
      <div aria-busy={pending || undefined}>
        <small>{text.kind}</small>
        <h3>
          <Link href={courseHref(line.key)}>{line.title}</Link>
        </h3>
        {line.instructor && <p>{text.by(line.instructor)}</p>}
        <p>{text.note}</p>
        {!line.issue && <span className="svs-cartlineprice">{formatPaise(line.lineTotalPaise)}</span>}
        <button
          type="button"
          className="svs-remove"
          disabled={pending}
          aria-label={text.removeLabel(line.title)}
          aria-describedby={line.issue ? issueId : undefined}
          onClick={remove}
        >
          {copy.line.remove}
        </button>
        {line.issue && (
          <p id={issueId} className="svs-note" role="alert">
            {line.issue.kind === "enrolled" ? text.enrolled : text.unavailable}
          </p>
        )}
      </div>
    </li>
  );
}
