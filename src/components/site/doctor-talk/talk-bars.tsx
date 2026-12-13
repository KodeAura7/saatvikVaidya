"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { threads as copy } from "@/content/threads";
import { useSiteModal } from "../site-modals";
import { DsLock, DsPeople, DsPhoto, DsPoll, DsSliders, DsVideo } from "./ds-icons";

/**
 * The Dr. Talk filter panel in the client's v10 look: Latest and Following
 * chips, and a topic drop-down. Choosing a topic opens that category.
 */
export function TalkFilters({
  categories,
  current,
  following,
}: {
  categories: { key: string; name: string }[];
  current: string | null;
  following: boolean;
}) {
  const router = useRouter();
  return (
    <section className="ds-filter ds-panel" aria-label={copy.filtersLabel}>
      <div className="ds-frow">
        <Link
          href="/doctor-talk"
          className="ds-chip"
          aria-pressed={current === null && !following}
          aria-current={current === null && !following ? "page" : undefined}
        >
          {copy.latest}
        </Link>
        <Link
          href="/doctor-talk?feed=following"
          className="ds-chip"
          aria-pressed={following}
          aria-current={following ? "page" : undefined}
        >
          {copy.following}
        </Link>
      </div>
      <div className="ds-selectrow">
        <DsSliders />
        <label>
          <span className="dt-reader-only">{copy.v3.topic}</span>
          <select
            value={current ?? ""}
            onChange={(event) =>
              router.push(
                event.target.value
                  ? `/doctor-talk?category=${encodeURIComponent(event.target.value)}`
                  : "/doctor-talk",
              )
            }
          >
            <option value="">{copy.v3.allTopics}</option>
            {categories.map((category) => (
              <option key={category.key} value={category.key}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
      </div>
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
        </div>
      </section>
    </>
  );
}
