"use client";

import { useEffect, useRef } from "react";

/**
 * Put inside a GET search form: emptying the search box (the × of a search
 * field, or deleting the last letter) applies the empty search straight away,
 * as pressing Enter would. Typing otherwise still waits for Enter.
 */
export function SubmitOnClear() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const onInput = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement) || target.name !== "q" || target.value !== "") return;
      // Only when a search is applied now; an already empty box has nothing to clear.
      if (!new URLSearchParams(window.location.search).get("q")) return;
      form.requestSubmit();
    };
    form.addEventListener("input", onInput);
    return () => form.removeEventListener("input", onInput);
  }, []);
  return <span ref={ref} hidden />;
}
