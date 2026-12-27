import "server-only";
import { getStorage } from "@/server/storage";

// Serves a stored file with byte-range support, so a video can be played and
// skipped through (the same behaviour as /api/course-files). The caller has
// already checked who may see the file.

/** "bytes=0-99" against a file of `size` bytes; null when not satisfiable. */
export function parseByteRange(header: string, size: number): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (match[1] === "" && match[2] === "")) return null;
  let start: number;
  let end: number;
  if (match[1] === "") {
    const last = Number(match[2]);
    if (last === 0) return null;
    start = Math.max(0, size - last);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  }
  return start <= end && start < size ? { start, end } : null;
}

export function notFoundResponse(): Response {
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "private, no-store" } });
}

/** The stored file as a response: whole, or the requested byte range (206), 416 for a bad range. */
export async function serveStoredFile(request: Request, key: string, contentType: string): Promise<Response> {
  const storage = getStorage();
  const head = await storage.get(key, { start: 0, end: 0 });
  if (!head) return notFoundResponse();
  await head.body.cancel();
  const size = head.size;
  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": "inline",
  };
  const rangeHeader = request.headers.get("range");
  if (rangeHeader) {
    const range = parseByteRange(rangeHeader, size);
    if (!range) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const part = await storage.get(key, range);
    if (!part) return notFoundResponse();
    return new Response(part.body, {
      status: 206,
      headers: {
        ...headers,
        "Content-Range": `bytes ${range.start}-${range.end}/${size}`,
        "Content-Length": String(range.end - range.start + 1),
      },
    });
  }
  const whole = await storage.get(key);
  if (!whole) return notFoundResponse();
  return new Response(whole.body, { headers: { ...headers, "Content-Length": String(size) } });
}
