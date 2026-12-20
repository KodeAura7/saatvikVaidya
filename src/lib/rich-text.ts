import sanitizeHtml from "sanitize-html";

// Cleans the rich text staff write for a course tab. Only plain formatting
// survives: no scripts, styles, event handlers or odd links. Run on the
// server before saving, and again before showing (so old rows stay safe).

const OWN_IMAGE = /^\/api\/course-files\/\d+$/;

export function cleanRichText(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "strong", "b", "em", "i", "u", "h2", "h3", "h4",
      "ul", "ol", "li", "blockquote", "hr", "a", "img",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["https"] },
    allowProtocolRelative: false,
    transformTags: {
      div: "p",
      h1: "h2",
      a: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, target: "_blank", rel: "noopener noreferrer nofollow" },
      }),
    },
    exclusiveFilter: (frame) =>
      frame.tag === "img" && !(OWN_IMAGE.test(frame.attribs.src ?? "") || /^https:\/\//.test(frame.attribs.src ?? "")),
  }).trim();
}

/** True when the cleaned text has nothing a reader would see. */
export function isEmptyRichText(html: string): boolean {
  return html.replace(/<(?!img)[^>]*>/g, "").replace(/&nbsp;|\s/g, "") === "" && !/<img\b/.test(html);
}
