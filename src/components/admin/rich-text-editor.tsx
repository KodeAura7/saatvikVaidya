"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Bold, Eraser, Heading3, Image as ImageIcon, Italic, Link2, List, ListOrdered, Quote, Redo2, Underline, Undo2, Unlink } from "lucide-react";
import { courseBuilder } from "@/content/course-builder";
import { cn } from "@/lib/cn";
import { uploadToCourse } from "./course-upload";

const t = courseBuilder.editor;

type Props = {
  id: string;
  label: string;
  /** The saved (already cleaned) HTML to start from. */
  initialHtml: string;
  onChange: (html: string) => void;
};

/**
 * A small rich-text box: bold, italic, underline, heading, lists, quote,
 * link and picture. It makes plain HTML; the server cleans it again before
 * saving, so what is pasted in can't carry scripts.
 */
export function RichTextEditor({ id, label, initialHtml, onChange }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = initialHtml;
    // Only the first value: the editor owns its content afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emit = () => onChange(ref.current?.innerHTML ?? "");
  const run = (command: string, value?: string) => {
    ref.current?.focus();
    document.execCommand(command, false, value);
    emit();
  };

  async function addPicture(file: File | undefined) {
    if (!file) return;
    const result = await uploadToCourse("image", file, courseBuilder.upload.failed);
    if (result.ok) run("insertImage", result.file.href);
    else window.alert(result.message);
  }

  function addLink() {
    const url = window.prompt(t.linkPrompt, "https://");
    if (url && /^(https?:\/\/|mailto:|tel:)/i.test(url.trim())) run("createLink", url.trim());
  }

  const button = (labelText: string, icon: ReactNode, onClick: () => void) => (
    <button
      key={labelText}
      type="button"
      title={labelText}
      aria-label={labelText}
      // Keep the text selection while a toolbar button is pressed.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="inline-flex size-9 items-center justify-center rounded-md text-ink hover:bg-surface-alt focus-visible:outline-2"
    >
      {icon}
    </button>
  );

  return (
    <div className="rounded-lg border border-line bg-surface">
      <div role="toolbar" aria-label={t.label} className="flex flex-wrap gap-0.5 border-b border-line p-1">
        {button(t.bold, <Bold aria-hidden className="size-4" />, () => run("bold"))}
        {button(t.italic, <Italic aria-hidden className="size-4" />, () => run("italic"))}
        {button(t.underline, <Underline aria-hidden className="size-4" />, () => run("underline"))}
        {button(t.heading, <Heading3 aria-hidden className="size-4" />, () => run("formatBlock", "h3"))}
        {button(t.bullets, <List aria-hidden className="size-4" />, () => run("insertUnorderedList"))}
        {button(t.numbers, <ListOrdered aria-hidden className="size-4" />, () => run("insertOrderedList"))}
        {button(t.quote, <Quote aria-hidden className="size-4" />, () => run("formatBlock", "blockquote"))}
        {button(t.link, <Link2 aria-hidden className="size-4" />, addLink)}
        {button(t.unlink, <Unlink aria-hidden className="size-4" />, () => run("unlink"))}
        <label
          title={t.image}
          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-md text-ink hover:bg-surface-alt focus-within:outline-2"
        >
          <ImageIcon aria-hidden className="size-4" />
          <span className="sr-only">{t.image}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              void addPicture(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        {button(t.clear, <Eraser aria-hidden className="size-4" />, () => run("removeFormat"))}
        {button(t.undo, <Undo2 aria-hidden className="size-4" />, () => run("undo"))}
        {button(t.redo, <Redo2 aria-hidden className="size-4" />, () => run("redo"))}
      </div>
      <div
        id={id}
        ref={ref}
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        contentEditable
        suppressContentEditableWarning
        onInput={emit}
        onBlur={emit}
        className={cn(
          "min-h-40 p-3 text-body outline-none focus-visible:ring-2 focus-visible:ring-brand",
          "[&_a]:text-brand [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-line [&_blockquote]:pl-3 [&_h3]:text-h3 [&_img]:max-w-full [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6",
        )}
      />
    </div>
  );
}
