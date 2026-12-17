import { describe, expect, it } from "vitest";
import { isIconValue, resolveIcon } from "./category-icons";

describe("category icons", () => {
  it("accepts a built-in key or a small image data URL, and nothing else", () => {
    expect(isIconValue("leaf")).toBe(true);
    expect(isIconValue("data:image/png;base64,iVBORw0KGgo=")).toBe(true);
    expect(isIconValue("nope")).toBe(false);
    expect(isIconValue("data:text/html;base64,PHNjcmlwdD4=")).toBe(false);
    expect(isIconValue("https://example.com/x.png")).toBe(false);
    expect(isIconValue(`data:image/png;base64,${"A".repeat(90_000)}`)).toBe(false);
  });

  it("falls back to the category key's icon, then the tablet", () => {
    expect(resolveIcon(null, "avaleha").tone).toBe("paste");
    expect(resolveIcon(null, "something-new").tone).toBe("tabs");
    expect(resolveIcon("data:image/png;base64,iVBORw0KGgo=", "x").image).toBeTruthy();
  });
});
