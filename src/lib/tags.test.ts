import { describe, expect, it } from "vitest";
import { normaliseTerm, searchWordsOf } from "./search-text";
import { maxTagsPerThread, suggestTopicKey, tagFeedHref } from "./tags";

describe("suggestTopicKey", () => {
  it("points to the topic the words fit, preferring the specific one over a question", () => {
    expect(suggestTopicKey("A Shirodhara session for sleep: what oil do you use?")).toBe("panchakarma-therapies");
    expect(suggestTopicKey("Which ministry of AYUSH notification came out today")).toBe("ayush-news-updates");
    expect(suggestTopicKey("Can anyone help with this? Please advise")).toBe("ask-a-question");
  });

  it("gives nothing for short or unrelated text", () => {
    expect(suggestTopicKey("hello")).toBeNull();
    expect(suggestTopicKey("zzzz qqqq wwww eeee rrrr")).toBeNull();
  });
});

describe("tags", () => {
  it("allows three tags and links to a single-tag feed", () => {
    expect(maxTagsPerThread).toBe(3);
    expect(tagFeedHref(7)).toBe("/doctor-talk?tag=7");
  });
});

describe("normaliseTerm", () => {
  it("makes spellings comparable", () => {
    expect(normaliseTerm("  Harad  ")).toBe("harad");
    expect(normaliseTerm("हरड़")).toBe(normaliseTerm("हरड़"));
    expect(normaliseTerm("Harrison’s")).toBe("harrison's");
    expect(searchWordsOf("Sir-Dard, बुखार!")).toEqual(["sir", "dard", "बुखार"]);
  });
});
