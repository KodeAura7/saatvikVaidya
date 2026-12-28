import Link from "next/link";
import { followTopicAction } from "@/app/(site)/doctor-talk/actions";
import { threads as copy } from "@/content/threads";
import {
  activeFilterCount,
  feedDates,
  feedDisciplines,
  feedPostedBy,
  feedSorts,
  feedTabs,
  talkFeedHref,
  type TalkFeedState,
} from "@/lib/talk-feed";
import { threadFormats, threadSearchMax } from "@/lib/threads";
import type { FollowSuggestions } from "@/server/threads/topics";
import { FollowButton } from "./follow-button";
import { DsSearch } from "./ds-icons";
import { TagField } from "./tag-field";

const c = copy.feed;

/** The five tabs. Each is a link to the same feed on that tab (the filters carry over). */
export function FeedTabs({ state }: { state: TalkFeedState }) {
  return (
    <nav className="tf-tabs ds-panel" aria-label={c.tabsLabel}>
      {feedTabs.map((tab) => (
        <Link
          key={tab}
          href={talkFeedHref({ ...state, feed: tab, collection: null })}
          className="ds-chip"
          aria-current={state.feed === tab ? "page" : undefined}
        >
          {c.tabs[tab]}
        </Link>
      ))}
    </nav>
  );
}

/** Hidden inputs that carry the current state through a GET form, minus the fields the form edits itself. */
function CarriedState({ state, skip }: { state: TalkFeedState; skip: readonly string[] }) {
  const fields: [string, string | null][] = [
    ["feed", state.feed === "for_you" ? null : state.feed],
    ["q", state.search],
    ["category", state.category],
    ["format", state.format],
    ["tag", state.tag ? String(state.tag) : null],
    ["discipline", state.discipline],
    ["by", state.postedBy],
    ["date", state.date],
    ["sort", state.sort],
    ["verified", state.verified ? "1" : null],
    ["unanswered", state.unanswered ? "1" : null],
    ["refs", state.references ? "1" : null],
    ["collection", state.feed === "saved" && state.collection !== null ? String(state.collection) : null],
  ];
  return (
    <>
      {fields
        .filter(([name, value]) => value !== null && !skip.includes(name))
        .map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value ?? ""} />
        ))}
    </>
  );
}

/** Search discussions: a plain GET form, so it works before the page's script loads. */
export function FeedSearch({ state }: { state: TalkFeedState }) {
  return (
    <>
    <form className="tf-search ds-panel" role="search" action="/doctor-talk">
      <CarriedState state={state} skip={["q"]} />
      <label>
        <DsSearch />
        <input
          type="search"
          name="q"
          defaultValue={state.search ?? ""}
          maxLength={threadSearchMax}
          placeholder={c.searchPlaceholder}
          aria-label={c.searchLabel}
        />
      </label>
      <button type="submit">{c.searchSubmit}</button>
    </form>
    <Link
      className="tf-search-all"
      href={state.search ? `/search?${new URLSearchParams({ q: state.search }).toString()}` : "/search"}
    >
      {copy.filters.searchAll}
    </Link>
    </>
  );
}

function Choice({
  name,
  value,
  label,
  checked,
}: {
  name: string;
  value: string;
  label: string;
  checked: boolean;
}) {
  return (
    <label className="tf-radio">
      <input type="radio" name={name} value={value} defaultChecked={checked} />
      <span>{label}</span>
    </label>
  );
}

/** The state with every filter cleared; the tab, the search and the collection stay. */
export function resetFilters(state: TalkFeedState): TalkFeedState {
  return {
    ...state,
    category: null,
    format: null,
    tag: null,
    discipline: null,
    postedBy: null,
    date: null,
    sort: null,
    verified: false,
    unanswered: false,
    references: false,
  };
}

/** Everything that narrows the feed, cleared (search too): "Clear Filters". */
export const clearAll = (state: TalkFeedState): TalkFeedState => ({ ...resetFilters(state), search: null });

/**
 * The Filters panel: Discipline, Topic and tag, Posted By, Date, order, and
 * a collapsed "More filters" group. A plain GET form: "Apply Filters"
 * submits it, "Reset All" is a link that clears every filter.
 */
export function FeedFilters({
  state,
  categories,
  tagName,
}: {
  state: TalkFeedState;
  categories: { key: string; name: string }[];
  tagName: string | null;
}) {
  const count = activeFilterCount(state);
  const questions = state.feed === "questions";
  const moreActive = state.verified || state.unanswered || state.references || state.format;
  const defaultSort = state.feed === "for_you" ? "for_you" : "latest";
  const otherSorts = feedSorts.filter(
    (sort) => sort !== "latest" && (sort !== "relevance" || state.search),
  );
  return (
    <details className="tf-filters ds-panel" open={count > 0 || undefined}>
      <summary>{c.filtersToggle(count)}</summary>
      <form action="/doctor-talk" className="tf-form" aria-label={c.filtersPanel}>
        <CarriedState
          state={state}
          skip={["category", "format", "tag", "discipline", "by", "date", "sort", "verified", "unanswered", "refs"]}
        />
        <div className="tf-grid">
          <label className="tf-field">
            {c.groups.discipline}
            <select name="discipline" defaultValue={state.discipline ?? ""}>
              <option value="">{c.allSystems}</option>
              {feedDisciplines.map((discipline) => (
                <option key={discipline} value={discipline}>
                  {c.disciplines[discipline]}
                </option>
              ))}
            </select>
          </label>
          {!questions && (
            <label className="tf-field">
              {c.groups.topic}
              <select name="category" defaultValue={state.category ?? ""}>
                <option value="">{c.allTopics}</option>
                {categories.map((category) => (
                  <option key={category.key} value={category.key}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <TagField initial={state.tag ? { id: state.tag, name: tagName ?? "" } : null} />
          <label className="tf-field">
            {c.groups.postedBy}
            <select name="by" defaultValue={state.postedBy ?? ""}>
              <option value="">{c.everyone}</option>
              {feedPostedBy.map((by) => (
                <option key={by} value={by}>
                  {c.postedBy[by]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset className="tf-radios">
          <legend>{c.groups.date}</legend>
          <Choice name="date" value="" label={c.anytime} checked={!state.date} />
          {feedDates.map((date) => (
            <Choice key={date} name="date" value={date} label={c.dates[date]} checked={state.date === date} />
          ))}
        </fieldset>
        <fieldset className="tf-radios">
          <legend>{c.groups.order}</legend>
          <Choice name="sort" value="" label={c.sorts[defaultSort]} checked={!state.sort} />
          {state.feed === "for_you" && (
            <Choice name="sort" value="latest" label={c.sorts.latest} checked={state.sort === "latest"} />
          )}
          {otherSorts.map((sort) => (
            <Choice key={sort} name="sort" value={sort} label={c.sorts[sort]} checked={state.sort === sort} />
          ))}
        </fieldset>
        <details className="tf-more" open={moreActive ? true : undefined}>
          <summary>{c.groups.more}</summary>
          <div className="tf-checks">
            <label className="tf-check">
              <input type="checkbox" name="verified" value="1" defaultChecked={state.verified} />
              {c.verified}
            </label>
            <label className="tf-check">
              <input type="checkbox" name="unanswered" value="1" defaultChecked={state.unanswered} />
              {c.unanswered}
            </label>
            <p className="tf-hint">{c.unansweredRule}</p>
            <label className="tf-check">
              <input type="checkbox" name="refs" value="1" defaultChecked={state.references} />
              {c.references}
            </label>
            <p className="tf-hint">{c.referencesRule}</p>
          </div>
          <fieldset className="tf-radios">
            <legend>{c.groups.contentType}</legend>
            <Choice name="format" value="" label={copy.filters.allFormats} checked={!state.format} />
            {threadFormats.map((format) => (
              <Choice
                key={format}
                name="format"
                value={format}
                label={copy.filters.formats[format]}
                checked={state.format === format}
              />
            ))}
          </fieldset>
        </details>
        <div className="tf-actions">
          <button type="submit" className="tf-apply">
            {c.apply}
          </button>
          <Link href={talkFeedHref(resetFilters(state))} className="tf-reset">
            {c.reset}
          </Link>
        </div>
      </form>
    </details>
  );
}

/** Active filters, each a link that removes just that one. */
export function ActiveFilters({
  state,
  categories,
  tagName,
}: {
  state: TalkFeedState;
  categories: { key: string; name: string }[];
  tagName: string | null;
}) {
  const chips: { key: string; label: string; next: TalkFeedState }[] = [];
  const add = (key: string, label: string, patch: Partial<TalkFeedState>) =>
    chips.push({ key, label, next: { ...state, ...patch } });
  if (state.search) add("q", c.searchChip(state.search), { search: null });
  if (state.discipline) add("discipline", c.disciplines[state.discipline], { discipline: null });
  if (state.category && state.feed !== "questions") {
    add("category", categories.find((cat) => cat.key === state.category)?.name ?? state.category, {
      category: null,
    });
  }
  if (state.tag) add("tag", c.tagChip(tagName ?? ""), { tag: null });
  if (state.postedBy) add("by", c.postedBy[state.postedBy], { postedBy: null });
  if (state.date) add("date", c.dates[state.date], { date: null });
  if (state.sort) add("sort", c.sorts[state.sort], { sort: null });
  if (state.verified) add("verified", c.verified, { verified: false });
  if (state.unanswered) add("unanswered", c.unanswered, { unanswered: false });
  if (state.references) add("refs", c.references, { references: false });
  if (state.format) add("format", copy.filters.formats[state.format], { format: null });
  if (chips.length === 0) return null;
  return (
    <ul className="tf-chips ds-panel" aria-label={c.activeLabel} style={{ paddingTop: "0.8rem" }}>
      {chips.map((chip) => (
        <li key={chip.key}>
          <Link href={talkFeedHref(chip.next)} className="tf-chip" aria-label={c.removeFilter(chip.label)}>
            {chip.label} <span aria-hidden>×</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** On the Questions tab: a one-tap Unanswered filter. */
export function QuestionsBar({ state }: { state: TalkFeedState }) {
  return (
    <div className="tf-sub ds-panel" style={{ paddingTop: "0.6rem" }}>
      <Link
        href={talkFeedHref({ ...state, unanswered: !state.unanswered })}
        className="ds-chip"
        aria-current={state.unanswered ? "page" : undefined}
      >
        {c.unanswered}
      </Link>
      <span className="tf-note">{c.unansweredRule}</span>
    </div>
  );
}

/** Follow / Unfollow a topic: a plain form. */
export function FollowTopicButton({
  topicKey,
  name,
  following,
}: {
  topicKey: string;
  name: string;
  following: boolean;
}) {
  return (
    <form action={followTopicAction}>
      <input type="hidden" name="topic" value={topicKey} />
      <input type="hidden" name="intent" value={following ? "unfollow" : "follow"} />
      <button
        type="submit"
        className="tf-small"
        aria-pressed={following}
        aria-label={following ? c.unfollowTopic(name) : c.followTopic(name)}
      >
        {following ? c.followingTopic : c.followTopicShort}
      </button>
    </form>
  );
}

/** The topic currently filtered, with its Follow button (where members follow a topic from). */
export function TopicFollowBar({
  state,
  categories,
  followedKeys,
}: {
  state: TalkFeedState;
  categories: { key: string; name: string }[];
  followedKeys: string[];
}) {
  const topic = categories.find((category) => category.key === state.category);
  if (!topic || state.feed === "questions") return null;
  return (
    <div className="tf-sub ds-panel" style={{ paddingTop: "0.6rem" }}>
      <strong>{topic.name}</strong>
      <FollowTopicButton topicKey={topic.key} name={topic.name} following={followedKeys.includes(topic.key)} />
    </div>
  );
}

/** What an empty Following tab offers: people and topics to follow. */
export function FollowSuggestionsPanel({ suggestions }: { suggestions: FollowSuggestions }) {
  return (
    <section className="tf-suggest ds-panel" aria-labelledby="follow-suggest-title">
      <h2 id="follow-suggest-title">{c.suggest.title}</h2>
      <p className="tf-note">{c.suggest.text}</p>
      <div>
        <h3>{c.suggest.accounts}</h3>
        {suggestions.accounts.length === 0 ? (
          <p className="tf-note">{c.suggest.noAccounts}</p>
        ) : (
          <ul className="tf-people">
            {suggestions.accounts.map((author) => (
              <li key={author.id} className="tf-person">
                <span>
                  {author.name}
                  <small>{author.official ? copy.identity.official : author.categoryLabel}</small>
                </span>
                <FollowButton userId={author.id} name={author.name} following={false} size="sm" />
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <h3>{c.suggest.topics}</h3>
        <ul className="tf-topics">
          {suggestions.topics.map((topic) => (
            <li key={topic.key} className="tf-topic">
              <span>{topic.name}</span>
              <FollowTopicButton topicKey={topic.key} name={topic.name} following={false} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
