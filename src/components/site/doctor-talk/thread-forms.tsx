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
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { idleForm } from "@/server/admin/form";
import {
  linkMaxLength,
  pollLimits,
  threadImageUpload,
  threadLimits,
  videoEmbed,
  type ThreadCapabilities,
  type ThreadCategoryView,
} from "@/lib/threads";
import { threads as copy } from "@/content/threads";
import { DsPeople, DsPhoto, DsPoll, DsVideo, VerifiedBadge } from "./ds-icons";
import { replyAction } from "@/app/(site)/doctor-talk/actions";

const textareaClasses = `${inputClasses} h-auto min-h-28 resize-y py-3`;
const imageAccept = Object.keys(threadImageUpload.types).join(",");

/** What the doctor is posting; each mode asks only for what it needs. */
type ComposeMode = "text" | "photo" | "video" | "poll";

/** How many poll boxes the modal shows (the first two are needed). */
const pollBoxes = 4;

/** A field's error line under it, linked to the field by id. */
function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <span id={id} role="alert" className="ds-error">
      {message}
    </span>
  );
}

/**
 * The Dr. Talk composer in the client's v10 look: a "What's on your mind?"
 * box with Photo, Video link and Poll buttons. Each opens a "Create a post"
 * modal that asks for a heading, the details and a topic, plus only what
 * that kind of post needs (an image, a Facebook or YouTube link, or poll
 * options). After publishing, the modal closes and the new talk shows at
 * the top of the feed. `categories` are the active topics, in admin order.
 */
export function ThreadComposer({
  categories,
  authorName,
  capabilities,
}: {
  categories: ThreadCategoryView[];
  authorName: string;
  /** Only the tools this member may use are shown (the server checks again). */
  capabilities: ThreadCapabilities;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [mode, setMode] = useState<ComposeMode | null>(null);
  // A new key each time the modal opens, so it starts empty.
  const [formKey, setFormKey] = useState(0);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const ids = useId();
  const defaultTopic =
    categories.find((category) => category.key === "general")?.id ?? categories[0]?.id;

  const open = (next: ComposeMode) => {
    setMode(next);
    setErrors({});
    setFormError(null);
    setFormKey((key) => key + 1);
  };

  // Show the modal once the chosen mode has rendered into it.
  useEffect(() => {
    const element = dialog.current;
    if (mode && element && !element.open) element.showModal();
  }, [mode, formKey]);

  const close = () => dialog.current?.close();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const found: Record<string, string> = {};
    if (mode === "photo") {
      const files = data.getAll("images").filter((file): file is File => file instanceof File && file.size > 0);
      if (files.length === 0) found.images = copy.errors.imageMissing;
      else if (files.length > threadImageUpload.maxCount) found.images = copy.errors.imageCount;
      else if (files.some((file) => !(file.type in threadImageUpload.types))) found.images = copy.errors.imageType;
      else if (files.some((file) => file.size > threadImageUpload.maxBytes)) found.images = copy.errors.imageTooLarge;
    }
    if (mode === "video" && !videoEmbed(String(data.get("link") ?? "").trim()))
      found.link = copy.errors.videoLink;
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    setErrors({});
    setFormError(null);
    setPending(true);
    try {
      const response = await fetch("/api/threads", { method: "POST", body: data });
      const result = (await response.json().catch(() => null)) as {
        ok?: boolean;
        id?: number;
        message?: string;
        fieldErrors?: Record<string, string>;
      } | null;
      if (response.ok && result?.ok && result.id) {
        close();
        router.refresh();
      } else {
        setErrors(result?.fieldErrors ?? {});
        if (!result?.fieldErrors) setFormError(result?.message ?? copy.errors.generic);
      }
    } catch {
      setFormError(copy.errors.network);
    }
    setPending(false);
  };

  const field = (name: string) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${ids}-${name}` : undefined,
  });

  return (
    <section aria-label={copy.ask} className="ds-compose ds-panel">
      <div className="ds-compose-main">
        <span className="ds-avatar" title={authorName}>
          <DsPeople />
        </span>
        <div className="ds-compose-inner">
          <div className="ds-mini">
            <b>{copy.composer.label}</b>
          </div>
          <button
            type="button"
            className="ds-prompt"
            aria-haspopup="dialog"
            onClick={() => open("text")}
          >
            {copy.composer.prompt}
          </button>
        </div>
      </div>
      {(capabilities.media || capabilities.poll) && (
        <div className="ds-compose-actions">
          {capabilities.media && (
            <>
              <button
                type="button"
                className="ds-mode ds-mode-image"
                aria-haspopup="dialog"
                aria-label={copy.composer.photo}
                onClick={() => open("photo")}
              >
                <DsPhoto />
                {copy.composer.photoShort}
              </button>
              <button
                type="button"
                className="ds-mode ds-mode-video"
                aria-haspopup="dialog"
                aria-label={copy.composer.addLink}
                onClick={() => open("video")}
              >
                <DsVideo />
                {copy.composer.linkShort}
              </button>
            </>
          )}
          {capabilities.poll && (
            <button
              type="button"
              className="ds-mode ds-mode-poll"
              aria-haspopup="dialog"
              aria-label={copy.poll.add}
              onClick={() => open("poll")}
            >
              <DsPoll />
              {copy.composer.pollShort}
            </button>
          )}
        </div>
      )}

      <dialog
        ref={dialog}
        className="ds-dialog"
        aria-labelledby={`${ids}-heading`}
        onClose={() => setMode(null)}
      >
        {mode && (
          <>
            <div className="ds-modalhead">
              <h2 id={`${ids}-heading`}>{copy.modal.title}</h2>
              <button type="button" className="ds-x" aria-label={copy.modal.close} onClick={close}>
                <X aria-hidden className="size-4" />
              </button>
            </div>
            <form key={formKey} ref={form} onSubmit={submit}>
              <div className="ds-by ds-modal-author">
                <span className="ds-avatar" aria-hidden>
                  {initials(authorName)}
                </span>
                <b>
                  {authorName}
                  <VerifiedBadge label={copy.doctorBadge} />
                </b>
              </div>
              <label>
                {copy.modal.heading}
                <input
                  name="title"
                  required
                  minLength={3}
                  maxLength={threadLimits.title}
                  autoFocus
                  {...field("title")}
                />
                <FieldError id={`${ids}-title`} message={errors.title} />
              </label>
              <label>
                {copy.composer.prompt}
                <textarea
                  name="body"
                  required
                  minLength={10}
                  rows={3}
                  maxLength={threadLimits.body}
                  {...field("body")}
                />
                <FieldError id={`${ids}-body`} message={errors.body} />
              </label>
              <label>
                {copy.v3.topic}
                <select name="categoryId" required defaultValue={defaultTopic} {...field("categoryId")}>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <FieldError id={`${ids}-categoryId`} message={errors.categoryId} />
              </label>
              {mode === "photo" && (
                <label>
                  {copy.modal.chooseImage}
                  <input
                    name="images"
                    type="file"
                    accept={imageAccept}
                    multiple
                    required
                    {...field("images")}
                  />
                  <FieldError id={`${ids}-images`} message={errors.images} />
                </label>
              )}
              {mode === "video" && (
                <label>
                  {copy.modal.videoLink}
                  <input
                    name="link"
                    type="url"
                    inputMode="url"
                    required
                    maxLength={linkMaxLength}
                    placeholder="https://…"
                    {...field("link")}
                  />
                  <FieldError id={`${ids}-link`} message={errors.link} />
                </label>
              )}
              {mode === "poll" && (
                <fieldset aria-describedby={errors.pollOptions ? `${ids}-pollOptions` : undefined}>
                  <legend>{copy.modal.pollOptions}</legend>
                  <input type="hidden" name="poll" value="on" />
                  {Array.from({ length: pollBoxes }, (_, i) => (
                    <input
                      key={i}
                      name={`pollOption${i + 1}`}
                      aria-label={copy.modal.option(i + 1)}
                      placeholder={copy.modal.option(i + 1)}
                      maxLength={pollLimits.option}
                      required={i < pollLimits.min}
                    />
                  ))}
                  <FieldError id={`${ids}-pollOptions`} message={errors.pollOptions} />
                </fieldset>
              )}
              <small>{copy.modal.privacy}</small>
              {formError && (
                <p role="alert" className="ds-error">
                  {formError}
                </p>
              )}
              <button type="submit" className="ds-primary" disabled={pending}>
                {pending ? copy.form.posting : copy.modal.publish}
              </button>
            </form>
          </>
        )}
      </dialog>
    </section>
  );
}

/** "Dr. Abhishek Kumar" → "AK" for the avatar circle. */
function initials(name: string): string {
  return name
    .replace(/\b(dr|ayurvedacharya|vaidya)\.?\s/gi, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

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
  useEffect(() => {
    if (state.status !== "success") return;
    formRef.current?.reset();
    onPosted?.();
    onDone?.();
  }, [state, onDone, onPosted]);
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
