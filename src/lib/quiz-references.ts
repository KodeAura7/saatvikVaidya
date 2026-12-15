// "Further reading" links on a quiz. Stored as text, one link per line:
// "Label | https://example.org/page" or just "https://example.org/page".

export type ReferenceLink = { label: string; url: string };

export const MAX_REFERENCE_LINKS = 8;

function parseLine(line: string): ReferenceLink | null {
  const bar = line.indexOf("|");
  const label = (bar === -1 ? "" : line.slice(0, bar)).trim();
  const raw = (bar === -1 ? line : line.slice(bar + 1)).trim();
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  return { label: label.slice(0, 120) || url.hostname.replace(/^www\./, ""), url: url.toString() };
}

/** The links in `text`, or null when any non-blank line isn't a http(s) link or there are too many. */
export function parseReferences(text: string | null | undefined): ReferenceLink[] | null {
  const lines = (text ?? "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length > MAX_REFERENCE_LINKS) return null;
  const links: ReferenceLink[] = [];
  for (const line of lines) {
    const link = parseLine(line);
    if (!link) return null;
    links.push(link);
  }
  return links;
}

/** The links to show; lines that aren't valid are skipped. */
export function readReferences(text: string | null | undefined): ReferenceLink[] {
  return (text ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map(parseLine)
    .filter((link): link is ReferenceLink => link !== null)
    .slice(0, MAX_REFERENCE_LINKS);
}
