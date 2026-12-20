import { describe, expect, it } from "vitest";
import { legacySections } from "./course-legacy";

const empty = {
  audience: null, explore: null, takeaway: null, programmeStatus: null,
  overviewNote: null, videoUrl: null, documentsNote: null, documentLabel: null, documentUrl: null,
};

describe("legacySections", () => {
  it("makes nothing from an empty course", () => {
    expect(legacySections(empty)).toEqual([]);
  });
  it("turns old fields into tabs and escapes text", () => {
    const tabs = legacySections({
      ...empty,
      audience: "Doctors <b>only</b>",
      explore: "One\nTwo",
      videoUrl: "https://youtu.be/abc",
      documentUrl: "https://example.com/a.pdf",
    });
    expect(tabs.map((t) => t.kind)).toEqual(["audience", "explore", "overview", "documents"]);
    expect(tabs[0]!.bodyHtml).toBe("<p>Doctors &lt;b&gt;only&lt;/b&gt;</p>");
    expect(tabs[1]!.bodyHtml).toBe("<ul><li>One</li><li>Two</li></ul>");
    expect(tabs[2]!.buttons[0]!.itemId).toBe(tabs[2]!.items[0]!.id);
  });
});
