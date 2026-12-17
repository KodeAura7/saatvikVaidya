import "server-only";
import { lookup } from "node:dns/promises";
import type { LookupAddress } from "node:dns";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import type { Readable } from "node:stream";
import { threadImageUpload, youtubeVideoId } from "@/lib/threads";
import { checkUpload } from "@/server/storage/files";

// The preview of a link on a talk: a title and a thumbnail image. YouTube
// links need no page fetch (fixed thumbnail address). Other links read the
// page's og:image and og:title. The address comes from a member, so the fetch
// is guarded: http(s) only, public addresses only (checked when the connection is made, and on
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

const hextet = /^[0-9a-f]{1,4}$/;

/** The eight 16-bit groups of an IPv6 address, or null if it isn't one. */
function ipv6Groups(address: string): number[] | null {
  let text = address.toLowerCase().split("%")[0] ?? "";
  // A dotted IPv4 tail ("::ffff:127.0.0.1") is two more groups.
  const tail = /(\d+\.\d+\.\d+\.\d+)$/.exec(text)?.[1];
  if (tail) {
    if (isIP(tail) !== 4) return null;
    const [a, b, c, d] = tail.split(".").map(Number) as [number, number, number, number];
    text = `${text.slice(0, -tail.length)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 1 ? head.length !== 8 : missing < 1) return null;
  const parts = halves.length === 1 ? head : [...head, ...Array<string>(missing).fill("0"), ...rest];
  if (!parts.every((part) => hextet.test(part))) return null;
  return parts.map((part) => parseInt(part, 16));
}

function isPrivateV4(a: number, b: number): boolean {
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

/**
 * True for loopback, private, link-local and other non-public addresses.
 * IPv6 addresses that carry an IPv4 address (mapped "::ffff:7f00:1" in hex or
 * dotted form, NAT64 "64:ff9b::/96", 6to4 "2002::/16", the old "::a.b.c.d"
 * form) are judged by the IPv4 address inside. Of the rest, only global
 * unicast (2000::/3) is public, less Teredo and the documentation range.
 */
export function isPrivateAddress(address: string): boolean {
  const kind = isIP(address.split("%")[0] ?? "");
  if (kind === 4) {
    const [a, b] = address.split(".").map(Number) as [number, number];
    return isPrivateV4(a, b);
  }
  const groups = kind === 6 ? ipv6Groups(address) : null;
  if (!groups) return true;
  const [g0, g1, g2, g3, g4, g5, g6] = groups as [number, number, number, number, number, number, number, number];
  const embedded = (hi: number) => isPrivateV4(hi >> 8, hi & 0xff);
  // ::/96 holds "::" and "::1" and the old IPv4-compatible "::a.b.c.d".
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
    return g6 === 0 || embedded(g6);
  }
  // IPv4-mapped ::ffff:a.b.c.d and the translated ::ffff:0:a.b.c.d.
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) return embedded(g6);
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0xffff && g5 === 0) return embedded(g6);
  // NAT64 64:ff9b::/96 (and its local-use range 64:ff9b:1::/48, never public).
  if (g0 === 0x64 && g1 === 0xff9b) {
    return g2 !== 0 || g3 !== 0 || g4 !== 0 || g5 !== 0 || embedded(g6);
  }
  // 6to4 2002:AABB:CCDD::/48 embeds the IPv4 address AA.BB.CC.DD.
  if (g0 === 0x2002) return embedded(g1);
  // Teredo (2001::/32) and documentation (2001:db8::/32).
  if (g0 === 0x2001 && (g1 === 0 || g1 === 0xdb8)) return true;
  // Everything outside global unicast (2000::/3): loopback, unique-local,
  // link-local, site-local, multicast and the rest.
  return (g0 & 0xe000) !== 0x2000;
}

type LookupCallback = (
  error: NodeJS.ErrnoException | null,
  address: string | LookupAddress[],
  family?: number,
) => void;

/**
 * The address lookup an outgoing connection uses. The name is resolved here,
 * once, and the connection goes to the very address that passed the check, so
 * a name that answers differently a second time (DNS rebinding) can't send
 * the request to a private address.
 */
export function publicOnlyLookup(
  hostname: string,
  options: { all?: boolean; family?: number | string },
  callback: LookupCallback,
): void {
  const family = options.family === 6 || options.family === "IPv6" ? 6 : options.family === 4 || options.family === "IPv4" ? 4 : 0;
  lookup(hostname, { all: true, family })
    .then((found) => {
      if (found.length === 0 || found.some(({ address }) => isPrivateAddress(address))) {
        callback(Object.assign(new Error("Not a public address"), { code: "EPRIVATE" }), "");
        return;
      }
      if (options.all) callback(null, found);
      else callback(null, found[0]!.address, found[0]!.family);
    })
    .catch((error: NodeJS.ErrnoException) => callback(error, ""));
}

/** http(s) and a standard port; a literal IP must be public (names are checked at connect time). */
function isAllowedUrl(url: URL): boolean {
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (url.port && url.port !== "80" && url.port !== "443") return false;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  return isIP(host) ? !isPrivateAddress(host) : host.length > 0;
}

type Reply = { status: number; location: string | null; ok: boolean; stream: Readable };

/** One GET, no redirects followed; the connection uses `publicOnlyLookup`. */
function requestOnce(url: URL, accept: string): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const send = url.protocol === "https:" ? httpsRequest : httpRequest;
    const req = send(
      url,
      {
        method: "GET",
        lookup: publicOnlyLookup,
        timeout: TIMEOUT_MS,
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { accept, "user-agent": "SaatvikVaidyaLinkPreview/1.0" },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const location = res.headers.location;
        resolve({
          status,
          location: typeof location === "string" ? location : null,
          ok: status >= 200 && status < 300,
          stream: res,
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
    req.end();
  });
}

/** GETs `href`, following up to three redirects that each stay public; the body is cut at `maxBytes`. */
async function guardedGet(
  href: string,
  maxBytes: number,
  accept: string,
): Promise<{ bytes: Uint8Array; url: URL } | null> {
  let url = new URL(href);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowedUrl(url)) return null;
    const response = await requestOnce(url, accept);
    if (response.status >= 300 && response.status < 400) {
      response.stream.resume();
      if (!response.location) return null;
      url = new URL(response.location, url);
      continue;
    }
    if (!response.ok) {
      response.stream.resume();
      return null;
    }
    const chunks: Uint8Array[] = [];
    let total = 0;
    for await (const value of response.stream as AsyncIterable<Uint8Array>) {
      total += value.byteLength;
      if (total > maxBytes) {
        response.stream.destroy();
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
