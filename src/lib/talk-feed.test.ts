import { describe, expect, it } from "vitest";
import {
  activeFilterCount,
  emptyFeedState,
  feedOrderOf,
  parseFeedState,
  talkFeedHref,
} from "./talk-feed";

describe("talkFeedHref", () => {
  it("leaves out defaults and empty filters", () => {
    expect(talkFeedHref(emptyFeedState)).toBe("/doctor-talk");
    expect(talkFeedHref({ ...emptyFeedState, feed: "latest" })).toBe("/doctor-talk?feed=latest");
  });

  it("writes every filter that is set", () => {
    expect(
      talkFeedHref({
        ...emptyFeedState,
        feed: "saved",
        category: "kidney-care",
        format: "poll",
        search: "kapha & vata",
        tag: 7,
        discipline: "unani",
        postedBy: "students",
        date: "week",
        sort: "trending",
        verified: true,
        unanswered: true,
        references: true,
        collection: 4,
      }),
    ).toBe(
      "/doctor-talk?feed=saved&category=kidney-care&format=poll&q=kapha+%26+vata&tag=7&discipline=unani&by=students&date=week&sort=trending&verified=1&unanswered=1&refs=1&collection=4",
    );
  });

  it("keeps a collection only on the Saved tab", () => {
    expect(talkFeedHref({ ...emptyFeedState, feed: "latest", collection: 4 })).toBe("/doctor-talk?feed=latest");
  });
});

describe("parseFeedState", () => {
  it("round-trips an address", () => {
    const state = {
      ...emptyFeedState,
      feed: "questions" as const,
      discipline: "siddha" as const,
      postedBy: "official" as const,
      date: "month" as const,
      sort: "latest" as const,
      verified: true,
      references: true,
      search: "ashwagandha",
    };
    const url = new URL(talkFeedHref(state), "http://x");
    expect(parseFeedState(Object.fromEntries(url.searchParams))).toEqual(state);
  });

  it("falls back to the defaults for anything unknown", () => {
    expect(
      parseFeedState({ feed: "bogus", discipline: "magic", by: "x", date: "decade", sort: "random", format: "gif", tag: "-3", collection: "abc" }),
    ).toEqual(emptyFeedState);
  });

  it("starts on For You and reads the first value of a repeated parameter", () => {
    expect(parseFeedState({}).feed).toBe("for_you");
    expect(parseFeedState({ feed: ["saved", "latest"] }).feed).toBe("saved");
  });

  it("allows Relevance only with a search", () => {
    expect(parseFeedState({ sort: "relevance" }).sort).toBeNull();
    expect(parseFeedState({ sort: "relevance", q: "vata" }).sort).toBe("relevance");
  });

  it("reads a collection only on the Saved tab, and 'none' as not filed", () => {
    expect(parseFeedState({ feed: "saved", collection: "none" }).collection).toBe("none");
    expect(parseFeedState({ feed: "saved", collection: "9" }).collection).toBe(9);
    expect(parseFeedState({ feed: "latest", collection: "9" }).collection).toBeNull();
  });

  it("trims and limits the search text", () => {
    expect(parseFeedState({ q: "  vata  " }).search).toBe("vata");
    expect(parseFeedState({ q: "x".repeat(101) }).search).toBeNull();
  });
});

describe("feed order", () => {
  it("ranks For You, lists Latest by time, and puts a search by relevance", () => {
    expect(feedOrderOf({ feed: "for_you", sort: null, search: null })).toBe("for_you");
    expect(feedOrderOf({ feed: "latest", sort: null, search: null })).toBe("latest");
    expect(feedOrderOf({ feed: "questions", sort: null, search: null })).toBe("latest");
    expect(feedOrderOf({ feed: "for_you", sort: null, search: "vata" })).toBe("relevance");
    expect(feedOrderOf({ feed: "latest", sort: "latest", search: "vata" })).toBe("latest");
    expect(feedOrderOf({ feed: "for_you", sort: "trending", search: null })).toBe("trending");
  });
});

describe("activeFilterCount", () => {
  it("counts the filters, not the tab or the search", () => {
    expect(activeFilterCount({ ...emptyFeedState, feed: "saved", search: "x" })).toBe(0);
    expect(activeFilterCount({ ...emptyFeedState, discipline: "unani", verified: true, date: "today" })).toBe(3);
  });
});
