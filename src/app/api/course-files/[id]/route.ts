import { intId } from "@/server/admin/form";
import { effectiveRole, getSession } from "@/server/auth/session";
import { findServableCourseFile } from "@/server/courses/builder";
import { getStorage } from "@/server/storage";
import { contentDisposition } from "@/server/storage/files";

// GET /api/course-files/[id]: a course's picture, PDF or video. Files of a
// listed course are public; others only for staff and enrolled buyers.
// Supports byte ranges so videos can be played and skipped through.
// "?download=1" saves the file instead of showing it.

function notFound() {
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "private, no-store" } });
}

/** "bytes=0-99" against a file of `size` bytes; null when not satisfiable. */
function parseRange(header: string, size: number): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (match[1] === "" && match[2] === "")) return null;
  let start: number;
  let end: number;
  if (match[1] === "") {
    const last = Number(match[2]);
    start = Math.max(0, size - last);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  }
  return start <= end && start < size ? { start, end } : null;
}

export async function GET(request: Request, { params }: RouteContext<"/api/course-files/[id]">) {
  const id = intId.safeParse((await params).id);
  if (!id.success) return notFound();
  const session = await getSession();
  const file = await findServableCourseFile(
    id.data,
    session ? { id: session.user.id, isAdmin: effectiveRole(session, "content") === "admin" } : null,
  );
  if (!file) return notFound();

  const storage = getStorage();
  const head = await storage.get(file.fileKey, { start: 0, end: 0 });
  if (!head) return notFound();
  await head.body.cancel();
  const size = head.size;

  const download = new URL(request.url).searchParams.get("download") === "1";
  const headers: Record<string, string> = {
    "Content-Type": file.contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": contentDisposition(download ? "attachment" : "inline", file.name),
  };

  const rangeHeader = request.headers.get("range");
  if (rangeHeader) {
    const range = parseRange(rangeHeader, size);
    if (!range) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const part = await storage.get(file.fileKey, range);
    if (!part) return notFound();
    return new Response(part.body, {
      status: 206,
      headers: {
        ...headers,
        "Content-Range": `bytes ${range.start}-${range.end}/${size}`,
        "Content-Length": String(range.end - range.start + 1),
      },
    });
  }
  const whole = await storage.get(file.fileKey);
  if (!whole) return notFound();
  return new Response(whole.body, { headers: { ...headers, "Content-Length": String(size) } });
}
