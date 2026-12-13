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
  type ClipboardEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Link2, ListChecks, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { inputClasses } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { idleForm } from "@/server/admin/form";
import {
  linkMaxLength,
  pollLimits,
  threadImageUpload,
  threadLimits,
  type ThreadCategoryView,
} from "@/lib/threads";
import { threads as copy } from "@/content/threads";
import { DsPeople, DsPhoto, DsPoll, DsVideo } from "./ds-icons";
import { replyAction } from "@/app/(site)/doctor-talk/actions";

const textareaClasses = `${inputClasses} h-auto min-h-28 resize-y py-3`;
const imageAccept = Object.keys(threadImageUpload.types).join(",");
const imagesHint = copy.form.imagesHint(
  threadImageUpload.maxCount,
  threadImageUpload.maxBytes,
);

type ChosenImage = { file: File; url: string };

/** The errors with the images message set, or cleared when `message` is undefined. */
function imagesError(
  errors: Record<string, string>,
  message: string | undefined,
): Record<string, string> {
  const next = { ...errors };
  if (message) next.images = message;
  else delete next.images;
  return next;
}

/**
 * The Dr. Talk composer, shaped like a social feed's "What's on your mind?"
 * box: the doctor's avatar, a prompt that opens the new-thread form in place,
 * and Photo and Poll buttons beside it. `categories` are the active Dr. Talk
 * categories, in admin order; `authorName` is the signed-in doctor.
 */
export function ThreadComposer({
  categories,
  authorName,
}: {
  categories: ThreadCategoryView[];
  authorName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pollOpen, setPollOpen] = useState(false);
  // A link replaces images: its thumbnail is the talk's picture.
  const [linkOpen, setLinkOpen] = useState(false);
  const [choices, setChoices] = useState<number>(pollLimits.min);
  const [images, setImages] = useState<ChosenImage[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const photoButton = useRef<HTMLButtonElement>(null);
  const promptButton = useRef<HTMLButtonElement>(null);
  const imagesHelpId = useId();
  const imagesErrorId = useId();

  // Free the preview URLs when images are removed or the form goes away.
  const imagesRef = useRef(images);
  useEffect(() => {
    imagesRef.current = images;
  }, [images]);
  useEffect(
    () => () =>
      imagesRef.current.forEach((image) => URL.revokeObjectURL(image.url)),
    [],
  );

  const addImages = (files: File[]) => {
    let error: string | undefined;
    const accepted: ChosenImage[] = [];
    for (const file of files) {
      if (!(file.type in threadImageUpload.types))
        error = copy.errors.imageType;
      else if (file.size > threadImageUpload.maxBytes)
        error = copy.errors.imageTooLarge;
      else if (images.length + accepted.length >= threadImageUpload.maxCount)
        error = copy.errors.imageCount;
      else accepted.push({ file, url: URL.createObjectURL(file) });
    }
    setImages((current) => [...current, ...accepted]);
    setErrors((current) => imagesError(current, error));
  };

  const removeImage = (index: number) => {
    const image = images[index];
    if (image) URL.revokeObjectURL(image.url);
    setImages((current) => current.filter((_, i) => i !== index));
    setErrors((current) => imagesError(current, undefined));
    photoButton.current?.focus();
  };

  const pickPhotos = () => fileInput.current?.click();

  const openLink = () => {
    setOpen(true);
    setLinkOpen(true);
  };

  const openPoll = () => {
    setOpen(true);
    setPollOpen(true);
  };

  // Cancel drops the draft (its images and poll) and returns to the prompt.
  const cancel = () => {
    images.forEach((image) => URL.revokeObjectURL(image.url));
    setImages([]);
    setPollOpen(false);
    setLinkOpen(false);
    setChoices(pollLimits.min);
    setErrors({});
    setFormError(null);
    setOpen(false);
  };

  // Focus the prompt again after Cancel, but not on the first render.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) promptButton.current?.focus();
    wasOpen.current = open;
  }, [open]);

  // A pasted image (a screenshot, or one copied from another app) is added
  // to the images; pasted text and links go into Details as usual.
  const pasteImages = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(event.clipboardData.files).filter((file) =>
      file.type.startsWith("image/"),
    );
    if (files.length === 0) return;
    if (!event.clipboardData.getData("text/plain")) event.preventDefault();
    addImages(files);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.delete("images");
    for (const image of images) form.append("images", image.file);
    setFormError(null);
    setPending(true);
    try {
      const response = await fetch("/api/threads", {
        method: "POST",
        body: form,
      });
      const result = (await response.json().catch(() => null)) as {
        ok?: boolean;
        id?: number;
        message?: string;
        fieldErrors?: Record<string, string>;
      } | null;
      if (response.ok && result?.ok && result.id) {
        router.push(`/doctor-talk/${result.id}`);
        return;
      }
      setErrors(result?.fieldErrors ?? {});
      if (!result?.fieldErrors)
        setFormError(result?.message ?? copy.errors.generic);
    } catch {
      setFormError(copy.errors.network);
    }
    setPending(false);
  };

  // The file input stays mounted while the composer is closed, so the Photo
  // button beside the prompt can open the picker straight away.
  const imagesInput = (
    <input
      ref={fileInput}
      type="file"
      accept={imageAccept}
      multiple
      tabIndex={-1}
      aria-label={copy.form.images}
      disabled={linkOpen || images.length >= threadImageUpload.maxCount}
      onChange={(event) => {
        addImages(Array.from(event.target.files ?? []));
        event.target.value = "";
        setOpen(true);
      }}
      aria-invalid={errors.images ? true : undefined}
      aria-describedby={errors.images ? imagesErrorId : imagesHelpId}
      className="sr-only"
    />
  );

  const photoAction = (
    <IconButton
      ref={photoButton}
      label={copy.composer.photo}
      shape="round"
      onClick={pickPhotos}
      disabled={linkOpen || images.length >= threadImageUpload.maxCount}
      className="[&_svg]:text-success"
    >
      <ImagePlus aria-hidden />
    </IconButton>
  );

  const linkAction = (
    <IconButton
      label={copy.composer.addLink}
      shape="round"
      onClick={openLink}
      disabled={linkOpen || images.length > 0}
      className="[&_svg]:text-brand"
    >
      <Link2 aria-hidden />
    </IconButton>
  );

  if (!open) {
    const photoOff = linkOpen || images.length >= threadImageUpload.maxCount;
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
              ref={promptButton}
              type="button"
              className="ds-prompt"
              onClick={() => setOpen(true)}
              aria-expanded={false}
            >
              {copy.composer.prompt}
            </button>
          </div>
        </div>
        {imagesInput}
        <div className="ds-compose-actions">
          <button
            ref={photoButton}
            type="button"
            className="ds-mode ds-mode-image"
            aria-label={copy.composer.photo}
            onClick={pickPhotos}
            disabled={photoOff}
          >
            <DsPhoto />
            {copy.composer.photoShort}
          </button>
          <button
            type="button"
            className="ds-mode ds-mode-video"
            aria-label={copy.composer.addLink}
            onClick={openLink}
            disabled={linkOpen || images.length > 0}
          >
            <DsVideo />
            {copy.composer.linkShort}
          </button>
          <button
            type="button"
            className="ds-mode ds-mode-poll"
            aria-label={copy.poll.add}
            onClick={openPoll}
          >
            <DsPoll />
            {copy.composer.pollShort}
          </button>
        </div>
      </section>
    );
  }
  return (
    <form
      onSubmit={submit}
      aria-label={copy.ask}
      className="mb-5 grid w-full min-w-0 gap-4 rounded-xl border border-line bg-surface p-4 shadow-card sm:p-5"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar name={authorName} size="lg" decorative />
        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold text-ink">
            {authorName}
          </p>
          <p className="text-xs text-muted">{copy.composer.heading}</p>
        </div>
      </div>
      <Input
        name="title"
        label={copy.form.title}
        help={copy.form.titleHint}
        error={errors.title}
        maxLength={threadLimits.title}
        required
        autoFocus={!pollOpen && images.length === 0}
      />
      <div className="grid gap-1.5">
        <label
          htmlFor="thread-body"
          className="text-xs font-extrabold text-ink"
        >
          {copy.form.body}
        </label>
        <textarea
          id="thread-body"
          name="body"
          maxLength={threadLimits.body}
          rows={5}
          required
          onPaste={pasteImages}
          placeholder={copy.composer.prompt}
          aria-invalid={errors.body ? true : undefined}
          aria-describedby="thread-body-help"
          className={textareaClasses}
        />
        <p id="thread-body-help" className="text-xs text-muted">
          {errors.body ? (
            <span className="font-bold text-danger">{errors.body}</span>
          ) : (
            copy.form.bodyHint
          )}
        </p>
      </div>
      <div className="grid gap-1.5">
        <label
          htmlFor="thread-category"
          className="text-xs font-extrabold text-ink"
        >
          {copy.form.category}
        </label>
        <select
          id="thread-category"
          name="categoryId"
          defaultValue=""
          required
          aria-invalid={errors.categoryId ? true : undefined}
          aria-describedby={
            errors.categoryId ? "thread-category-error" : undefined
          }
          className={inputClasses}
        >
          <option value="" disabled>
            {copy.form.categoryPlaceholder}
          </option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        {errors.categoryId && (
          <p
            id="thread-category-error"
            className="text-xs font-bold text-danger"
          >
            {errors.categoryId}
          </p>
        )}
      </div>
      {images.length > 0 && (
        <ul
          aria-label={copy.imagesLabel}
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {images.map((image, index) => (
            <li
              key={image.url}
              className="relative aspect-square overflow-hidden rounded-md border border-line bg-surface-alt"
            >
              {/* A local preview (blob: URL), so next/image doesn't apply. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={copy.form.imagePreview(index + 1)}
                className="size-full object-cover"
              />
              <IconButton
                label={copy.form.removeImage(index + 1)}
                variant="outline"
                shape="round"
                onClick={() => removeImage(index)}
                className="absolute top-1.5 right-1.5"
              >
                <X aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      {linkOpen && (
        <div className="grid gap-1.5">
          <Input
            name="link"
            inputMode="url"
            label={copy.form.link}
            help={copy.form.linkHint}
            placeholder={copy.form.linkPlaceholder}
            error={errors.link}
            maxLength={linkMaxLength}
            autoFocus
          />
          <div>
            <Button variant="link" size="sm" onClick={() => setLinkOpen(false)}>
              {copy.composer.removeLink}
            </Button>
          </div>
        </div>
      )}
      {pollOpen && (
        <fieldset className="grid min-w-0 gap-3 rounded-lg border border-line p-4">
          <legend className="px-1 text-xs font-extrabold text-ink">
            {copy.poll.legend}
          </legend>
          <input type="hidden" name="poll" value="on" />
          <p className="text-xs text-muted">{copy.poll.help}</p>
          {Array.from({ length: choices }, (_, i) => (
            <Input
              key={i}
              name={`pollOption${i + 1}`}
              label={copy.poll.option(i + 1)}
              maxLength={pollLimits.option}
              required={i < pollLimits.min}
              autoFocus={i === 0 && images.length === 0}
            />
          ))}
          {errors.pollOptions && (
            <p role="alert" className="text-xs font-bold text-danger">
              {errors.pollOptions}
            </p>
          )}
          <div className="flex flex-wrap gap-2.5">
            {choices < pollLimits.max && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setChoices(choices + 1)}
              >
                {copy.poll.addOption}
              </Button>
            )}
            <Button variant="link" size="sm" onClick={() => setPollOpen(false)}>
              {copy.poll.remove}
            </Button>
          </div>
        </fieldset>
      )}
      <div className="grid gap-1.5">
        <div className="flex min-w-0 items-center gap-1 rounded-lg border border-line px-3 py-1">
          <p className="mr-auto min-w-0 truncate text-sm font-bold text-ink">
            {copy.composer.addToPost}
          </p>
          {imagesInput}
          {photoAction}
          {linkAction}
          {!pollOpen && (
            <IconButton
              label={copy.poll.add}
              shape="round"
              onClick={() => setPollOpen(true)}
              className="[&_svg]:text-orange"
            >
              <ListChecks aria-hidden />
            </IconButton>
          )}
        </div>
        {errors.images ? (
          <p
            id={imagesErrorId}
            role="alert"
            className="text-xs font-bold text-danger"
          >
            {errors.images}
          </p>
        ) : (
          <p id={imagesHelpId} className="text-xs text-muted">
            {linkOpen ? copy.form.linkOnlyNote : imagesHint}
          </p>
        )}
      </div>
      {formError && (
        <p role="alert" className="text-small font-bold text-danger">
          {formError}
        </p>
      )}
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" loading={pending}>
          {pending ? copy.form.posting : copy.form.submit}
        </Button>
        <Button variant="secondary" onClick={cancel}>
          {copy.form.cancel}
        </Button>
      </div>
    </form>
  );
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
