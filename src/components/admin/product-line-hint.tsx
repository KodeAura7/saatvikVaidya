"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * A product's edit address (/admin/catalogue/12/edit) doesn't say which line
 * it belongs to. The edit page tells the side menu through this tiny store so
 * a Build Your Brand product keeps "Catalogue: Build your brand" highlighted.
 */
type Line = "top" | "brand" | null;
let current: Line = null;
const listeners = new Set<() => void>();

function set(line: Line) {
  current = line;
  listeners.forEach((fn) => fn());
}

export function useProductLineHint(): Line {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    () => current,
    () => null,
  );
}

export function ProductLineHint({ line }: { line: "top" | "brand" }) {
  useEffect(() => {
    set(line);
    return () => set(null);
  }, [line]);
  return null;
}
