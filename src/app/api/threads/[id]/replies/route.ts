import { NextResponse } from "next/server";
import { intId } from "@/server/admin/form";
import { getSession } from "@/server/auth/session";
import { canWrite, readReplies, readThread } from "@/server/threads/threads";

// GET /api/threads/[id]/replies: a thread's replies (nested one level), for
// the replies sheet that opens over the Dr. Talk feed. Signed-in members only,
// like the threads themselves. Replies { ok: true, replyCount, replies,
// canReply, nextCursor }, 401 when signed out, or 404 for a wrong id or hidden thread.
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
  // ?after=<cursor> asks for the next page of top-level replies only.
  const after = new URL(request.url).searchParams.get("after");
  if (id.success && after) {
    const more = await readReplies(id.data, after);
    if (!more) {
      return NextResponse.json({ ok: false, error: "notFound" }, { status: 404, headers: noStore });
    }
    return NextResponse.json({ ok: true, ...more }, { headers: noStore });
  }
  const found = id.success ? await readThread(session.user.id, id.data) : null;
  if (!found) {
    return NextResponse.json(
      { ok: false, error: "notFound" },
      { status: 404, headers: noStore },
    );
  }
  return NextResponse.json(
    {
      ok: true,
      replyCount: found.thread.replyCount,
      replies: found.replies,
      nextCursor: found.nextCursor,
      canReply: await canWrite(session.user.id),
    },
    { headers: noStore },
  );
}
