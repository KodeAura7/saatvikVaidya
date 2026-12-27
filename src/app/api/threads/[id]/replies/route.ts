import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { threads as copy } from "@/content/threads";
import { isVideoType, replyMediaUpload, threadImageUpload, threadVideoUpload } from "@/lib/threads";
import { intId } from "@/server/admin/form";
import { rateLimitRules } from "@/server/auth/policy";
import { hitRateLimit } from "@/server/auth/rate-limit";
import { adminAccess, getSession } from "@/server/auth/session";
import { isSameOrigin } from "@/server/request-origin";
import { detectFileType, readBodyWithLimit } from "@/server/storage/files";
import { addReply, getCapabilitiesFor, readReplies, readThread } from "@/server/threads/threads";

// GET /api/threads/[id]/replies: a thread's replies (nested one level), for
// the replies sheet that opens over the Dr. Talk feed. Signed-in members only,
// like the threads themselves. Replies { ok: true, replyCount, replies,
// canReply, commentsClosed, nextCursor }, 401 when signed out, or 404 for a wrong id or hidden thread.
// Never cached.

const noStore = { "Cache-Control": "no-store" };

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/threads/[id]/replies">,
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "signedOut" },
      { status: 401, headers: noStore },
    );
  }
  const id = intId.safeParse((await params).id);
  const isReviewer = adminAccess(session, "content") === "ok";
  // ?after=<cursor> asks for the next page of top-level replies only.
  const after = new URL(request.url).searchParams.get("after");
  if (id.success && after) {
    const more = await readReplies(id.data, after, { id: session.user.id, isReviewer });
    if (!more) {
      return NextResponse.json({ ok: false, error: "notFound" }, { status: 404, headers: noStore });
    }
    return NextResponse.json({ ok: true, ...more }, { headers: noStore });
  }
  const found = id.success ? await readThread(session.user.id, id.data, isReviewer) : null;
  if (!found) {
    return NextResponse.json(
      { ok: false, error: "notFound" },
      { status: 404, headers: noStore },
    );
  }
  const capabilities = await getCapabilitiesFor(session.user.id);
  return NextResponse.json(
    {
      ok: true,
      replyCount: found.thread.replyCount,
      replies: found.replies,
      nextCursor: found.nextCursor,
      // Every signed-in member may comment, unless the author closed comments.
      canReply: capabilities.comment && !found.thread.commentsClosed,
      canAttach: capabilities.media,
      viewerId: session.user.id,
      commentsClosed: found.thread.commentsClosed,
    },
    { headers: noStore },
  );
}

// POST /api/threads/[id]/replies: a reply with photos or a video. A multipart
// form (not a server action) so the files can come along. Same-origin only,
// size-capped and rate-limited; addReply checks the member's media right on
// every request and each file from its first bytes. The author is the
// session's user. Replies { ok: true } or { ok: false, message, fieldErrors? }.

const FORM_OVERHEAD_BYTES = 64 * 1024;
const MAX_BYTES =
  Math.max(replyMediaUpload.maxPhotos * threadImageUpload.maxBytes, threadVideoUpload.maxBytes) +
  FORM_OVERHEAD_BYTES;
const textField = z.string().max(20_000);

function fail(status: number, message: string, fieldErrors?: Record<string, string>) {
  return NextResponse.json({ ok: false, message, fieldErrors }, { status, headers: noStore });
}

export async function POST(request: Request, { params }: RouteContext<"/api/threads/[id]/replies">) {
  if (!isSameOrigin(request)) return fail(403, copy.errors.forbidden);
  const session = await getSession();
  if (!session) return fail(401, copy.errors.forbidden);
  const id = intId.safeParse((await params).id);
  if (!id.success) return fail(404, copy.errors.generic);
  if (!(await hitRateLimit(rateLimitRules.threadReplyPerUser, session.user.id)).allowed) {
    return fail(429, copy.errors.rateLimited);
  }
  const body = await readBodyWithLimit(request, MAX_BYTES);
  if (!body) return fail(413, copy.errors.videoTooLarge, { media: copy.errors.videoTooLarge });
  let form: FormData;
  try {
    form = await new Response(body, {
      headers: { "content-type": request.headers.get("content-type") ?? "" },
    }).formData();
  } catch {
    return fail(400, copy.errors.generic);
  }
  const text = textField.safeParse(form.get("body"));
  const parent = textField.safeParse(form.get("parentId"));
  const files = form.getAll("media").filter((file): file is File => file instanceof File && file.size > 0);
  const images: Uint8Array[] = [];
  let video: Uint8Array | undefined;
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = detectFileType(bytes);
    if (type && isVideoType(type)) {
      if (video) return fail(400, copy.errors.replyMediaCount, { media: copy.errors.replyMediaCount });
      video = bytes;
    } else {
      images.push(bytes);
    }
  }
  const result = await addReply(
    session.user.id,
    id.data,
    { body: text.success ? text.data : "", parentId: parent.success && parent.data ? parent.data : undefined },
    { images, video },
  );
  if (!result.ok) {
    if (result.error === "forbidden") return fail(403, copy.errors.forbidden);
    if (result.error === "closed") return fail(409, copy.errors.closed);
    if (result.error === "notFound") return fail(404, copy.errors.generic);
    return fail(400, copy.errors.generic, result.fieldErrors);
  }
  revalidatePath(`/doctor-talk/${id.data}`);
  revalidatePath("/doctor-talk");
  return NextResponse.json({ ok: true }, { headers: noStore });
}
