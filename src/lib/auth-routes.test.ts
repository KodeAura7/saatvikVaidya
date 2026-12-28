import { describe, expect, it } from "vitest";
import { safeNextPath, signInPath, signUpPath } from "./auth-routes";

describe("safeNextPath (no open redirects)", () => {
  it("accepts same-site paths, with query and hash", () => {
    for (const ok of [
      "/",
      "/doctor-talk",
      "/doctor-talk/12",
      "/courses/ayurveda-basics?tab=reviews",
      "/launch/some-product#details",
      "/%2F/evil.example",
    ]) {
      expect(safeNextPath(ok), ok).toBe(ok);
    }
  });

  it("rejects other origins, protocol-relative and scripted targets", () => {
    for (const bad of [
      "https://evil.example",
      "http://evil.example/path",
      "//evil.example",
      "///evil.example",
      "/\\evil.example",
      "\\\\evil.example",
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      "data:text/html,hi",
      "evil.example",
      "doctor-talk",
      "/ //evil.example",
      "/\t/evil.example",
      "/\n/evil.example",
      "/path with space",
      "",
      "/" + "a".repeat(250),
    ]) {
      expect(safeNextPath(bad), JSON.stringify(bad)).toBeNull();
    }
    expect(safeNextPath(null)).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
  });

  it("builds sign-in and sign-up links that carry only a safe return path", () => {
    expect(signInPath("/doctor-talk/12")).toBe("/?auth=sign-in&next=%2Fdoctor-talk%2F12");
    expect(signUpPath("/courses/x?tab=a")).toBe("/?auth=sign-up&next=%2Fcourses%2Fx%3Ftab%3Da");
    expect(signInPath("//evil.example")).toBe("/?auth=sign-in");
    expect(signUpPath("https://evil.example")).toBe("/?auth=sign-up");
    // What the sign-in modal reads back is the same path.
    const url = new URL(signInPath("/doctor-talk/12?x=1#reply"), "http://localhost");
    expect(safeNextPath(url.searchParams.get("next"))).toBe("/doctor-talk/12?x=1#reply");
  });
});
