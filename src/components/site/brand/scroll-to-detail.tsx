"use client";

import { useEffect } from "react";

/** On opening a product page, brings the product detail to the top of the screen (past the hero and steps). */
export function ScrollToDetail({ selector = ".svs-back" }: { selector?: string }) {
  useEffect(() => {
    // After the router's own scroll-to-top and the layout have settled.
    const go = () => {
      const target = document.querySelector(selector);
      if (!target) return;
      const offset = Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
      window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - offset, behavior: "instant" });
    };
    const first = window.setTimeout(go, 50);
    const second = window.setTimeout(go, 400);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
    };
  }, [selector]);
  return null;
}
