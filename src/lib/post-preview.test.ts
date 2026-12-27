import { describe, expect, it } from "vitest";
import { previewLimits, safeSnippet, safeTitle, stripPrivate } from "./post-preview";

describe("safe post text", () => {
  it("strips markup, links, emails, phone numbers, prices and patient names", () => {
    const dirty =
      "<b>Case</b> of Amavata. Patient name: Ramesh Kumar, call +91 98765 43210 or 022-2345-6789, " +
      "mail ramesh@example.com, see https://example.com/x and www.clinic.in. Fee Rs. 1,500/- or ₹2000. " +
      "Mrs. Sharma improved &amp; @drhandle agrees.";
    const clean = stripPrivate(dirty);
    expect(clean).toContain("Case");
    expect(clean).toContain("Amavata");
    expect(clean).toContain("improved");
    for (const leak of ["<b>", "Ramesh", "9876", "2345", "@example", "https", "www.", "clinic.in", "1,500", "2000", "Sharma", "&amp;", "@drhandle"]) {
      expect(clean).not.toContain(leak);
    }
  });

  it("cuts a long snippet at a word end with an ellipsis", () => {
    const long = Array.from({ length: 80 }, (_, i) => `word${i}`).join(" ");
    const snippet = safeSnippet(long);
    expect([...snippet].length).toBeLessThanOrEqual(previewLimits.snippet + 1);
    expect(snippet.endsWith("…")).toBe(true);
    expect(snippet).not.toMatch(/\s…$/);
  });

  it("keeps a short, clean text as it is and gives no title for an empty one", () => {
    expect(safeSnippet("Triphala for constipation")).toBe("Triphala for constipation");
    expect(safeTitle("https://example.com 9876543210")).toBeNull();
    expect(safeTitle("Triphala dose")).toBe("Triphala dose");
  });
});
