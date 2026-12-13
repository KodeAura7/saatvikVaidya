"use client";

import { useState } from "react";
import { Link2, Mail, MessageCircle, Send, Share2, ThumbsUp } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { DsShare } from "@/components/site/doctor-talk/ds-icons";
import { share as copy } from "@/content/share";

/**
 * Shares a post or product link. Uses the phone's own share sheet when the
 * browser has one; otherwise opens a small list of apps. Only the link is
 * shared, never the page text or a picture.
 */
export function ShareButton({
  path,
  title,
  text,
  className,
  ds = false,
}: {
  /** Site path of the page to share, for example "/products/ashwagandha". */
  path: string;
  title: string;
  text: string;
  className?: string;
  /** Dr. Talk feed look (the client's v10 `.ds-tools` button) instead of the default. */
  ds?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const toast = useToast();

  const url = () => new URL(path, window.location.origin).toString();

  async function onShare() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url: url() });
      } catch {
        // The person closed the share sheet; nothing to do.
      }
      return;
    }
    setOpen((value) => !value);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url());
      toast({ title: copy.linkCopied, tone: "success" });
    } catch {
      toast({ title: copy.linkCopyFailed, tone: "error" });
    }
    setOpen(false);
  }

  const item =
    "inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-small font-bold text-ink hover:bg-brand-soft hover:text-brand";
  const u = () => encodeURIComponent(url());
  const t = () => encodeURIComponent(text);
  const close = () => setOpen(false);

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        onClick={onShare}
        aria-expanded={open}
        aria-label={copy.shareLabel(title)}
        data-ds={ds ? "share" : undefined}
        className={
          ds
            ? undefined
            : "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-2 text-small font-bold text-muted hover:text-brand"
        }
      >
        {ds ? <DsShare /> : <Share2 aria-hidden className="size-4" />}
        {ds ? <span>{copy.button}</span> : copy.button}
      </button>
      {open && (
        <div
          role="group"
          aria-label={copy.menuLabel}
          className="absolute bottom-full left-0 z-30 mb-1 grid min-w-48 gap-0.5 rounded-lg border border-line bg-surface p-1.5 shadow-lg"
        >
          <a className={item} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${t()}%20${u()}`} onClick={close}>
            <MessageCircle aria-hidden className="size-4" />
            {copy.whatsapp}
          </a>
          <a className={item} target="_blank" rel="noopener noreferrer" href={`https://t.me/share/url?url=${u()}&text=${t()}`} onClick={close}>
            <Send aria-hidden className="size-4" />
            {copy.telegram}
          </a>
          <a className={item} target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${u()}`} onClick={close}>
            <ThumbsUp aria-hidden className="size-4" />
            {copy.facebook}
          </a>
          <a className={item} href={`mailto:?subject=${encodeURIComponent(title)}&body=${t()}%20${u()}`} onClick={close}>
            <Mail aria-hidden className="size-4" />
            {copy.email}
          </a>
          <button type="button" className={cn(item, "cursor-pointer text-left")} onClick={copyLink}>
            <Link2 aria-hidden className="size-4" />
            {copy.copyLink}
          </button>
        </div>
      )}
    </div>
  );
}
