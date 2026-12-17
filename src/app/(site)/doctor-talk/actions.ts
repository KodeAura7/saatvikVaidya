"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { threads as copy } from "@/content/threads";
import { formValues, type FormState } from "@/server/admin/form";
import { rateLimitRules, type RateLimitRule } from "@/server/auth/policy";
import { hitRateLimit } from "@/server/auth/rate-limit";
import { adminAccess, requireUser } from "@/server/auth/session";
import { setFollow } from "@/server/threads/follows";
import {
  addReply,
  deleteThread,
  hideThread,
  reportReply,
  reportThread,
  setAdminPin,
  setProfilePin,
  setSaved,
  toggleLike,
  votePoll,
  type ThreadResult,
} from "@/server/threads/threads";

// Server actions for Dr. Talk (a new thread goes to /api/threads, so images
// can come along). Each checks the session itself; the server
// module checks that posts and replies come from a verified doctor (likes and
// poll votes are open to every member). The author id always comes from the session.

const idSchema = z.coerce.number().int().positive();

async function allowed(
  userId: string,
  rule: RateLimitRule = rateLimitRules.threadWritePerUser,
): Promise<boolean> {
  return (await hitRateLimit(rule, userId)).allowed;
}

function failure(result: Extract<ThreadResult, { ok: false }>): FormState {
  if (result.error === "forbidden") return { status: "error", message: copy.errors.forbidden };
  if (result.error === "invalid") {
    return { status: "error", message: copy.errors.generic, fieldErrors: result.fieldErrors };
  }
  return { status: "error", message: copy.errors.generic };
}

export async function replyAction(_: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireUser("/doctor-talk");
  const values = formValues(formData);
  const id = idSchema.safeParse(values.threadId);
  if (!id.success) return { status: "error", message: copy.errors.generic };
  if (!(await allowed(user.id, rateLimitRules.threadReplyPerUser))) {
    return { status: "error", message: copy.errors.rateLimited, values };
  }
  const result = await addReply(user.id, id.data, { body: values.body, parentId: values.parentId || undefined });
  if (!result.ok) return { ...failure(result), values };
  revalidatePath(`/doctor-talk/${id.data}`);
  revalidatePath("/doctor-talk");
  return { status: "success" };
}

export async function likeAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk");
  const id = idSchema.safeParse(formData.get("threadId"));
  if (!id.success || !(await allowed(user.id, rateLimitRules.threadReactPerUser))) return;
  await toggleLike(user.id, id.data);
  revalidatePath("/doctor-talk");
  revalidatePath(`/doctor-talk/${id.data}`);
}

/** Save a talk to read later, or remove it from Saved (any signed-in member). */
export async function saveAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk");
  const id = idSchema.safeParse(formData.get("threadId"));
  const intent = z.enum(["save", "unsave"]).safeParse(formData.get("intent"));
  if (!id.success || !intent.success || !(await allowed(user.id, rateLimitRules.threadReactPerUser))) return;
  await setSaved(user.id, id.data, intent.data === "save");
  revalidatePath("/doctor-talk", "layout");
}

export async function voteAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk");
  const threadId = idSchema.safeParse(formData.get("threadId"));
  const optionId = idSchema.safeParse(formData.get("optionId"));
  if (!threadId.success || !optionId.success || !(await allowed(user.id, rateLimitRules.threadReactPerUser))) return;
  await votePoll(user.id, threadId.data, optionId.data);
  revalidatePath("/doctor-talk");
  revalidatePath(`/doctor-talk/${threadId.data}`);
}

/** Follow or unfollow a doctor (any signed-in member). The follower is the session's user. */
export async function followAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk");
  const targetId = z.string().trim().min(1).max(64).safeParse(formData.get("userId"));
  const follow = z.enum(["follow", "unfollow"]).safeParse(formData.get("intent"));
  if (!targetId.success || !follow.success || !(await allowed(user.id, rateLimitRules.threadFollowPerUser))) return;
  const result = await setFollow(user.id, targetId.data, follow.data === "follow");
  if (!result.ok) return;
  revalidatePath("/doctor-talk", "layout");
}

/** An admin pins a talk to the top of Dr. Talk for everyone, or unpins it. Admins only. */
export async function adminPinAction(formData: FormData): Promise<void> {
  const session = await requireUser("/doctor-talk");
  if (adminAccess(session, "content") !== "ok") return;
  const id = idSchema.safeParse(formData.get("threadId"));
  const pin = z.enum(["pin", "unpin"]).safeParse(formData.get("intent"));
  if (!id.success || !pin.success) return;
  await setAdminPin(id.data, pin.data === "pin");
  revalidatePath("/doctor-talk", "layout");
}

/** An author pins one of their own talks to the top of their profile, or unpins it. */
export async function profilePinAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk");
  const id = idSchema.safeParse(formData.get("threadId"));
  const pin = z.enum(["pin", "unpin"]).safeParse(formData.get("intent"));
  if (!id.success || !pin.success || !(await allowed(user.id))) return;
  await setProfilePin(user.id, id.data, pin.data === "pin");
  revalidatePath("/doctor-talk", "layout");
}

/** Delete a talk. Allowed for its author and for admins; the server checks which. */
export async function deleteThreadAction(formData: FormData): Promise<void> {
  const session = await requireUser("/doctor-talk");
  const id = idSchema.safeParse(formData.get("threadId"));
  if (!id.success || !(await allowed(session.user.id))) return;
  const isAdmin = adminAccess(session, "content") === "ok";
  const result = await deleteThread(session.user.id, isAdmin, id.data);
  if (!result.ok) return;
  revalidatePath("/doctor-talk", "layout");
  if (formData.get("from") === "detail") redirect("/doctor-talk");
}

/** Hide a talk from the signed-in member's own feed. */
export async function hideThreadAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk");
  const id = idSchema.safeParse(formData.get("threadId"));
  if (!id.success || !(await allowed(user.id))) return;
  const result = await hideThread(user.id, id.data);
  if (!result.ok) return;
  revalidatePath("/doctor-talk", "layout");
  if (formData.get("from") === "detail") redirect("/doctor-talk");
}

/** Report a talk to the moderators (any signed-in member). */
export async function reportThreadAction(_: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireUser("/doctor-talk");
  const id = idSchema.safeParse(formData.get("threadId"));
  if (!id.success) return { status: "error", message: copy.errors.generic };
  if (!(await allowed(user.id, rateLimitRules.threadReportPerUser))) {
    return { status: "error", message: copy.errors.rateLimited };
  }
  const result = await reportThread(user.id, id.data, String(formData.get("reason") ?? ""));
  if (!result.ok) return { status: "error", message: copy.errors.generic };
  if (result.autoHidden) revalidatePath("/doctor-talk", "layout");
  return { status: "success", message: copy.menu.reported };
}

/** Report a reply to the moderators (any signed-in member). */
export async function reportReplyAction(_: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireUser("/doctor-talk");
  const id = idSchema.safeParse(formData.get("replyId"));
  if (!id.success) return { status: "error", message: copy.errors.generic };
  if (!(await allowed(user.id, rateLimitRules.threadReportPerUser))) {
    return { status: "error", message: copy.errors.rateLimited };
  }
  const result = await reportReply(user.id, id.data, String(formData.get("reason") ?? ""));
  if (!result.ok) return { status: "error", message: copy.errors.generic };
  if (result.autoHidden) revalidatePath("/doctor-talk", "layout");
  return { status: "success", message: copy.replyReport.reported };
}
