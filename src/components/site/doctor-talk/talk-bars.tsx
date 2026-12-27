"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { threads as copy } from "@/content/threads";
import { useSiteModal } from "../site-modals";
import {
  talkFeedHref,
  threadFormats,
  threadSearchMax,
  type TalkFeedState,
  type ThreadFormat,
} from "@/lib/threads";
import { DsLock, DsPeople, DsPhoto, DsPoll, DsSearch, DsSliders, DsVideo } from "./ds-icons";

/**
 * The Dr. Talk filter panel in the client's v10 look: Latest, Following and
 * Saved pills with "Search discussions" beside them, then the topic and
 * format drop-downs. Every choice is kept in the address, so filters combine
 * and the back button works.
 */
export function TalkFilters({
  categories,
  state,
  tagName = null,
}: {
  categories: { key: string; name: string }[];
  state: TalkFeedState;
  /** The name of the tag the feed is filtered to (state.tag), if any. */
  tagName?: string | null;
}) {
  const router = useRouter();
  const go = (next: Partial<TalkFeedState>) =>
    router.push(talkFeedHref({ ...state, ...next }));
  const tabs = [
    { feed: "latest", label: copy.latest },
    { feed: "following", label: copy.following },
    { feed: "saved", label: copy.filters.saved },
  ] as const;
  const filtered =
    state.feed !== "latest" || state.category || state.format || state.search || state.tag;
  return (
    <section className="ds-filter ds-panel" aria-label={copy.filtersLabel}>
      <div className="ds-frow">
        {tabs.map((tab) => (
          <Link
            key={tab.feed}
            href={talkFeedHref({ ...state, feed: tab.feed })}
            className="ds-chip"
            aria-current={state.feed === tab.feed ? "page" : undefined}
          >
            {tab.label}
          </Link>
        ))}
        {/* A plain GET form, so search works before the page's script loads. */}
        <form className="ds-find" role="search" action="/doctor-talk">
          {state.feed !== "latest" && <input type="hidden" name="feed" value={state.feed} />}
          {state.category && <input type="hidden" name="category" value={state.category} />}
          {state.format && <input type="hidden" name="format" value={state.format} />}
          {state.tag && <input type="hidden" name="tag" value={state.tag} />}
          <DsSearch />
          <input
            type="search"
            name="q"
            defaultValue={state.search ?? ""}
            maxLength={threadSearchMax}
            placeholder={copy.filters.search}
            aria-label={copy.filters.search}
          />
        </form>
      </div>
      <div className="ds-selectrow">
        <DsSliders />
        <label>
          <span className="dt-reader-only">{copy.v3.topic}</span>
          <select
            value={state.category ?? ""}
            onChange={(event) => go({ category: event.target.value || null })}
          >
            <option value="">{copy.v3.allTopics}</option>
            {categories.map((category) => (
              <option key={category.key} value={category.key}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="dt-reader-only">{copy.filters.format}</span>
          <select
            value={state.format ?? ""}
            onChange={(event) =>
              go({ format: (event.target.value || null) as ThreadFormat | null })
            }
          >
            <option value="">{copy.filters.allFormats}</option>
            {threadFormats.map((format) => (
              <option key={format} value={format}>
                {copy.filters.formats[format]}
              </option>
            ))}
          </select>
        </label>
        {filtered && (
          <Link href="/doctor-talk" className="ds-clear">
            {copy.filters.clear}
          </Link>
        )}
      </div>
      {(state.tag || state.search) && (
        <div className="ds-frow">
          {state.tag && (
            <Link
              href={talkFeedHref({ ...state, tag: null })}
              className="ds-chip"
              aria-label={copy.tags.removeFilter(tagName ?? "")}
            >
              {copy.tags.filterLabel(tagName ?? "")} ×
            </Link>
          )}
          {state.search && (
            <Link href={`/search?q=${encodeURIComponent(state.search)}`} className="ds-clear">
              {copy.filters.searchAll}
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * What a signed-out visitor sees where members get the composer and the
 * filters: the same panels, with every action opening sign-in.
 */
export function SignedOutBars() {
  const open = useSiteModal();
  const ask = (event: React.MouseEvent<HTMLButtonElement>) =>
    open("signUp", event.currentTarget);
  return (
    <>
      <section className="ds-compose ds-panel" aria-label={copy.v3.newPost}>
        <div className="ds-compose-main">
          <span className="ds-avatar">
            <DsPeople />
          </span>
          <div className="ds-compose-inner">
            <div className="ds-mini">
              <b>{copy.composer.label}</b>
            </div>
            <button type="button" className="ds-prompt" onClick={ask}>
              {copy.composer.prompt}
            </button>
          </div>
        </div>
        <div className="ds-compose-actions">
          {[
            { cls: "ds-mode-image", label: copy.composer.photoShort, Icon: DsPhoto },
            { cls: "ds-mode-video", label: copy.composer.linkShort, Icon: DsVideo },
            { cls: "ds-mode-poll", label: copy.composer.pollShort, Icon: DsPoll },
          ].map(({ cls, label, Icon }) => (
            <button
              key={cls}
              type="button"
              className={`ds-mode ${cls}`}
              aria-label={`${label} · ${copy.v3.signInNeeded}`}
              onClick={ask}
            >
              <Icon />
              {label}
              <small>
                <DsLock />
              </small>
            </button>
          ))}
        </div>
      </section>
      <section className="ds-filter ds-panel" aria-label={copy.filtersLabel}>
        <div className="ds-frow">
          <button type="button" className="ds-chip" aria-pressed="true">
            {copy.latest}
          </button>
          <button type="button" className="ds-chip" aria-pressed="false" onClick={ask}>
            {copy.following}
          </button>
          <button type="button" className="ds-chip" aria-pressed="false" onClick={ask}>
            {copy.filters.saved}
          </button>
        </div>
      </section>
    </>
  );
}
