"use client";

import { useEffect, useRef, useState } from "react";
import { threads as copy } from "@/content/threads";
import { tagSearchMax } from "@/lib/tags";

type Found = { id: number; name: string };

/**
 * The tag filter in the Filters panel: type a disease, medicine, book or
 * subject, pick one result. The choice is sent with the form as `tag`.
 * Without JavaScript the box is simply not shown (the tag still arrives from
 * a tag link on a post).
 */
export function TagField({ initial }: { initial: Found | null }) {
  const [chosen, setChosen] = useState<Found | null>(initial);
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const request = useRef(0);
  useEffect(() => {
    const query = text.trim();
    if ([...query].length < 2) return;
    const id = ++request.current;
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/tags/find?q=${encodeURIComponent(query.slice(0, tagSearchMax))}`);
        const data = (await response.json()) as { tags?: Found[] };
        if (id === request.current) setFound(data.tags ?? []);
      } catch {
        if (id === request.current) setFound([]);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [text]);
  // Results of an older, longer text are not shown once the box is nearly empty.
  const shown = [...text.trim()].length >= 2 ? found : [];
  return (
    <div className="tf-field">
      <label htmlFor="feed-tag-search">{copy.feed.groups.tag}</label>
      {chosen ? (
        <div className="tf-actions">
          <input type="hidden" name="tag" value={chosen.id} />
          <span className="tf-chip">{chosen.name}</span>
          <button type="button" className="tf-small" onClick={() => setChosen(null)}>
            {copy.tags.removeFilter(chosen.name)}
          </button>
        </div>
      ) : (
        <>
          <input
            id="feed-tag-search"
            type="search"
            value={text}
            maxLength={tagSearchMax}
            onChange={(event) => setText(event.target.value)}
            placeholder={copy.tags.search}
            autoComplete="off"
          />
          {shown.length > 0 && (
            <ul className="tf-people" aria-label={copy.tags.listLabel}>
              {shown.map((tag) => (
                <li key={tag.id}>
                  <button
                    type="button"
                    className="tf-person"
                    style={{ width: "100%" }}
                    onClick={() => {
                      setChosen(tag);
                      setText("");
                      setFound([]);
                    }}
                  >
                    {tag.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
