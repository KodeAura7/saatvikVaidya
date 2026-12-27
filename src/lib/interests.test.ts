import { describe, expect, it } from "vitest";
import { interests as copy } from "@/content/interests";
import { cleanInterests, interestKeys, isInterestKey } from "./interests";

describe("interests", () => {
  it("offers the 14 website interests, each with wording", () => {
    expect(interestKeys).toHaveLength(14);
    expect(new Set(interestKeys).size).toBe(14);
    for (const key of interestKeys) expect(copy.options[key], key).toBeTruthy();
  });

  it("keeps only known, distinct interests in the site's order", () => {
    expect(cleanInterests(["books", "courses", "books", "hacker", 5, null, "personal_wellness"])).toEqual([
      "courses",
      "books",
      "personal_wellness",
    ]);
    expect(cleanInterests([])).toEqual([]);
    expect(isInterestKey("courses")).toBe(true);
    expect(isInterestKey("__proto__")).toBe(false);
  });
});
