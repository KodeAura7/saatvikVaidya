import { describe, expect, it } from "vitest";
import { MAX_REFERENCE_LINKS, parseReferences, readReferences } from "./quiz-references";

describe("further reading links", () => {
  it("reads 'Label | link' and bare links, one per line", () => {
    expect(parseReferences("Guide | https://example.org/a\nhttps://www.example.com/b\n\n")).toEqual([
      { label: "Guide", url: "https://example.org/a" },
      { label: "example.com", url: "https://www.example.com/b" },
    ]);
    expect(parseReferences("")).toEqual([]);
    expect(parseReferences(null)).toEqual([]);
  });

  it("refuses anything that is not a web link, or too many lines", () => {
    expect(parseReferences("javascript:alert(1)")).toBeNull();
    expect(parseReferences("Label | not a link")).toBeNull();
    expect(parseReferences("ftp://example.org/file")).toBeNull();
    expect(parseReferences(Array(MAX_REFERENCE_LINKS + 1).fill("https://example.org").join("\n"))).toBeNull();
  });

  it("skips bad lines when showing", () => {
    expect(readReferences("javascript:alert(1)\nOk | https://example.org")).toEqual([{ label: "Ok", url: "https://example.org/" }]);
  });
});
