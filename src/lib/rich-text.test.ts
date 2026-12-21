import { describe, expect, it } from "vitest";
import { cleanRichText, isEmptyRichText } from "./rich-text";

describe("cleanRichText", () => {
  it("keeps simple formatting", () => {
    expect(cleanRichText("<p>Hello <strong>there</strong></p><ul><li>a</li></ul>")).toBe(
      "<p>Hello <strong>there</strong></p><ul><li>a</li></ul>",
    );
  });
  it("removes scripts, handlers and javascript links", () => {
    const out = cleanRichText(
      '<p onclick="x()">Hi</p><script>alert(1)</script><a href="javascript:alert(1)">bad</a><img src="x" onerror="y()">',
    );
    expect(out).not.toMatch(/script|onclick|onerror|javascript:/i);
  });
  it("opens links safely in a new tab", () => {
    expect(cleanRichText('<a href="https://example.com">x</a>')).toContain('rel="noopener noreferrer nofollow"');
  });
  it("keeps our own pictures only", () => {
    expect(cleanRichText('<img src="/api/course-files/12">')).toContain("/api/course-files/12");
    expect(cleanRichText('<img src="/etc/passwd">')).not.toContain("img");
  });
  it("turns divs into paragraphs", () => {
    expect(cleanRichText("<div>one</div>")).toBe("<p>one</p>");
  });
});

describe("isEmptyRichText", () => {
  it("sees empty markup as empty", () => {
    expect(isEmptyRichText("<p><br></p>")).toBe(true);
    expect(isEmptyRichText("<p>x</p>")).toBe(false);
    expect(isEmptyRichText('<img src="/api/course-files/1">')).toBe(false);
  });
});
