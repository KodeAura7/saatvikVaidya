"use client";

import {
  createContext,
  useActionState,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { idleForm } from "@/server/admin/form";
import { browserDraftStorage, clearDraft, loadDraft, saveDraft } from "@/lib/draft-storage";
import {
  replyMediaUpload,
  threadImageUpload,
  threadLimits,
  threadVideoUpload,
} from "@/lib/threads";
import { useViewer } from "./viewer-context";
import { threads as copy } from "@/content/threads";
import { replyAction } from "@/app/(site)/doctor-talk/actions";

const textareaClasses = `${inputClasses} h-auto min-h-28 resize-y py-3`;
const mediaAccept = [...Object.keys(threadImageUpload.types), ...Object.keys(threadVideoUpload.types)].join(",");

/** The first problem with the chosen attachments (shown at once; the server checks again), or null. */
function mediaProblem(files: File[]): string | null {
  const videos = files.filter((file) => file.type in threadVideoUpload.types);
  const images = files.filter((file) => file.type in threadImageUpload.types);
  if (videos.length + images.length !== files.length) {
    return files.some((file) => file.type.startsWith("video/")) ? copy.errors.videoType : copy.errors.imageType;
  }
  if (videos.length > replyMediaUpload.maxVideos || images.length > replyMediaUpload.maxPhotos || (videos.length > 0 && images.length > 0)) {
    return copy.errors.replyMediaCount;
  }
  if (videos.some((file) => file.size > threadVideoUpload.maxBytes)) return copy.errors.videoTooLarge;
  if (images.some((file) => file.size > threadImageUpload.maxBytes)) return copy.errors.imageTooLarge;
  return null;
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
  const [state, dispatch, textPending] = useActionState(replyAction, idleForm);
  const { canAttach } = useViewer();
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const pending = textPending || uploading;
  const fileId = useId();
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
  // Replies with photos or a video go to the reply route (files can't ride a plain action).
  const sendWithMedia = async (formData: FormData) => {
    const problem = mediaProblem(files);
    if (problem) {
      setMediaError(problem);
      return;
    }
    setUploading(true);
    setMediaError(null);
    try {
      const data = new FormData();
      data.set("body", String(formData.get("body") ?? ""));
      const parentId = formData.get("parentId");
      if (parentId) data.set("parentId", String(parentId));
      for (const file of files) data.append("media", file);
      const response = await fetch(`/api/threads/${threadId}/replies`, { method: "POST", body: data });
      const result = (await response.json().catch(() => null)) as
        | { ok?: boolean; message?: string; fieldErrors?: Record<string, string> }
        | null;
      if (!response.ok || !result?.ok) {
        setMediaError(result?.fieldErrors?.media ?? result?.fieldErrors?.body ?? result?.message ?? copy.errors.generic);
        return;
      }
      clearDraft(browserDraftStorage(), draftKey);
      formRef.current?.reset();
      setFiles([]);
      router.refresh();
      onPosted?.();
      onDone?.();
    } catch {
      setMediaError(copy.errors.network);
    } finally {
      setUploading(false);
    }
  };
  // A reply to a comment opens focused, with the cursor after any "@name".
  const isAnswer = Boolean(parent);
  useEffect(() => {
    const text = textRef.current;
    if (!isAnswer || !text) return;
    text.focus();
    text.setSelectionRange(text.value.length, text.value.length);
  }, [isAnswer]);
  const error =
    mediaError ??
    state.fieldErrors?.body ??
    (state.status === "error" ? state.message : undefined);
  return (
    <form
      ref={formRef}
      action={(formData) => (files.length > 0 ? sendWithMedia(formData) : dispatch(formData))}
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
        {canAttach && (
          <div className="grid gap-1.5">
            <label
              htmlFor={fileId}
              className="inline-flex min-h-11 w-fit cursor-pointer items-center gap-1.5 rounded-md px-1 text-xs font-extrabold text-muted hover:text-brand"
            >
              <Paperclip aria-hidden className="size-4" />
              {copy.media.replyAttach}
            </label>
            <input
              id={fileId}
              type="file"
              accept={mediaAccept}
              multiple
              className="sr-only"
              data-testid="reply-media-input"
              onChange={(event) => {
                // Copy now: the input is cleared right after, which empties a live FileList.
                const chosen = Array.from(event.target.files ?? []);
                setFiles((current) => [...current, ...chosen]);
                setMediaError(null);
                event.target.value = "";
              }}
            />
            {files.length > 0 && <ReplyPreviews files={files} onRemove={(index) => setFiles((current) => current.filter((_, i) => i !== index))} />}
            {!compact && <p className="text-xs text-muted">{copy.media.replyHint}</p>}
          </div>
        )}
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
          {uploading ? copy.media.uploading : pending ? copy.reply.posting : copy.reply.submit}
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

/** Previews of the photos or video chosen for a reply, each with a remove button. */
function ReplyPreviews({ files, onRemove }: { files: File[]; onRemove: (index: number) => void }) {
  const urls = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => urls.forEach((url) => URL.revokeObjectURL(url)), [urls]);
  return (
    <ul className="flex flex-wrap gap-2" data-testid="reply-previews">
      {files.map((file, index) => (
        <li key={`${file.name}-${index}`} className="relative">
          {file.type.startsWith("video/") ? (
            <video
              src={urls[index]}
              muted
              playsInline
              preload="metadata"
              aria-label={copy.media.replyPreview(index + 1)}
              className="h-24 w-32 rounded-md bg-ink object-cover"
            />
          ) : (
            // A local preview of the chosen file, so next/image doesn't apply.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={urls[index]}
              alt={copy.media.replyPreview(index + 1)}
              className="h-24 w-24 rounded-md border border-line object-cover"
            />
          )}
          <button
            type="button"
            onClick={() => onRemove(index)}
            aria-label={copy.media.replyRemove(index + 1)}
            className="absolute -top-2 -right-2 grid size-7 cursor-pointer place-items-center rounded-full bg-ink text-surface"
          >
            <X aria-hidden className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
