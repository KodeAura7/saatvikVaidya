"use client";

import { useEffect } from "react";
import { hindi, hindiPatterns } from "@/content/hi";
import { readLang } from "@/lib/lang";

const attributes = ["placeholder", "aria-label", "title"] as const;
const skipTags = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE"]);

function translate(text: string): string | null {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (!trimmed) return null;
  const hit = hindi[trimmed];
  if (hit) return text.replace(text.trim(), hit);
  for (const [pattern, make] of hindiPatterns) {
    const match = pattern.exec(trimmed);
    if (match) return text.replace(text.trim(), make(...match.slice(1)));
  }
  return null;
}

function walk(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    const parent = root.parentElement;
    if (parent && !skipTags.has(parent.tagName) && !parent.closest("[data-no-translate]")) {
      const value = root.nodeValue ?? "";
      const out = translate(value);
      if (out !== null && out !== value) root.nodeValue = out;
    }
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const element = root as Element;
  if (skipTags.has(element.tagName) || element.closest("[data-no-translate]")) return;
  for (const name of attributes) {
    const value = element.getAttribute(name);
    if (value) {
      const out = translate(value);
      if (out !== null && out !== value) element.setAttribute(name, out);
    }
  }
  element.childNodes.forEach(walk);
}

/**
 * Hindi mode. When the language cookie says Hindi it sets `<html lang="hi">` and
 * swaps every known English string on the page (text, placeholders, labels) for
 * its Hindi text from `src/content/hi.ts`, and keeps doing so as the page
 * changes. Strings without a Hindi entry stay in English. It only edits text,
 * never the page structure, so React is unaffected.
 */
export function HindiLayer() {
  useEffect(() => {
    if (readLang(document.cookie) !== "hi") return;
    document.documentElement.lang = "hi";
    walk(document.body);
    let queued = false;
    const pending = new Set<Node>();
    const flush = () => {
      queued = false;
      for (const node of pending) walk(node);
      pending.clear();
    };
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "childList") record.addedNodes.forEach((node) => pending.add(node));
        else pending.add(record.target);
      }
      if (!queued) {
        queued = true;
        requestAnimationFrame(flush);
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...attributes],
    });
    return () => observer.disconnect();
  }, []);
  return null;
}
