import { describe, expect, it } from "vitest";
import { splitLinks, talkFeedHref, videoEmbed } from "./threads";

// Pasted links in thread text: found, cleaned of sentence punctuation, and
// only ever http or https.

describe("splitLinks", () => {
  it("leaves text without links alone", () => {
    expect(splitLinks("No links here.")).toEqual([{ type: "text", value: "No links here." }]);
  });

  it("finds http, https and www links in running text", () => {
    expect(splitLinks("See https://example.com/a?b=1 and www.ayush.gov.in today")).toEqual([
      { type: "text", value: "See " },
      { type: "link", value: "https://example.com/a?b=1", href: "https://example.com/a?b=1" },
      { type: "text", value: " and " },
      { type: "link", value: "www.ayush.gov.in", href: "https://www.ayush.gov.in/" },
      { type: "text", value: " today" },
    ]);
  });

  it("keeps sentence punctuation and an outer bracket out of the link", () => {
    expect(splitLinks("(read http://a.org/x.)")).toEqual([
      { type: "text", value: "(read " },
      { type: "link", value: "http://a.org/x", href: "http://a.org/x" },
      { type: "text", value: ".)" },
    ]);
    expect(splitLinks("https://en.wikipedia.org/wiki/Neem_(tree)")[0]).toMatchObject({
      value: "https://en.wikipedia.org/wiki/Neem_(tree)",
    });
  });

  it("never links other schemes", () => {
    for (const text of ["javascript:alert(1)", "data:text/html,hi", "ftp://a.org"]) {
      expect(splitLinks(text)).toEqual([{ type: "text", value: text }]);
    }
  });
});

// Shared videos play inside the talk: only real YouTube and Facebook video
// links become a player, always on https and YouTube's no-cookie domain.
describe("videoEmbed", () => {
  const yt = (query: string) =>
    `https://www.youtube-nocookie.com/embed/LDWXx0nfitU?autoplay=1&playsinline=1&rel=0${query}`;

  it("plays YouTube watch, short, shorts, live and embed links", () => {
    for (const link of [
      "https://www.youtube.com/watch?v=LDWXx0nfitU",
      "https://m.youtube.com/watch?v=LDWXx0nfitU&feature=share",
      "https://youtu.be/LDWXx0nfitU?si=abc",
      "https://www.youtube.com/shorts/LDWXx0nfitU",
      "https://www.youtube.com/live/LDWXx0nfitU",
      "http://youtube.com/embed/LDWXx0nfitU",
    ])
      expect(videoEmbed(link)).toEqual({ provider: "youtube", src: yt("") });
  });

  it("keeps a YouTube start time", () => {
    expect(videoEmbed("https://youtu.be/LDWXx0nfitU?t=90")?.src).toBe(yt("&start=90"));
    expect(videoEmbed("https://www.youtube.com/watch?v=LDWXx0nfitU&t=1m5s")?.src).toBe(
      yt("&start=65"),
    );
  });

  it("plays Facebook video links through Facebook's player", () => {
    const embed = videoEmbed("https://www.facebook.com/page/videos/1234567890/");
    expect(embed?.provider).toBe("facebook");
    const src = new URL(embed?.src ?? "");
    expect(src.origin + src.pathname).toBe("https://www.facebook.com/plugins/video.php");
    expect(src.searchParams.get("href")).toBe("https://www.facebook.com/page/videos/1234567890/");
    expect(videoEmbed("https://fb.watch/abcDEF/")?.provider).toBe("facebook");
  });

  it("leaves other links as link cards", () => {
    for (const link of [
      "https://www.youtube.com/channel/UC123",
      "https://www.youtube.com/watch?v=short",
      "https://www.youtube.com/watch?v=LDWXx0nfitU\"><script>",
      "https://youtube.com.evil.example/watch?v=LDWXx0nfitU",
      "https://www.facebook.com/somepage/posts/123",
      "https://www.instagram.com/reel/abc/",
      "javascript:alert(1)",
      "not a link",
    ])
      expect(videoEmbed(link)).toBeNull();
  });
});

describe("talkFeedHref", () => {
  it("keeps only the filters that are set", () => {
    expect(
      talkFeedHref({ feed: "latest", category: null, format: null, search: null, tag: null }),
    ).toBe("/doctor-talk");
    expect(
      talkFeedHref({ feed: "saved", category: "kidney-care", format: "poll", search: "kapha & vata", tag: 7 }),
    ).toBe("/doctor-talk?feed=saved&category=kidney-care&format=poll&q=kapha+%26+vata&tag=7");
  });
});
