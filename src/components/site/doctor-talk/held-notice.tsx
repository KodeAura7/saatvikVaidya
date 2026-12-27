"use client";

import { useActionState } from "react";
import {
  appealThreadAction,
  editHeldAction,
  withdrawThreadAction,
} from "@/app/(site)/doctor-talk/actions";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { moderationLimits, threadLimits, type HeldView } from "@/lib/threads";
import { threads as copy } from "@/content/threads";
import { idleForm } from "@/server/admin/form";

const textareaClasses = `${inputClasses} h-auto min-h-28 resize-y py-3`;

/**
 * Shown above a post that is not published, to its author and to reviewers:
 * the state and the reviewer's reason. The author gets "Edit Post" (send it
 * back for review), "Withdraw Post" and, once, an appeal of "Not published".
 * Everyone else never sees a held post at all.
 */
export function HeldNotice({
  threadId,
  title,
  body,
  held,
  isAuthor,
}: {
  threadId: number;
  title: string;
  body: string;
  held: HeldView;
  isAuthor: boolean;
}) {
  const [edit, editAction, editing] = useActionState(editHeldAction, idleForm);
  const [appeal, appealAction, appealing] = useActionState(appealThreadAction, idleForm);
  const canEdit = held.status === "under_review" || held.status === "changes_needed";
  return (
    <section
      aria-labelledby="held-title"
      className="mb-4 grid gap-3 rounded-lg border border-gold bg-gold-soft p-4 text-small text-gold-ink"
    >
      <div>
        <h2 id="held-title" className="font-bold">
          {copy.held.status[held.status]}
        </h2>
        <p className="mt-0.5">{held.reason ?? copy.held.noReason}</p>
        <p className="mt-0.5">{copy.held.explain[held.status]}</p>
      </div>
      {isAuthor && canEdit && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 font-bold">{copy.held.edit}</summary>
          {edit.status === "success" ? (
            <p role="status" className="mt-2">
              {copy.held.resubmit}
            </p>
          ) : (
            <form action={editAction} className="mt-2 grid gap-3">
              <input type="hidden" name="threadId" value={threadId} />
              <p>{copy.held.editHint}</p>
              <label className="grid gap-1 font-bold">
                {copy.modal.heading}
                <input
                  name="title"
                  required
                  minLength={3}
                  maxLength={threadLimits.title}
                  defaultValue={edit.values?.title ?? title}
                  className={inputClasses}
                />
              </label>
              <label className="grid gap-1 font-bold">
                {copy.composer.prompt}
                <textarea
                  name="body"
                  required
                  minLength={10}
                  rows={5}
                  maxLength={threadLimits.body}
                  defaultValue={edit.values?.body ?? body}
                  className={textareaClasses}
                />
              </label>
              {edit.status === "error" && (
                <p role="alert" className="text-danger">
                  {edit.fieldErrors?.title ?? edit.fieldErrors?.body ?? edit.message}
                </p>
              )}
              <Button type="submit" loading={editing} className="justify-self-start">
                {copy.held.resubmit}
              </Button>
            </form>
          )}
        </details>
      )}
      {isAuthor && held.status === "not_published" && (
        held.canAppeal ? (
          appeal.status === "success" ? (
            <p role="status">{appeal.message}</p>
          ) : (
            <details>
              <summary className="min-h-11 cursor-pointer py-2.5 font-bold">{copy.held.appeal}</summary>
              <form action={appealAction} className="mt-2 grid gap-3">
                <input type="hidden" name="threadId" value={threadId} />
                <label className="grid gap-1 font-bold">
                  {copy.held.appealLabel}
                  <textarea
                    name="appeal"
                    required
                    minLength={10}
                    rows={4}
                    maxLength={moderationLimits.appeal}
                    defaultValue={appeal.values?.appeal}
                    className={textareaClasses}
                  />
                </label>
                {appeal.status === "error" && (
                  <p role="alert" className="text-danger">
                    {appeal.message}
                  </p>
                )}
                <Button type="submit" loading={appealing} className="justify-self-start">
                  {copy.held.appealSend}
                </Button>
              </form>
            </details>
          )
        ) : (
          held.appealed && <p>{copy.held.appealUsed}</p>
        )
      )}
      {isAuthor && held.status !== "withdrawn" && (
        <form action={withdrawThreadAction}>
          <input type="hidden" name="threadId" value={threadId} />
          <Button type="submit" variant="secondary" size="sm">
            {copy.held.withdraw}
          </Button>
        </form>
      )}
    </section>
  );
}
