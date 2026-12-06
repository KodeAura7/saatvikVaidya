import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { threadImageUpload, youtubeVideoId } from "@/lib/threads";
import { checkUpload } from "@/server/storage/files";

// The preview of a link on a talk: a title and a thumbnail image. YouTube
// links need no page fetch (fixed thumbnail address). Other links read the
// page's og:image and og:title. The address comes from a member, so the fetch
// is guarded: http(s) only, public addresses only (checked after DNS and on
// every redirect), short time limit, small size limit. Nothing here throws;
// a link with no preview is still posted, as a plain link card.

export type LinkPreview = {
  title: string | null;
  image: {
    bytes: Uint8Array;
    contentType: string;
    extension: string;
  } | null;
};

const TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;
const MAX_PAGE_BYTES = 512 * 1024;

/** True for loopback, private, link-local and other non-public addresses. */
export function isPrivateAddress(address: string): boolean {
  const mapped = address.toLowerCase().replace(/^::ffff:/, "");
  if (isIP(mapped) === 4) {
    const [a, b] = mapped.split(".").map(Number) as [number, number];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      a >= 224
    );
  }
  if (isIP(mapped) === 6) {
    return (
      mapped === "::" ||
      mapped === "::1" ||
      /^f[cd]/.test(mapped) ||
      /^fe[89ab]/.test(mapped) ||
      mapped.startsWith("ff")
    );
  }
  return true;
}

async function isPublicUrl(url: URL): Promise<boolean> {
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (url.port && url.port !== "80" && url.port !== "443") return false;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  try {
    const addresses = isIP(host)
      ? [{ address: host }]
      : await lookup(host, { all: true });
    return (
      addresses.length > 0 &&
      addresses.every(({ address }) => !isPrivateAddress(address))
    );
  } catch {
    return false;
  }
}

/** GETs `href`, following up to three redirects that each stay public; the body is cut at `maxBytes`. */
async function guardedGet(
  href: string,
  maxBytes: number,
  accept: string,
): Promise<{ bytes: Uint8Array; url: URL } | null> {
  let url = new URL(href);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!(await isPublicUrl(url))) return null;
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept, "user-agent": "SaatvikVaidyaLinkPreview/1.0" },
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return null;
      url = new URL(location, url);
      continue;
    }
    if (!response.ok || !response.body) return null;
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        // A page is cut (its head is what matters); an image is refused.
        if (accept.startsWith("image")) return null;
        chunks.push(value.slice(0, value.byteLength - (total - maxBytes)));
        break;
      }
      chunks.push(value);
    }
    return { bytes: Buffer.concat(chunks), url };
  }
  return null;
}

const decodeEntities = (text: string) =>
  text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

/** The content of `<meta property|name="key" content="…">`, in either attribute order. */
function metaContent(html: string, key: string): string | null {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const name = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (name?.toLowerCase() !== key) continue;
    const content = /content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i.exec(tag);
    const value = content?.[1] ?? content?.[2];
    if (value) return decodeEntities(value).trim() || null;
  }
  return null;
}

async function fetchImage(href: string): Promise<LinkPreview["image"]> {
  const got = await guardedGet(href, threadImageUpload.maxBytes, "image/*");
  if (!got) return null;
  const checked = checkUpload(got.bytes, threadImageUpload);
  return checked.ok
    ? {
        bytes: got.bytes,
        contentType: checked.contentType,
        extension: checked.extension,
      }
    : null;
}

async function youtubePreview(id: string, link: string): Promise<LinkPreview> {
  // YouTube's own thumbnail host, fixed path; falls back to a smaller size.
  const image =
    (await fetchImage(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`)) ??
    (await fetchImage(`https://i.ytimg.com/vi/${id}/default.jpg`));
  let title: string | null = null;
  try {
    const oembed = new URL("https://www.youtube.com/oembed");
    oembed.searchParams.set("url", link);
    oembed.searchParams.set("format", "json");
    const response = await fetch(oembed, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.ok) {
      const data = (await response.json()) as { title?: unknown };
      if (typeof data.title === "string") title = data.title.slice(0, 200);
    }
  } catch {
    // No title; the thumbnail alone is fine.
  }
  return { title, image };
}

/** The preview of a link already cleaned by `normalizeLink`. Never throws. */
export async function fetchLinkPreview(link: string): Promise<LinkPreview> {
  try {
    const id = youtubeVideoId(link);
    if (id) return await youtubePreview(id, link);
    const page = await guardedGet(link, MAX_PAGE_BYTES, "text/html");
    if (!page) return { title: null, image: null };
    const html = new TextDecoder().decode(page.bytes);
    const title =
      metaContent(html, "og:title") ??
      metaContent(html, "twitter:title") ??
      (/<title[^>]*>([^<]{1,200})<\/title>/i.exec(html)?.[1]
        ? decodeEntities(/<title[^>]*>([^<]{1,200})<\/title>/i.exec(html)![1]!).trim()
        : null);
    const imageRef =
      metaContent(html, "og:image") ?? metaContent(html, "twitter:image");
    let image: LinkPreview["image"] = null;
    if (imageRef) {
      try {
        image = await fetchImage(new URL(imageRef, page.url).href);
      } catch {
        image = null;
      }
    }
    return { title: title?.slice(0, 200) || null, image };
  } catch {
    return { title: null, image: null };
  }
}
