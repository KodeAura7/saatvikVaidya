"use client";

import { useEffect, useRef } from "react";

/**
 * A course video that starts (muted, as browsers require) when at least half
 * of it is on screen and pauses when it leaves.
 */
export function AutoplayVideo({ src, label }: { src: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting) void video.play().catch(() => undefined);
        else video.pause();
      },
      { threshold: 0.5 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);
  return <video ref={ref} src={src} controls muted playsInline preload="metadata" aria-label={label} />;
}
