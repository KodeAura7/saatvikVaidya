"use client";

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import {
  clinicalCaseTopicKeys,
  linkMaxLength,
  pollLimits,
  threadImageUpload,
  threadLimits,
  threadVideoUpload,
  videoEmbed,
  type ThreadCapabilities,
  type ThreadCategoryView,
  type ThreadStatus,
} from "@/lib/threads";
import { maxTagsPerThread, suggestTopicKey, type TagMatch, type TagView } from "@/lib/tags";
import { threads as copy } from "@/content/threads";
import { browserDraftStorage, clearDraft, loadDraft, saveDraft } from "@/lib/draft-storage";
import { DsPeople, DsPhoto, DsPoll, DsVideo, VerifiedBadge } from "./ds-icons";

const imageAccept = Object.keys(threadImageUpload.types).join(",");
const videoAccept = Object.keys(threadVideoUpload.types).join(",");

/** What the member is posting; each mode asks only for what it needs. */
type ComposeMode = "text" | "photo" | "video" | "poll";

/** How many poll boxes the modal shows (the first two are needed). */
const pollBoxes = 4;

type Step = "write" | "preview" | "done";

/** The sessionStorage key of the unsent post (title and text). */
const composerDraftKey = "talk-new";

function readComposerDraft(): { title: string; body: string } {
  try {
    const data: unknown = JSON.parse(loadDraft(browserDraftStorage(), composerDraftKey) || "{}");
    const { title, body } = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;
    return {
      title: typeof title === "string" ? title.slice(0, threadLimits.title) : "",
      body: typeof body === "string" ? body.slice(0, threadLimits.body) : "",
    };
  } catch {
    return { title: "", body: "" };
  }
}

function saveComposerDraft(title: string, body: string): void {
  const empty = title.trim() === "" && body.trim() === "";
  saveDraft(browserDraftStorage(), composerDraftKey, empty ? "" : JSON.stringify({ title, body }));
}

type Published = { id: number; status: ThreadStatus; reason: string | null };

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
 * The Dr. Talk composer: "Share Knowledge or Ask a Question" with the prompt
 * "What's on your mind?". Only the tools the member may use are offered
 * (Photo, Video link, Poll); a text-only author sees none of them. Each tool
 * opens the same dialog: write, choose the required topic, add up to three
 * tags, preview, then post. `categories` are the active topics, in admin order.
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
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<ComposeMode | null>(null);
  // A new key each time the dialog opens, so it starts empty.
  const [formKey, setFormKey] = useState(0);
  const ids = useId();

  const open = (next: ComposeMode) => {
    setMode(next);
    setFormKey((key) => key + 1);
  };

  // Show the dialog once the chosen mode has rendered into it.
  useEffect(() => {
    const element = dialog.current;
    if (mode && element && !element.open) element.showModal();
  }, [mode, formKey]);

  const close = () => dialog.current?.close();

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
          <button type="button" className="ds-prompt" aria-haspopup="dialog" onClick={() => open("text")}>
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

      <dialog ref={dialog} className="ds-dialog" aria-labelledby={`${ids}-heading`} onClose={() => setMode(null)}>
        {mode && (
          <>
            <div className="ds-modalhead">
              <h2 id={`${ids}-heading`}>{copy.modal.title}</h2>
              <button type="button" className="ds-x" aria-label={copy.modal.close} onClick={close}>
                <X aria-hidden className="size-4" />
              </button>
            </div>
            <ComposeBody key={formKey} mode={mode} categories={categories} authorName={authorName} onClose={close} />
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

/** The community reminder, with its link to the Community Guidelines. */
function CommunityReminder() {
  return (
    <p className="ds-reminder">
      {copy.community.reminder}{" "}
      <Link href={copy.community.href} target="_blank" rel="noopener noreferrer">
        {copy.community.link}
        <span className="sr-only"> {copy.newTab}</span>
      </Link>
    </p>
  );
}

function ComposeBody({
  mode,
  categories,
  authorName,
  onClose,
}: {
  mode: ComposeMode;
  categories: ThreadCategoryView[];
  authorName: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const ids = useId();
  const [step, setStep] = useState<Step>("write");
  // An unsent draft from before (a sign-in round trip, a closed dialog) is
  // put back; it is cleared once the post is published.
  const [saved] = useState(readComposerDraft);
  const [title, setTitle] = useState(saved.title);
  const [body, setBody] = useState(saved.body);
  // No topic is preselected: the author confirms the suggestion or picks one.
  const [categoryId, setCategoryId] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [link, setLink] = useState("");
  // An uploaded video file (an alternative to a video link), and the "Clinical case" tick.
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [clinicalCase, setClinicalCase] = useState(false);
  const [options, setOptions] = useState<string[]>(() => Array.from({ length: pollBoxes }, () => ""));
  const [tags, setTags] = useState<TagView[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TagMatch[] | null>(null);
  const [suggested, setSuggested] = useState<TagView[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const [published, setPublished] = useState<Published | null>(null);
  useEffect(() => {
    if (step === "done") return;
    const timer = setTimeout(() => saveComposerDraft(title, body), 300);
    return () => clearTimeout(timer);
  }, [title, body, step]);
  // One submission per tap: a second tap while the first is on its way does nothing.
  const sending = useRef(false);

  const topicKey = useMemo(() => suggestTopicKey(`${title}\n${body}`), [title, body]);
  const suggestedTopic = categories.find((category) => category.key === topicKey) ?? null;
  const chosenTopic = categories.find((category) => String(category.id) === categoryId) ?? null;
  const clinicalTopic = chosenTopic !== null && (clinicalCaseTopicKeys as readonly string[]).includes(chosenTopic.key);
  const videoPreview = useMemo(() => (videoFile ? URL.createObjectURL(videoFile) : null), [videoFile]);
  useEffect(() => () => { if (videoPreview) URL.revokeObjectURL(videoPreview); }, [videoPreview]);
  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  // Tag search as the author types: matches across every group.
  const searchText = query.trim();
  const canSearch = [...searchText].length >= 2 && tags.length < maxTagsPerThread;
  useEffect(() => {
    if (!canSearch) return;
    const text = searchText;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const exclude = tags.map((tag) => tag.id).join(",");
        const response = await fetch(`/api/tags?q=${encodeURIComponent(text)}&exclude=${exclude}`, {
          signal: controller.signal,
        });
        const data = (await response.json()) as { ok?: boolean; tags?: TagMatch[] };
        if (data.ok) setResults(data.tags ?? []);
      } catch {
        // Typing on: the next keystroke searches again.
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [canSearch, searchText, tags]);
  const shownResults = canSearch ? results : null;

  // Up to three tag suggestions from the text; never selected for the author.
  const draftText = `${title}\n${body}`.trim();
  const canSuggest = draftText.length >= 10 && tags.length < maxTagsPerThread;
  useEffect(() => {
    if (!canSuggest) return;
    const text = draftText;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/tags/suggest", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text, exclude: tags.map((tag) => tag.id) }),
          signal: controller.signal,
        });
        const data = (await response.json()) as { ok?: boolean; tags?: TagView[] };
        if (data.ok) setSuggested(data.tags ?? []);
      } catch {
        // Suggestions are optional.
      }
    }, 700);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [canSuggest, draftText, tags]);
  const shownSuggestions = canSuggest ? suggested : [];

  const addTag = (tag: TagView) => {
    setTags((current) =>
      current.length >= maxTagsPerThread || current.some((chosen) => chosen.id === tag.id)
        ? current
        : [...current, { id: tag.id, name: tag.name }],
    );
    setQuery("");
    setResults(null);
  };
  const removeTag = (id: number) => setTags((current) => current.filter((tag) => tag.id !== id));

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    // Copy now: the input is cleared right after, which empties a live FileList.
    const chosen = Array.from(list);
    setFiles((current) => [...current, ...chosen].slice(0, threadImageUpload.maxCount + 1));
  };

  /** The problems with what the author has written so far, by field. */
  const check = (): Record<string, string> => {
    const found: Record<string, string> = {};
    if (title.trim().length < 3 || title.trim().length > threadLimits.title) found.title = copy.errors.title;
    if (body.trim().length < 10 || body.trim().length > threadLimits.body) found.body = copy.errors.body;
    if (!chosenTopic) found.categoryId = copy.errors.topicRequired;
    if (mode === "photo") {
      if (files.length === 0) found.images = copy.errors.imageMissing;
      else if (files.length > threadImageUpload.maxCount) found.images = copy.errors.imageCount;
      else if (files.some((file) => !(file.type in threadImageUpload.types))) found.images = copy.errors.imageType;
      else if (files.some((file) => file.size > threadImageUpload.maxBytes)) found.images = copy.errors.imageTooLarge;
    }
    if (mode === "video") {
      if (videoFile) {
        if (link.trim()) found.link = copy.errors.videoAndOther;
        else if (!(videoFile.type in threadVideoUpload.types)) found.video = copy.errors.videoType;
        else if (videoFile.size > threadVideoUpload.maxBytes) found.video = copy.errors.videoTooLarge;
      } else if (!videoEmbed(link.trim())) {
        found.link = copy.errors.videoLink;
      }
    }
    if (mode === "poll") {
      const filled = options.map((option) => option.trim()).filter(Boolean);
      if (filled.length < pollLimits.min) found.pollOptions = copy.errors.pollCount;
      else if (new Set(filled.map((option) => option.toLowerCase())).size !== filled.length)
        found.pollOptions = copy.errors.pollDuplicate;
    }
    return found;
  };

  const toPreview = (event: FormEvent) => {
    event.preventDefault();
    const found = check();
    setErrors(found);
    setFormError(null);
    setFailed(false);
    if (Object.keys(found).length === 0) setStep("preview");
  };

  const post = async () => {
    if (sending.current) return;
    sending.current = true;
    setPending(true);
    setFormError(null);
    try {
      const data = new FormData();
      data.set("title", title);
      data.set("body", body);
      data.set("categoryId", categoryId);
      for (const tag of tags) data.append("tagIds", String(tag.id));
      if (mode === "photo") for (const file of files) data.append("images", file);
      if (mode === "video" && videoFile) data.set("video", videoFile);
      else if (mode === "video") data.set("link", link.trim());
      if (clinicalCase && clinicalTopic) data.set("clinicalCase", "on");
      if (mode === "poll") {
        data.set("poll", "on");
        options.forEach((option, index) => data.set(`pollOption${index + 1}`, option));
      }
      const response = await fetch("/api/threads", { method: "POST", body: data });
      const result = (await response.json().catch(() => null)) as {
        ok?: boolean;
        id?: number;
        status?: ThreadStatus;
        reason?: string | null;
        message?: string;
        fieldErrors?: Record<string, string>;
      } | null;
      if (response.ok && result?.ok && result.id) {
        clearDraft(browserDraftStorage(), composerDraftKey);
        setPublished({ id: result.id, status: result.status ?? "published", reason: result.reason ?? null });
        setStep("done");
        router.refresh();
      } else if (result?.fieldErrors && Object.keys(result.fieldErrors).length > 0) {
        // The draft stays as written; the author fixes the field and tries again.
        setErrors(result.fieldErrors);
        setStep("write");
        setFailed(true);
      } else {
        setFormError(result?.message ?? copy.errors.generic);
        setFailed(true);
      }
    } catch {
      setFormError(copy.errors.network);
      setFailed(true);
    }
    sending.current = false;
    setPending(false);
  };

  const field = (name: string) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${ids}-${name}` : undefined,
  });

  if (step === "done" && published) {
    const isPublished = published.status === "published";
    return (
      <div className="ds-result" role="status">
        <h3>{isPublished ? copy.modal.published : copy.held.status[published.status]}</h3>
        <p>
          {isPublished
            ? copy.modal.publishedText
            : (published.reason ?? copy.held.explain[published.status as Exclude<ThreadStatus, "published">] ?? copy.held.noReason)}
        </p>
        {isPublished && (
          <Link href={`/doctor-talk/${published.id}`} className="ds-link">
            {copy.modal.viewPost}
          </Link>
        )}
        <button type="button" className="ds-primary" onClick={onClose}>
          {copy.modal.done}
        </button>
      </div>
    );
  }

  if (step === "preview") {
    const pollFilled = options.map((option) => option.trim()).filter(Boolean);
    return (
      <div className="ds-preview">
        <h3>{copy.modal.previewTitle}</h3>
        <article aria-label={title.trim()} className="ds-preview-card">
          <p className="ds-preview-topic">
            {copy.modal.topicLabel}: <b>{chosenTopic?.name}</b>
          </p>
          <h4>{title.trim()}</h4>
          <p className="ds-preview-body">{body.trim()}</p>
          {mode === "photo" && (
            <ul className="ds-thumbs">
              {previews.map((url, index) => (
                // eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen file
                <li key={url}><img src={url} alt={copy.modal.imagePreview(index + 1)} /></li>
              ))}
            </ul>
          )}
          {mode === "video" && videoFile && videoPreview && (
            <video
              src={videoPreview}
              controls
              playsInline
              preload="metadata"
              aria-label={copy.media.videoPreview}
              className="max-h-72 w-full rounded-md bg-ink"
            />
          )}
          {mode === "video" && !videoFile && (
            <p>
              {copy.modal.linkPreview}: <span className="ds-preview-link">{link.trim()}</span>
            </p>
          )}
          {mode === "poll" && (
            <ul className="ds-preview-poll" aria-label={copy.modal.pollPreview}>
              {pollFilled.map((option) => (
                <li key={option}>{option}</li>
              ))}
            </ul>
          )}
          {tags.length > 0 && (
            <ul className="ds-tags" aria-label={copy.tags.listLabel}>
              {tags.map((tag) => (
                <li key={tag.id} className="ds-tag">{tag.name}</li>
              ))}
            </ul>
          )}
        </article>
        <section aria-label={copy.modal.audienceTitle} className="ds-audience">
          <b>{copy.modal.audienceTitle}</b>
          <p>{clinicalCase && clinicalTopic ? copy.clinical.audience : copy.modal.audience}</p>
        </section>
        <CommunityReminder />
        {formError && (
          <p role="alert" className="ds-error">
            {formError}
          </p>
        )}
        <div className="ds-actions">
          <button type="button" className="ds-secondary" onClick={() => setStep("write")} disabled={pending}>
            {copy.modal.edit}
          </button>
          <button type="button" className="ds-primary" onClick={post} disabled={pending} aria-disabled={pending}>
            {pending ? copy.modal.posting : failed ? copy.modal.tryAgain : copy.modal.post}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={toPreview} noValidate>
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
        {mode === "poll" ? copy.modal.pollQuestion : copy.modal.heading}
        <input
          name="title"
          required
          maxLength={threadLimits.title}
          autoFocus
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          {...field("title")}
        />
        <FieldError id={`${ids}-title`} message={errors.title} />
      </label>
      <label>
        {copy.composer.prompt}
        <textarea
          name="body"
          required
          rows={3}
          maxLength={threadLimits.body}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          {...field("body")}
        />
        <FieldError id={`${ids}-body`} message={errors.body} />
      </label>
      <label>
        <span>
          {copy.v3.topic}
          <span aria-hidden> *</span>
        </span>
        <select
          name="categoryId"
          required
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
          {...field("categoryId")}
        >
          <option value="">{copy.modal.topicChoose}</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <small>{copy.modal.topicHint}</small>
        <FieldError id={`${ids}-categoryId`} message={errors.categoryId} />
      </label>
      {suggestedTopic && String(suggestedTopic.id) !== categoryId && (
        <p className="ds-suggest">
          {copy.modal.topicSuggested(suggestedTopic.name)}{" "}
          <button type="button" className="ds-linkbtn" onClick={() => setCategoryId(String(suggestedTopic.id))}>
            {copy.modal.topicUse(suggestedTopic.name)}
          </button>
        </p>
      )}
      {clinicalTopic && (
        <fieldset className="ds-attach" aria-describedby={`${ids}-clinical-note`}>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              name="clinicalCase"
              checked={clinicalCase}
              onChange={(event) => setClinicalCase(event.target.checked)}
              className="mt-1 size-4 shrink-0"
              style={{ width: "auto" }}
              {...field("clinicalCase")}
            />
            <span>
              <b>{copy.clinical.checkbox}</b>
              <small id={`${ids}-clinical-note`} className="block">
                {copy.clinical.checkboxHint}
              </small>
            </span>
          </label>
          <p className="ds-reminder" role="note">
            {copy.clinical.privacyReminder}
          </p>
          <FieldError id={`${ids}-clinicalCase`} message={errors.clinicalCase} />
        </fieldset>
      )}
      {mode === "photo" && (
        <div className="ds-attach">
          <label>
            {copy.modal.chooseImage}
            <input
              name="images"
              type="file"
              accept={imageAccept}
              multiple
              onChange={(event) => {
                addFiles(event.target.files);
                event.target.value = "";
              }}
              {...field("images")}
            />
          </label>
          <FieldError id={`${ids}-images`} message={errors.images} />
          {files.length > 0 && (
            <ul className="ds-thumbs">
              {files.map((file, index) => (
                <li key={`${file.name}-${index}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen file */}
                  <img src={previews[index]} alt={copy.modal.imagePreview(index + 1)} />
                  <button
                    type="button"
                    className="ds-thumb-x"
                    aria-label={copy.modal.removeImage(index + 1)}
                    onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
                  >
                    <X aria-hidden className="size-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {mode === "video" && (
        <>
          <label>
            {copy.modal.videoLink}
            <input
              name="link"
              type="url"
              inputMode="url"
              maxLength={linkMaxLength}
              placeholder="https://…"
              value={link}
              onChange={(event) => setLink(event.target.value)}
              {...field("link")}
            />
            <FieldError id={`${ids}-link`} message={errors.link} />
          </label>
          <div className="ds-attach">
            <label>
              {copy.media.chooseVideo}
              <input
                name="video"
                type="file"
                accept={videoAccept}
                data-testid="post-video-input"
                onChange={(event) => {
                  setVideoFile(event.target.files?.[0] ?? null);
                  event.target.value = "";
                }}
                {...field("video")}
              />
            </label>
            <small>{copy.media.videoHint}</small>
            <FieldError id={`${ids}-video`} message={errors.video} />
            {videoFile && videoPreview && (
              <div className="relative">
                <video
                  src={videoPreview}
                  controls
                  muted
                  playsInline
                  preload="metadata"
                  aria-label={copy.media.videoPreview}
                  className="max-h-48 w-full rounded-md bg-ink"
                />
                <button
                  type="button"
                  className="ds-thumb-x"
                  aria-label={copy.media.removeVideo}
                  onClick={() => setVideoFile(null)}
                >
                  <X aria-hidden className="size-3" />
                </button>
              </div>
            )}
          </div>
        </>
      )}
      {mode === "poll" && (
        <fieldset aria-describedby={errors.pollOptions ? `${ids}-pollOptions` : undefined}>
          <legend>{copy.modal.pollOptions}</legend>
          {options.map((option, index) => (
            <input
              key={index}
              name={`pollOption${index + 1}`}
              aria-label={copy.modal.option(index + 1)}
              placeholder={copy.modal.option(index + 1)}
              maxLength={pollLimits.option}
              value={option}
              onChange={(event) =>
                setOptions((current) => current.map((value, i) => (i === index ? event.target.value : value)))
              }
            />
          ))}
          <FieldError id={`${ids}-pollOptions`} message={errors.pollOptions} />
        </fieldset>
      )}

      <fieldset className="ds-tagbox" aria-describedby={`${ids}-tagcount`}>
        <legend>
          {copy.tags.label} <span id={`${ids}-tagcount`}>{copy.tags.counter(tags.length, maxTagsPerThread)}</span>
        </legend>
        {tags.length > 0 && (
          <ul className="ds-tags" aria-label={copy.tags.selected}>
            {tags.map((tag) => (
              <li key={tag.id} className="ds-tag">
                {tag.name}
                <button type="button" aria-label={copy.tags.remove(tag.name)} onClick={() => removeTag(tag.id)}>
                  <X aria-hidden className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {tags.length >= maxTagsPerThread ? (
          <p role="status" className="ds-tagnote">
            {copy.tags.full}
          </p>
        ) : (
          <>
            <input
              type="search"
              role="searchbox"
              aria-label={copy.tags.search}
              placeholder={copy.tags.search}
              value={query}
              maxLength={100}
              autoComplete="off"
              onChange={(event) => setQuery(event.target.value)}
            />
            {shownResults && shownResults.length > 0 && (
              <ul className="ds-tagresults" aria-label={copy.tags.search}>
                {shownResults.map((tag) => (
                  <li key={tag.id}>
                    <button type="button" aria-label={copy.tags.add(tag.name)} onClick={() => addTag(tag)}>
                      {tag.name}
                      {tag.matchedAlias && <small> {copy.tags.alsoKnownAs(tag.matchedAlias)}</small>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p role="status" className="ds-tagnote">
              {shownResults && shownResults.length === 0 ? copy.tags.noMatch : ""}
            </p>
            {shownSuggestions.length > 0 && (
              <div className="ds-suggested">
                <small>{copy.tags.suggested}. {copy.tags.suggestedHint}</small>
                <ul className="ds-tags" aria-label={copy.tags.suggested}>
                  {shownSuggestions.map((tag) => (
                    <li key={tag.id}>
                      <button type="button" className="ds-tag ds-tag-add" aria-label={copy.tags.add(tag.name)} onClick={() => addTag(tag)}>
                        + {tag.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
        <FieldError id={`${ids}-tags`} message={errors.tags} />
      </fieldset>

      <small>{copy.modal.privacy}</small>
      <CommunityReminder />
      {formError && (
        <p role="alert" className="ds-error">
          {formError}
        </p>
      )}
      <button type="submit" className="ds-primary">
        {copy.modal.preview}
      </button>
    </form>
  );
}
