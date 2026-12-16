"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { intId } from "@/server/admin/form";
import { requireAdmin } from "@/server/auth/session";
import { setFeedbackHidden } from "@/server/courses/learning";

const input = z.object({ id: intId, hidden: z.enum(["1", "0"]) });

/** Hide or show one learner's course feedback (Admin > Course feedback). */
export async function setFeedbackHiddenAction(formData: FormData): Promise<void> {
  const { user } = await requireAdmin("content");
  const parsed = input.safeParse({ id: formData.get("id"), hidden: formData.get("hidden") });
  if (!parsed.success) redirect("/admin/content/course-feedback?notice=missing");
  const hidden = parsed.data.hidden === "1";
  const found = await setFeedbackHidden(user.id, parsed.data.id, hidden);
  revalidatePath("/courses");
  redirect(`/admin/content/course-feedback?notice=${found ? (hidden ? "hidden" : "shown") : "missing"}`);
}
