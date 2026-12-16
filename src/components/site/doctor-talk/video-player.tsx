"use client";

import { useState } from "react";
import { threads as copy } from "@/content/threads";
import { DsVideo } from "./ds-icons";

/**
 * A shared YouTube or Facebook video that plays inside the talk. The player
 * (a third-party frame) only loads when the member taps play, so the feed
 * stays fast and nothing is fetched from YouTube or Facebook before then.
 * The saved thumbnail is the poster until then.
 */
export function VideoPlayer({
  src,
  title,
  url,
  thumbnail,
  linkTitle,
  host,
}: {
  /** The player address from videoEmbed (src/lib/threads.ts). */
  src: string;
  title: string;
  /** The original link, for "Open original video". */
  url: string;
  /** The saved thumbnail's image id, if the link had one. */
  thumbnail?: number;
  /** The video's own title, read from the link when the talk was posted. */
  linkTitle: string | null;
  host: string;
}) {
  const [playing, setPlaying] = useState(false);
  return (
    <div className="ds-videocard">
      <div className="ds-video">
        {playing ? (
          <iframe
            src={src}
            title={copy.video.frameTitle(title)}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button
            type="button"
            className="ds-video-start"
            onClick={() => setPlaying(true)}
            aria-label={copy.video.play(title)}
          >
            {thumbnail !== undefined && (
              // A saved copy served by /api/thread-images, so next/image doesn't apply.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/thread-images/${thumbnail}`} alt="" loading="lazy" />
            )}
            <span className="ds-video-play" aria-hidden>
              <svg viewBox="0 0 24 24">
                <path d="M8 5v14l11-7Z" />
              </svg>
            </span>
            {thumbnail === undefined && (
              <span className="ds-video-hint">
                <DsVideo />
                {copy.video.hint}
              </span>
            )}
          </button>
        )}
      </div>
      <p className="ds-videocap">
        {linkTitle && <b>{linkTitle}</b>}
        <span>{host}</span>
      </p>
      <small className="dt-credit">
        {copy.video.notPlaying}{" "}
        <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc">
          {copy.video.openOriginal}
          <span className="sr-only"> {copy.newTab}</span>
        </a>
      </small>
    </div>
  );
}
