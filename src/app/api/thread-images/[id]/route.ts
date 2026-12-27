import { adminAccess, getSession } from "@/server/auth/session";
import { intId } from "@/server/admin/form";
import { notFoundResponse, serveStoredFile } from "@/server/storage/serve";
import { findViewableThreadImage, isPreviewImage } from "@/server/threads/threads";

// GET /api/thread-images/[id]: an image or uploaded video shared in a Dr. Talk
// thread, for any signed-in member who may open that thread (like the threads
// themselves). Restricted clinical cases open only for verified professionals,
// checked on every request. Signed-out visitors get only the images of the
// newest public threads (the preview); for them, as for a wrong id, a hidden,
// held or restricted thread, anything else is the same 404. An id always
// points at the same file, so the browser may keep it for a while. Videos are
// streamed with byte ranges.

export async function GET(request: Request, { params }: RouteContext<"/api/thread-images/[id]">) {
  const session = await getSession();
  const id = intId.safeParse((await params).id);
  if (!id.success) return notFoundResponse();
  if (!session && !(await isPreviewImage(id.data))) return notFoundResponse();

  const image = await findViewableThreadImage(
    id.data,
    session ? { id: session.user.id, isReviewer: adminAccess(session, "content") === "ok" } : undefined,
  );
  if (!image) return notFoundResponse();
  const response = await serveStoredFile(request, image.key, image.contentType);
  if (response.status === 404) console.error(`[threads] image missing from storage: image ${id.data}`);
  return response;
}
