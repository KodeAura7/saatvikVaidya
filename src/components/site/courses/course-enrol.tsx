"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { addCourseToCartAction, type CartActionResult } from "@/app/(site)/cart/actions";
import { FormAlert } from "@/components/site/auth/form-alert";
import { courses as copy } from "@/content/courses";
import { cn } from "@/lib/cn";

const text = copy.page;

/**
 * "Enrol": puts a seat on the course in the cart; the buyer then checks out
 * and pays like any order. The server checks the course is on sale and that
 * the buyer isn't enrolled already.
 */
export function CourseEnrol({
  courseId,
  title,
  inCart,
  className,
}: {
  courseId: number;
  title: string;
  inCart: boolean;
  className?: string;
}) {
  const [result, setResult] = useState<CartActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const added = inCart || result?.ok === true;

  const add = () =>
    startTransition(async () => {
      setResult(await addCourseToCartAction({ courseId }));
    });

  return (
    <div className={cn("ac-action-stack", className)}>
      {added ? (
        <Link href="/cart" className="ac-btn ac-primary">
          <span className="sv-side-label">{text.goToCart}</span>
        </Link>
      ) : (
        <button
          type="button"
          className="ac-btn ac-primary"
          disabled={pending}
          onClick={add}
          aria-label={`${text.enrol}: ${title}`}
        >
          <span className="sv-side-label">{text.enrol}</span>
        </button>
      )}
      <div aria-live="polite">
        {added && (
          <p>
            <CircleCheck aria-hidden className="ac-icon" style={{ display: "inline", width: 16, height: 16, marginRight: 6 }} />
            {result?.ok ? text.addedLine(title) : text.inCart}
          </p>
        )}
      </div>
      {result && !result.ok && <FormAlert>{result.message}</FormAlert>}
    </div>
  );
}
