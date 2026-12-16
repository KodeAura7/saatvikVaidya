"use server";

import { revalidatePath } from "next/cache";
import { learning } from "@/content/learning";
import { formValues, type FormState } from "@/server/admin/form";
import { getSession } from "@/server/auth/session";
import { saveCourseFeedback } from "@/server/courses/learning";

/** "Give feedback" in My classroom: only for a course the learner is enrolled in. */
export async function saveCourseFeedbackAction(_: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const session = await getSession();
  if (!session) return { status: "error", message: learning.feedbackForm.errors.notEnrolled, values };
  const result = await saveCourseFeedback(session.user.id, values);
  if (!result.ok) {
    return {
      status: "error",
      message: result.message ?? learning.feedbackForm.errors.generic,
      fieldErrors: result.fieldErrors,
      values,
    };
  }
  revalidatePath("/courses");
  return { status: "success", message: learning.feedbackForm.saved };
}
