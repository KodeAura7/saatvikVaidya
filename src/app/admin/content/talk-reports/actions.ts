"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { intId } from "@/server/admin/form";
import { requireAdmin } from "@/server/auth/session";
import { moderateReported } from "@/server/threads/moderation";

const input = z.object({
  target: z.enum(["thread", "reply"]),
  id: intId,
  action: z.enum(["hide", "restore", "delete", "dismiss"]),
  tab: z.enum(["open", "actioned"]).catch("open"),
});

const notice = {
  hide: "hidden",
  restore: "restored",
  delete: "deleted",
  dismiss: "dismissed",
} as const;

/** A moderator's decision on a reported talk or reply (Admin > Dr. Talk reports). */
export async function moderateReportedAction(formData: FormData): Promise<void> {
  const { user } = await requireAdmin("content");
  const parsed = input.safeParse({
    target: formData.get("target"),
    id: formData.get("id"),
    action: formData.get("action"),
    tab: formData.get("tab"),
  });
  const back = "/admin/content/talk-reports";
  if (!parsed.success) redirect(`${back}?notice=missing`);
  const { target, id, action, tab } = parsed.data;
  const result = await moderateReported(user.id, target, id, action);
  revalidatePath("/doctor-talk", "layout");
  revalidatePath(back);
  redirect(`${back}?tab=${tab}&notice=${result.ok ? notice[action] : "missing"}`);
}
