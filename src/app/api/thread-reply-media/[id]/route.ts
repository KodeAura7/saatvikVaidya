import { adminAccess, getSession } from "@/server/auth/session";
import { intId } from "@/server/admin/form";
import { notFoundResponse, serveStoredFile } from "@/server/storage/serve";
import { findViewableReplyMedia } from "@/server/threads/threads";

// GET /api/thread-reply-media/[id]: a photo or video attached to a reply, for
// signed-in members who may open the reply's thread (held, hidden and
// restricted threads follow the same rules as /api/thread-images). Never for
// visitors. Videos are streamed with byte ranges.

export async function GET(request: Request, { params }: RouteContext<"/api/thread-reply-media/[id]">) {
  const session = await getSession();
  if (!session) return notFoundResponse();
  const id = intId.safeParse((await params).id);
  if (!id.success) return notFoundResponse();
  const media = await findViewableReplyMedia(id.data, {
    id: session.user.id,
    isReviewer: adminAccess(session, "content") === "ok",
  });
  if (!media) return notFoundResponse();
  return serveStoredFile(request, media.key, media.contentType);
}
