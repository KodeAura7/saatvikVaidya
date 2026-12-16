import { describe, expect, it } from "vitest";
import {
  batchKey,
  batchLabel,
  filterResources,
  isResourceUrl,
  learnerShortName,
  learningTabHref,
  parseLearningQuery,
  resourceTopics,
  type ResourceItem,
} from "./learning";

const item = (over: Partial<ResourceItem>): ResourceItem => ({
  key: "k",
  title: "Title",
  description: null,
  type: "pdf",
  topic: "Kidney care",
  href: "https://example.test/a.pdf",
  external: true,
  ...over,
});

describe("the /courses query", () => {
  it("reads the tab and filters, and falls back on bad values", () => {
    expect(parseLearningQuery({})).toEqual({ tab: "courses", q: "", type: null, topic: null, course: null });
    expect(
      parseLearningQuery({ tab: "resources", q: "  agni ", type: "video", topic: "Diet", course: "kidney-care" }),
    ).toEqual({ tab: "resources", q: "agni", type: "video", topic: "Diet", course: "kidney-care" });
    expect(parseLearningQuery({ tab: "teach", type: "exe", course: "../x", q: "x".repeat(200) })).toEqual({
      tab: "courses",
      q: "",
      type: null,
      topic: null,
      course: null,
    });
    expect(parseLearningQuery({ tab: ["live", "batches"] }).tab).toBe("live");
  });

  it("builds tab links", () => {
    expect(learningTabHref("courses")).toBe("/courses");
    expect(learningTabHref("classroom")).toBe("/courses?tab=classroom");
    expect(learningTabHref("batches", { course: "abc" })).toBe("/courses?tab=batches&course=abc");
  });
});

describe("resource search and filters", () => {
  const items = [
    item({ key: "a", title: "Renal diet guide", topic: "Kidney care" }),
    item({ key: "b", title: "Agni basics", description: "Video on digestion", type: "video", topic: "Digestive health" }),
    item({ key: "c", title: "Handbook", type: "ebook", topic: "Ebooks" }),
  ];

  it("matches every search word in the title, description or topic, any case", () => {
    expect(filterResources(items, { q: "DIET renal", type: null, topic: null }).map((i) => i.key)).toEqual(["a"]);
    expect(filterResources(items, { q: "digestion", type: null, topic: null }).map((i) => i.key)).toEqual(["b"]);
    expect(filterResources(items, { q: "kidney", type: null, topic: null }).map((i) => i.key)).toEqual(["a"]);
    expect(filterResources(items, { q: "", type: null, topic: null })).toHaveLength(3);
  });

  it("filters by type and topic", () => {
    expect(filterResources(items, { q: "", type: "ebook", topic: null }).map((i) => i.key)).toEqual(["c"]);
    expect(filterResources(items, { q: "", type: null, topic: "digestive HEALTH" }).map((i) => i.key)).toEqual(["b"]);
    expect(filterResources(items, { q: "agni", type: "pdf", topic: null })).toEqual([]);
  });

  it("lists topics once, A to Z", () => {
    expect(resourceTopics([...items, item({ topic: "kidney care" })])).toEqual([
      "Digestive health",
      "Ebooks",
      "Kidney care",
    ]);
  });

  it("accepts http(s) addresses and site paths only", () => {
    for (const ok of ["https://ayush.gov.in", "http://example.test/a.pdf", "/media/guide.pdf"]) {
      expect(isResourceUrl(ok)).toBe(true);
    }
    for (const bad of ["javascript:alert(1)", "//evil.test/x", "ftp://x.test", "https://localhost", "guide.pdf", "/a b"]) {
      expect(isResourceUrl(bad)).toBe(false);
    }
  });
});

describe("learners in public lists", () => {
  it("shows first name and last initial, keeping a title", () => {
    expect(learnerShortName("Asha Rao")).toBe("Asha R.");
    expect(learnerShortName("Dr Asha Kumari Rao")).toBe("Dr Asha R.");
    expect(learnerShortName("Dr. Vikram")).toBe("Dr. Vikram");
    expect(learnerShortName("meena")).toBe("meena");
    expect(learnerShortName("  ")).toBe("Learner");
  });

  it("groups by India-time month", () => {
    // 31 Dec 2026, 20:00 UTC is 1 Jan 2027 in India.
    const date = new Date("2026-12-31T20:00:00Z");
    expect(batchKey(date)).toBe("2027-01");
    expect(batchLabel(date)).toBe("January 2027");
    expect(batchKey(new Date("2026-03-10T05:00:00Z"))).toBe("2026-03");
  });
});
