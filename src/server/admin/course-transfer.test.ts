import { describe, expect, it } from "vitest";
import type { SectionInput } from "@/lib/course-sections";
import { withoutOwnFiles } from "./course-transfer";

const section = (patch: Partial<SectionInput>): SectionInput => ({
  kind: "other",
  customName: "Docs",
  bodyHtml: "",
  media: null,
  active: true,
  inSidebar: false,
  layout: ["media", "text", "files", "buttons"],
  items: [],
  buttons: [],
  ...patch,
});

describe("importing a course from a file", () => {
  it("drops files that live on the other server but keeps https links and the layout", () => {
    const result = withoutOwnFiles(
      section({
        inSidebar: true,
        layout: ["buttons", "text", "media", "files"],
        bodyHtml: '<p>Hi</p><img src="/api/course-files/12">',
        media: { kind: "video", src: "/api/course-files/9", autoplay: true },
        items: [
          { id: "aaaa1111", type: "document", label: "Local", src: "/api/course-files/3" },
          { id: "bbbb2222", type: "link", label: "Web", src: "https://example.com/a" },
        ],
        buttons: [
          { label: "Get", action: "download", itemId: "aaaa1111" },
          { label: "Open", action: "preview", itemId: "bbbb2222" },
        ],
      }),
    );
    expect(result.media).toBeNull();
    expect(result.bodyHtml).toBe("<p>Hi</p>");
    expect(result.items.map((item) => item.id)).toEqual(["bbbb2222"]);
    expect(result.buttons.map((button) => button.itemId)).toEqual(["bbbb2222"]);
    expect(result.inSidebar).toBe(true);
    expect(result.layout[0]).toBe("buttons");
  });

  it("keeps an https video and its autoplay choice", () => {
    const result = withoutOwnFiles(section({ media: { kind: "video", src: "https://example.com/v.mp4", autoplay: true } }));
    expect(result.media).toEqual({ kind: "video", src: "https://example.com/v.mp4", autoplay: true });
  });
});
