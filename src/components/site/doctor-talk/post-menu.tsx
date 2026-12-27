"use client";

import { useActionState, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import {
  commentsClosedAction,
  deleteThreadAction,
  hideThreadAction,
  reportReplyAction,
  reportThreadAction,
} from "@/app/(site)/doctor-talk/actions";
import { Modal, ModalContent, ModalTrigger } from "@/components/ui/modal";
import { threads as copy } from "@/content/threads";
import { reportContextMax, reportReasons } from "@/lib/threads";
import { idleForm } from "@/server/admin/form";

type Step = "menu" | "report" | "delete";

/**
 * The "…" button on a talk: Hide from my feed, Report post and, for the
 * author or an admin, Delete. Each choice is a real form post; the server
 * checks who may do what.
 */
export function PostMenu({
  threadId,
  canDelete,
  ownPost,
  commentsClosed = false,
  canCloseComments = false,
  fromDetail = false,
}: {
  threadId: number;
  canDelete: boolean;
  /** Comments on this post are closed now. */
  commentsClosed?: boolean;
  /** The viewer wrote this post, so may close and reopen its comments. */
  canCloseComments?: boolean;
  /** The viewer wrote this post (shows "Delete my post", else "Delete post"). */
  ownPost: boolean;
  fromDetail?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("menu");
  const [report, reportAction, pending] = useActionState(reportThreadAction, idleForm);
  const from = fromDetail ? <input type="hidden" name="from" value="detail" /> : null;

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setStep("menu");
      }}
    >
      <ModalTrigger asChild>
        <button type="button" className="ds-menu" aria-label={copy.menu.open}>
          <MoreHorizontal aria-hidden className="size-5" />
        </button>
      </ModalTrigger>
      <ModalContent
        title={
          step === "report"
            ? copy.menu.reportTitle
            : step === "delete"
              ? copy.menu.deleteTitle
              : copy.menu.title
        }
      >
        {step === "menu" && (
          <div>
            <form action={hideThreadAction}>
              <input type="hidden" name="threadId" value={threadId} />
              {from}
              <button type="submit" className="ds-menubtn">
                {copy.menu.hide}
              </button>
            </form>
            {canCloseComments && (
              <form action={commentsClosedAction}>
                <input type="hidden" name="threadId" value={threadId} />
                <input type="hidden" name="intent" value={commentsClosed ? "open" : "close"} />
                <button type="submit" className="ds-menubtn">
                  {commentsClosed ? copy.comments.reopen : copy.comments.close}
                </button>
              </form>
            )}
            <button type="button" className="ds-menubtn" onClick={() => setStep("report")}>
              {copy.menu.report}
            </button>
            {canDelete && (
              <button type="button" className="ds-menubtn" onClick={() => setStep("delete")}>
                {ownPost ? copy.menu.deletePost : copy.menu.deleteAnyPost}
              </button>
            )}
          </div>
        )}
        {step === "report" &&
          (report.status === "success" ? (
            <p role="status">{report.message}</p>
          ) : (
            <form action={reportAction} className="grid gap-3">
              <input type="hidden" name="threadId" value={threadId} />
              <label className="grid gap-1 text-small font-bold">
                {copy.menu.reason}
                <select
                  name="reason"
                  className="min-h-11 rounded-md border border-line bg-surface px-3"
                >
                  {reportReasons.map((reason) => (
                    <option key={reason}>{reason}</option>
                  ))}
                </select>
              </label>
              <ReportContextField />
              {report.status === "error" && (
                <p role="alert" className="text-small text-danger">
                  {report.message}
                </p>
              )}
              <button type="submit" disabled={pending} className="ds-primary">
                {copy.menu.send}
              </button>
            </form>
          ))}
        {step === "delete" && (
          <form action={deleteThreadAction} className="grid gap-3">
            <input type="hidden" name="threadId" value={threadId} />
            {from}
            <p>{copy.menu.deleteNote}</p>
            <button type="submit" className="ds-primary">
              {copy.menu.deleteConfirm}
            </button>
          </form>
        )}
      </ModalContent>
    </Modal>
  );
}

/** The optional note on a report: only the reviewers see it. */
function ReportContextField() {
  return (
    <label className="grid gap-1 text-small font-bold">
      {copy.reportContext.label}
      <textarea
        name="context"
        rows={3}
        maxLength={reportContextMax}
        placeholder={copy.reportContext.placeholder}
        className="rounded-md border border-line bg-surface px-3 py-2 font-normal"
      />
      <span className="text-xs font-normal text-muted">{copy.reportContext.hint}</span>
    </label>
  );
}

/**
 * The small "Report" button under a reply: opens a window to choose a reason
 * and send it to the moderators. Any signed-in member may report.
 */
export function ReportReplyButton({
  replyId,
  authorName,
}: {
  replyId: number;
  authorName: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(reportReplyAction, idleForm);
  return (
    <Modal open={open} onOpenChange={setOpen}>
      <ModalTrigger asChild>
        <button
          type="button"
          aria-label={copy.replyReport.openFor(authorName)}
          className="inline-flex min-h-11 cursor-pointer items-center rounded-md px-1 text-xs font-extrabold text-muted hover:text-brand"
        >
          {copy.replyReport.open}
        </button>
      </ModalTrigger>
      <ModalContent title={copy.replyReport.title}>
        {state.status === "success" ? (
          <p role="status">{state.message}</p>
        ) : (
          <form action={action} className="grid gap-3">
            <input type="hidden" name="replyId" value={replyId} />
            <label className="grid gap-1 text-small font-bold">
              {copy.replyReport.reason}
              <select
                name="reason"
                className="min-h-11 rounded-md border border-line bg-surface px-3"
              >
                {reportReasons.map((reason) => (
                  <option key={reason}>{reason}</option>
                ))}
              </select>
            </label>
            <ReportContextField />
            {state.status === "error" && (
              <p role="alert" className="text-small text-danger">
                {state.message}
              </p>
            )}
            <button type="submit" disabled={pending} className="ds-primary">
              {copy.replyReport.send}
            </button>
          </form>
        )}
      </ModalContent>
    </Modal>
  );
}
