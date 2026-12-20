import type { CourseUploadKind } from "@/lib/course-sections";

export type UploadedCourseFile = {
  id: number;
  name: string;
  href: string;
  contentType: string;
  sizeBytes: number;
};

/** Sends one file to the course upload route; resolves with the file or an error message. */
export async function uploadToCourse(
  kind: CourseUploadKind,
  file: File,
  failed: string,
): Promise<{ ok: true; file: UploadedCourseFile } | { ok: false; message: string }> {
  const form = new FormData();
  form.set("kind", kind);
  form.set("file", file);
  try {
    const response = await fetch("/api/admin/course-files", { method: "POST", body: form });
    const data = (await response.json()) as
      | { ok: true; file: UploadedCourseFile }
      | { ok: false; message?: string };
    return data.ok ? data : { ok: false, message: data.message ?? failed };
  } catch {
    return { ok: false, message: failed };
  }
}
