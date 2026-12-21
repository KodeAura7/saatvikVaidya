import { NextResponse } from "next/server";
import { z } from "zod";
import { courseBuilder as copy } from "@/content/course-builder";
import { courseUploadRules } from "@/lib/course-sections";
import { formatFileSize } from "@/lib/verification";
import { getAdminSession } from "@/server/auth/session";
import { uploadCourseFile } from "@/server/courses/builder";
import { isSameOrigin } from "@/server/request-origin";
import { readBodyWithLimit } from "@/server/storage/files";

// POST /api/admin/course-files: staff upload a picture, PDF or video for a
// course (multipart: kind = "image" | "document" | "video", file). A route
// handler because server actions cap bodies at 1 MB. Replies with JSON:
// { ok: true, file } or { ok: false, message }. Non-staff get a 404.

const FORM_OVERHEAD_BYTES = 16 * 1024;
const kindSchema = z.enum(["image", "document", "video"]);

const fail = (status: number, message: string) => NextResponse.json({ ok: false, message }, { status });

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, copy.upload.failed);
  const session = await getAdminSession("content");
  if (!session) return fail(404, copy.upload.failed);

  const body = await readBodyWithLimit(request, courseUploadRules.video.maxBytes + FORM_OVERHEAD_BYTES);
  if (!body) return fail(413, copy.upload.tooLarge(formatFileSize(courseUploadRules.video.maxBytes)));
  let form: FormData;
  try {
    form = await new Response(body, { headers: { "content-type": request.headers.get("content-type") ?? "" } }).formData();
  } catch {
    return fail(400, copy.upload.failed);
  }
  const kind = kindSchema.safeParse(form.get("kind"));
  if (!kind.success) return fail(400, copy.upload.failed);
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return fail(400, copy.upload.empty);
  const rule = courseUploadRules[kind.data];
  if (file.size > rule.maxBytes) return fail(413, copy.upload.tooLarge(formatFileSize(rule.maxBytes)));

  const result = await uploadCourseFile({
    kind: kind.data,
    bytes: new Uint8Array(await file.arrayBuffer()),
    fileName: file.name,
    actorId: session.user.id,
  });
  if (!result.ok) {
    if (result.error === "fileType") return fail(415, copy.upload.fileType[kind.data]);
    if (result.error === "tooLarge") return fail(413, copy.upload.tooLarge(formatFileSize(rule.maxBytes)));
    return fail(400, copy.upload.empty);
  }
  return NextResponse.json({ ok: true, file: result.file });
}
