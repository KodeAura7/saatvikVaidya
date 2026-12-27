"use client";

import {
  createContext,
  useActionState,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { idleForm } from "@/server/admin/form";
import { browserDraftStorage, clearDraft, loadDraft, saveDraft } from "@/lib/draft-storage";
import { threadLimits } from "@/lib/threads";
import { threads as copy } from "@/content/threads";
import { replyAction } from "@/app/(site)/doctor-talk/actions";

const textareaClasses = `${inputClasses} h-auto min-h-28 resize-y py-3`;

type ReplyFormProps = {
  threadId: number;
  /** The reply being answered; absent for a reply to the thread itself. */
  parent?: { id: number; authorName: string };
  /** Text to start with, such as "@Dr Name " when answering a nested reply. */
  initialText?: string;
  /** Called after the reply is saved, and by the Cancel button (shown only when set). */
  onDone?: () => void;
  /** Called after the reply is saved (the replies sheet reloads its list). */
  onPosted?: () => void;
  /** A slim box with the button beside it, for the foot of the replies sheet. */
  compact?: boolean;
};

export function ReplyForm({
  threadId,
  parent,
  initialText,
  onDone,
  onPosted,
  compact = false,
}: ReplyFormProps) {
  const [state, action, pending] = useActionState(replyAction, idleForm);
  const formRef = useRef<HTMLFormElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const bodyId = useId();
  // An unsent reply survives a sign-in round trip: it is kept (this tab only)
  // while typing, put back when the form opens empty, and cleared once sent.
  const draftKey = `talk-reply:${threadId}:${parent?.id ?? 0}`;
  useEffect(() => {
    const text = textRef.current;
    if (!text || text.value !== "" || initialText) return;
    const draft = loadDraft(browserDraftStorage(), draftKey);
    if (draft) text.value = draft.slice(0, threadLimits.reply);
  }, [draftKey, initialText]);
  useEffect(() => {
    if (state.status !== "success") return;
    clearDraft(browserDraftStorage(), draftKey);
    formRef.current?.reset();
    onPosted?.();
    onDone?.();
  }, [state, onDone, onPosted, draftKey]);
  // A reply to a comment opens focused, with the cursor after any "@name".
  const isAnswer = Boolean(parent);
  useEffect(() => {
    const text = textRef.current;
    if (!isAnswer || !text) return;
    text.focus();
    text.setSelectionRange(text.value.length, text.value.length);
  }, [isAnswer]);
  const error =
    state.fieldErrors?.body ??
    (state.status === "error" ? state.message : undefined);
  return (
    <form
      ref={formRef}
      action={action}
      className={compact ? "flex items-end gap-2.5" : "grid gap-3"}
    >
      <input type="hidden" name="threadId" value={threadId} />
      {parent && <input type="hidden" name="parentId" value={parent.id} />}
      <div className={compact ? "grid min-w-0 flex-1 gap-1.5" : "grid gap-1.5"}>
        <label
          htmlFor={bodyId}
          className={
            parent || compact ? "sr-only" : "text-xs font-extrabold text-ink"
          }
        >
          {parent
            ? copy.reply.replyToLabel(parent.authorName)
            : copy.reply.label}
        </label>
        <textarea
          ref={textRef}
          id={bodyId}
          name="body"
          rows={compact ? 1 : parent ? 2 : 3}
          required
          maxLength={threadLimits.reply}
          onChange={(event) => saveDraft(browserDraftStorage(), draftKey, event.target.value)}
          defaultValue={
            state.status === "error" ? state.values?.body : initialText
          }
          placeholder={
            parent ? copy.reply.replyToPlaceholder : copy.reply.placeholder
          }
          aria-invalid={error ? true : undefined}
          className={
            compact
              ? `${inputClasses} h-auto max-h-32 min-h-11 resize-none py-2.5`
              : parent
                ? `${inputClasses} h-auto min-h-20 resize-y py-2.5`
                : textareaClasses
          }
        />
        {error && (
          <p role="alert" className="text-xs font-bold text-danger">
            {error}
          </p>
        )}
      </div>
      <div className={compact ? "shrink-0" : "flex flex-wrap gap-2.5"}>
        <Button
          type="submit"
          size={parent || compact ? "sm" : "md"}
          loading={pending}
        >
          {pending ? copy.reply.posting : copy.reply.submit}
        </Button>
        {onDone && (
          <Button
            variant="secondary"
            size={parent ? "sm" : "md"}
            onClick={onDone}
          >
            {copy.reply.cancel}
          </Button>
        )}
      </div>
    </form>
  );
}

type ReplyTarget = { mention: string | null };
const ReplyGroupContext = createContext<((target: ReplyTarget) => void) | null>(
  null,
);

/**
 * One top-level reply with the replies under it. Any "Reply" button inside
 * (see ReplyToButton) opens a single form at the bottom of the group, so a
 * conversation under a comment stays together, as on Facebook or Instagram.
 */
export function ReplyGroup({
  threadId,
  parent,
  onPosted,
  children,
}: {
  threadId: number;
  parent: { id: number; authorName: string };
  onPosted?: () => void;
  children: ReactNode;
}) {
  const [target, setTarget] = useState<ReplyTarget | null>(null);
  // A new key each time the form opens, so its starting text is fresh.
  const [formKey, setFormKey] = useState(0);
  const open = useCallback((next: ReplyTarget) => {
    setTarget(next);
    setFormKey((key) => key + 1);
  }, []);
  const close = useCallback(() => setTarget(null), []);
  return (
    <ReplyGroupContext.Provider value={open}>
      {children}
      {target && (
        <div className="mt-3 ml-10.5 max-sm:ml-0">
          <ReplyForm
            key={formKey}
            threadId={threadId}
            parent={parent}
            initialText={
              target.mention ? copy.reply.mention(target.mention) : undefined
            }
            onDone={close}
            onPosted={onPosted}
          />
        </div>
      )}
    </ReplyGroupContext.Provider>
  );
}

/**
 * The small "Reply" link under a reply. On a nested reply, `mention` starts
 * the answer with "@name" so it is clear who is being answered.
 */
export function ReplyToButton({
  authorName,
  mention,
}: {
  authorName: string;
  mention?: boolean;
}) {
  const open = useContext(ReplyGroupContext);
  if (!open) return null;
  return (
    <button
      type="button"
      onClick={() => open({ mention: mention ? authorName : null })}
      aria-label={copy.reply.replyTo(authorName)}
      className="inline-flex min-h-11 cursor-pointer items-center rounded-md px-1 text-xs font-extrabold text-muted hover:text-brand"
    >
      {copy.reply.submit}
    </button>
  );
}
