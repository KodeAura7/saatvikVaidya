"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { roles as copy } from "@/content/roles";
import type { FormState } from "@/server/admin/form";
import { requireUser } from "@/server/auth/session";
import { addRole, setActiveRole, syncPrimaryRole } from "@/server/roles/roles";

// Server actions for extra roles (A9). The user id always comes from the
// session; the role id is checked against that user in the server module.

const path = "/account/roles";

const addSchema = z.object({ userTypeKey: z.string().trim().min(1).max(40) });

/** Adds another role, then opens its form. */
export async function addRoleAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireUser(path);
  const parsed = addSchema.safeParse({ userTypeKey: formData.get("userTypeKey") });
  if (!parsed.success) {
    return { status: "error", message: copy.page.errors.unknownCategory };
  }
  await syncPrimaryRole(user.id);
  const result = await addRole(user.id, parsed.data.userTypeKey);
  if (!result.ok) return { status: "error", message: copy.page.errors[result.error] };
  revalidatePath("/account");
  revalidatePath(path);
  redirect(`${path}/${result.roleId}?added=1`);
}

const switchSchema = z.object({ roleId: z.union([z.literal("primary"), z.coerce.number().int().positive()]) });

/** Chooses the role the member acts as in Dr. Talk. */
export async function switchRoleAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireUser(path);
  const parsed = switchSchema.safeParse({ roleId: formData.get("roleId") });
  if (!parsed.success) return { status: "error", message: copy.switcher.failed };
  const result = await setActiveRole(user.id, parsed.data.roleId === "primary" ? null : parsed.data.roleId);
  if (!result.ok) return { status: "error", message: copy.switcher.failed };
  revalidatePath("/", "layout");
  return { status: "success", message: copy.switcher.changed };
}
