"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { roles as copy } from "@/content/roles";
import { profile as profileCopy } from "@/content/profile";
import { formValues, type FormState } from "@/server/admin/form";
import { requireUser } from "@/server/auth/session";
import { saveRoleDraft, submitRole } from "@/server/roles/roles";

const idSchema = z.coerce.number().int().positive();

/**
 * Save or submit the form of one additional role: the same two buttons as
 * the Step 2 form. Never credits coins (that is once per account).
 */
export async function roleProfileAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireUser("/account/roles");
  const id = idSchema.safeParse(formData.get("roleId"));
  if (!id.success) return { status: "error", message: copy.role.errors.notFound };
  const values = formValues(formData);
  const intent = values.intent === "submit" ? "submit" : "save";

  const saved = await saveRoleDraft(user.id, id.data, values);
  if (!saved.ok) return { status: "error", message: copy.role.errors[saved.error], values };
  revalidatePath("/account/roles", "layout");
  if (intent === "save") return { status: "success", message: copy.role.saved, values: saved.values };

  const result = await submitRole(user.id, id.data);
  revalidatePath("/", "layout");
  if (result.ok) {
    return {
      status: "success",
      message: result.resubmitted ? copy.role.resubmitted : copy.role.submitted,
      values: saved.values,
    };
  }
  if (result.error === "incomplete") {
    const fieldErrors: Record<string, string> = {};
    for (const key of result.fields ?? []) fieldErrors[key] = profileCopy.page.correct;
    return { status: "error", message: copy.role.errors.incomplete, fieldErrors, values: saved.values };
  }
  return { status: "error", message: copy.role.errors[result.error], values: saved.values };
}
