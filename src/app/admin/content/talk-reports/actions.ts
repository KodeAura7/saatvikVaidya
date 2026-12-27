"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { intId } from "@/server/admin/form";
import { requireAdmin } from "@/server/auth/session";
import { reviewDecisions, moderationLimits } from "@/lib/threads";
import { moderateReported, reviewThread } from "@/server/threads/moderation";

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

const reviewInput = z.object({
  id: intId,
  decision: z.enum(reviewDecisions),
  reason: z.string().max(moderationLimits.reason).catch(""),
  tab: z.enum(["open", "actioned"]).catch("open"),
});

/**
 * A reviewer's decision on a talk: Published, Changes needed, Not published
 * or Hold for review, with a reason. Needs the content permission (the
 * reviewers); the reviewer, decision, reason and time are logged and the
 * author is told.
 */
export async function reviewThreadAction(formData: FormData): Promise<void> {
  const { user } = await requireAdmin("content");
  const parsed = reviewInput.safeParse({
    id: formData.get("id"),
    decision: formData.get("decision"),
    reason: formData.get("reason") ?? "",
    tab: formData.get("tab"),
  });
  const back = "/admin/content/talk-reports";
  if (!parsed.success) redirect(`${back}?notice=missing`);
  const { id, decision, reason, tab } = parsed.data;
  const result = await reviewThread(user.id, id, decision, reason);
  revalidatePath("/doctor-talk", "layout");
  revalidatePath(back);
  const notice = result.ok ? "reviewed" : result.error === "invalid" ? "reasonNeeded" : "missing";
  redirect(`${back}?tab=${tab}&notice=${notice}`);
}
