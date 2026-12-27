"use server";

import { revalidatePath } from "next/cache";
import { profile as copy } from "@/content/profile";
import { formatNumber } from "@/lib/format";
import { formValues, type FormState } from "@/server/admin/form";
import { requireUser } from "@/server/auth/session";
import { saveProfileDraft, submitProfile } from "@/server/verification/profile";

// Server actions for the Step 2 professional profile. The user id always
// comes from the session, never from the form; the field list comes from the
// member's own category (src/lib/professional-profile.ts), so extra form
// fields are ignored.

const path = "/account/professional";

/**
 * One form, two buttons: `intent=save` keeps the draft, `intent=submit`
 * saves it and sends it for review (also "Resubmit" after corrections).
 */
export async function profileAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireUser(path);
  const values = formValues(formData);
  const intent = values.intent === "submit" ? "submit" : "save";

  const saved = await saveProfileDraft(user.id, values);
  if (!saved.ok) {
    return {
      status: "error",
      message: saved.error === "locked" ? copy.page.errors.locked : copy.page.errors.noProfile,
      values,
    };
  }
  revalidatePath("/account");
  revalidatePath(path);
  if (intent === "save") {
    return { status: "success", message: copy.page.saved, values: saved.values };
  }

  const result = await submitProfile(user.id);
  revalidatePath("/", "layout");
  if (result.ok) {
    return {
      status: "success",
      message: result.resubmitted
        ? copy.page.resubmitted
        : result.coins > 0
          ? copy.page.submittedCoins(formatNumber(result.coins))
          : copy.page.submitted,
      values: saved.values,
    };
  }
  if (result.error === "incomplete") {
    const fieldErrors: Record<string, string> = {};
    for (const key of result.fields ?? []) fieldErrors[key] = copy.page.correct;
    return {
      status: "error",
      message: result.fields?.length
        ? copy.page.errors.incomplete
        : result.phone
          ? copy.page.errors.phone
          : copy.page.errors.documents,
      fieldErrors,
      values: saved.values,
    };
  }
  return { status: "error", message: copy.page.errors[result.error], values: saved.values };
}
