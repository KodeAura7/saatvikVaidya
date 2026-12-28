// Safe text for places outside the signed-in app: link previews (WhatsApp,
// Facebook, X), search snippets and share text. A post's words may carry
// markup, links, phone numbers, emails, prices and patient names; none of
// these may leave in a preview. Pure functions; no database.

/** Longest title and description a link preview carries. */
export const previewLimits = { title: 90, snippet: 150 } as const;

// Written out in the usual cases (Mr, mr, MR) because the capital-letter test
// for the name after it must stay case-sensitive.
const honorific = `(?:${["mr", "mrs", "ms", "miss", "shri", "shrimati", "smt", "sri", "kumari", "master", "baby"]
  .flatMap((word) => [word, word[0]!.toUpperCase() + word.slice(1), word.toUpperCase()])
  .join("|")})`;

const patterns: [RegExp, string][] = [
  // Markup and character references.
  [/<[^>]*>/g, " "],
  [/&(?:#\d+|#x[\da-f]+|[a-z]+);/gi, " "],
  // Addresses: links, bare domains, emails and handles.
  [/\b(?:https?:\/\/|www\.)\S+/gi, " "],
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, " "],
  [/\b[\w-]+(?:\.[\w-]+)*\.(?:com|in|org|net|co|io|app|me)\b\S*/gi, " "],
  [/(?:^|\s)@\w+/g, " "],
  // Phone numbers: seven or more digits, with spaces, dashes or brackets between.
  [/(?:\+\d{1,3}[\s-]?)?\(?\d[\d\s().-]{6,}\d/g, " "],
  // Prices.
  [/(?:₹|\brs\.?|\binr)\s*\d[\d,]*(?:\.\d+)?(?:\s*\/-)?/gi, " "],
  [/\b\d[\d,]*(?:\.\d+)?\s*(?:rupees|rs\b|\/-)/gi, " "],
  // Patient names: "patient name: Ramesh", "Mrs. Sharma", "Mr Ramesh Kumar".
  [/\b(?:patient\s+)?name\s*[:=-]\s*[^,.;\n]{1,40}/gi, " "],
  [new RegExp(`\\b${honorific}\\.?\\s+\\p{Lu}[\\p{L}]+(?:\\s+\\p{Lu}[\\p{L}]+)?`, "gu"), " "],
];

/** The text with markup, links, emails, phone numbers, prices and patient names taken out. */
export function stripPrivate(text: string): string {
  let out = text;
  for (const [pattern, replacement] of patterns) out = out.replace(pattern, replacement);
  return out.replace(/\s+/g, " ").trim();
}

/** Cuts at a word end within `max` characters and adds an ellipsis. */
function cut(text: string, max: number): string {
  if ([...text].length <= max) return text;
  const chars = [...text].slice(0, max).join("");
  const space = chars.lastIndexOf(" ");
  return `${(space > max * 0.6 ? chars.slice(0, space) : chars).trimEnd()}…`;
}

/** A short, safe snippet of a post's text (empty if nothing safe is left). */
export function safeSnippet(text: string, max: number = previewLimits.snippet): string {
  return cut(stripPrivate(text), max);
}

/** A safe title for a preview, or null if nothing is left. */
export function safeTitle(text: string, max: number = previewLimits.title): string | null {
  const clean = cut(stripPrivate(text), max);
  return clean.length > 0 ? clean : null;
}
