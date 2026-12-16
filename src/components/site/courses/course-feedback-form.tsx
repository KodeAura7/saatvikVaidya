"use client";

import { useActionState, useId, useState } from "react";
import { saveCourseFeedbackAction } from "@/app/(site)/courses/feedback-actions";
import { FormAlert } from "@/components/site/auth/form-alert";
import { learning } from "@/content/learning";
import { feedbackLimits } from "@/lib/learning";
import { idleForm } from "@/server/admin/form";

const text = learning.feedbackForm;
const ratings = [5, 4, 3, 2, 1] as const;

/** Rating and note on one enrolled course; saving again replaces it. */
export function CourseFeedbackForm({
  courseId,
  initial,
}: {
  courseId: number;
  initial: { rating: number; comment: string } | null;
}) {
  const [state, action, pending] = useActionState(saveCourseFeedbackAction, idleForm);
  const id = useId();
  const errors = state.fieldErrors ?? {};
  // Controlled, so a failed save (React resets the form after an action) keeps what was typed.
  const [rating, setRating] = useState(String(initial?.rating ?? 5));
  const [comment, setComment] = useState(initial?.comment ?? "");

  return (
    <form action={action} className="ac-feedback-form" noValidate>
      <input type="hidden" name="courseId" value={courseId} />
      <label className="ac-field" htmlFor={`${id}-rating`}>
        <span>{text.rating}</span>
        <select
          id={`${id}-rating`}
          name="rating"
          value={rating}
          onChange={(e) => setRating(e.target.value)}
          aria-invalid={errors.rating ? true : undefined}
          aria-describedby={errors.rating ? `${id}-rating-error` : undefined}
        >
          {ratings.map((n) => (
            <option key={n} value={n}>
              {text.ratingOption(n)}
            </option>
          ))}
        </select>
      </label>
      {errors.rating && (
        <p id={`${id}-rating-error`} className="ac-field-error">
          {errors.rating}
        </p>
      )}
      <label className="ac-field" htmlFor={`${id}-comment`}>
        <span>{text.comment}</span>
        <textarea
          id={`${id}-comment`}
          name="comment"
          rows={4}
          maxLength={feedbackLimits.commentMax}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          aria-invalid={errors.comment ? true : undefined}
          aria-describedby={`${id}-comment-help${errors.comment ? ` ${id}-comment-error` : ""}`}
        />
      </label>
      <p id={`${id}-comment-help`} className="ac-field-help">
        {text.commentHelp}
      </p>
      {errors.comment && (
        <p id={`${id}-comment-error`} className="ac-field-error">
          {errors.comment}
        </p>
      )}
      <button type="submit" className="ac-btn ac-primary" disabled={pending}>
        {text.submit}
      </button>
      <div aria-live="polite">
        {state.status === "success" && <FormAlert tone="success">{state.message}</FormAlert>}
        {state.status === "error" && !errors.rating && !errors.comment && <FormAlert>{state.message}</FormAlert>}
      </div>
    </form>
  );
}
