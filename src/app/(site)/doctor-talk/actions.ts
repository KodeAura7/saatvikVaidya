"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { threads as copy } from "@/content/threads";
import { formValues, type FormState } from "@/server/admin/form";
import { rateLimitRules, type RateLimitRule } from "@/server/auth/policy";
import { hitRateLimit } from "@/server/auth/rate-limit";
import { adminAccess, requireUser } from "@/server/auth/session";
import {
  createCollection,
  deleteCollection,
  moveSave,
  renameCollection,
} from "@/server/threads/collections";
import { setBlock, setMute, setNotInterested } from "@/server/threads/blocks";
import { setFollow } from "@/server/threads/follows";
import { setTopicFollow } from "@/server/threads/topics";
import {
  addReply,
  appealThread,
  deleteThread,
  editHeldThread,
  hideThread,
  reportReply,
  reportThread,
  setAdminPin,
  setCommentsClosed,
  setProfilePin,
  setSaved,
  toggleLike,
  votePoll,
  withdrawThread,
  type ThreadResult,
} from "@/server/threads/threads";

// Server actions for Dr. Talk (a new thread goes to /api/threads, so images
// can come along). Each checks the session itself; the server module checks
// the member's capabilities (every signed-in member may reply, like, save,
// vote and report; posting needs publishing rights). The author id always
// comes from the session.

const idSchema = z.coerce.number().int().positive();

async function allowed(
  userId: string,
  rule: RateLimitRule = rateLimitRules.threadWritePerUser,
): Promise<boolean> {
  return (await hitRateLimit(rule, userId)).allowed;
}

function failure(result: Extract<ThreadResult, { ok: false }>): FormState {
  if (result.error === "forbidden") return { status: "error", message: copy.errors.forbidden };
  if (result.error === "closed") return { status: "error", message: copy.errors.closed };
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

/** Report a talk to the reviewers, privately (any signed-in member). */
export async function reportThreadAction(_: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireUser("/doctor-talk");
  const id = idSchema.safeParse(formData.get("threadId"));
  if (!id.success) return { status: "error", message: copy.errors.generic };
  if (!(await allowed(user.id, rateLimitRules.threadReportPerUser))) {
    return { status: "error", message: copy.errors.rateLimited };
  }
  const result = await reportThread(
    user.id,
    id.data,
    String(formData.get("reason") ?? ""),
    String(formData.get("context") ?? ""),
  );
  if (!result.ok) return { status: "error", message: copy.errors.generic };
  return { status: "success", message: copy.menu.reported };
}

/** Report a reply to the reviewers, privately (any signed-in member). */
export async function reportReplyAction(_: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireUser("/doctor-talk");
  const id = idSchema.safeParse(formData.get("replyId"));
  if (!id.success) return { status: "error", message: copy.errors.generic };
  if (!(await allowed(user.id, rateLimitRules.threadReportPerUser))) {
    return { status: "error", message: copy.errors.rateLimited };
  }
  const result = await reportReply(
    user.id,
    id.data,
    String(formData.get("reason") ?? ""),
    String(formData.get("context") ?? ""),
  );
  if (!result.ok) return { status: "error", message: copy.errors.generic };
  return { status: "success", message: copy.replyReport.reported };
}

/** The author closes comments on their own talk, or opens them again. */
export async function commentsClosedAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk");
  const id = idSchema.safeParse(formData.get("threadId"));
  const intent = z.enum(["close", "open"]).safeParse(formData.get("intent"));
  if (!id.success || !intent.success || !(await allowed(user.id))) return;
  const result = await setCommentsClosed(user.id, id.data, intent.data === "close");
  if (!result.ok) return;
  revalidatePath("/doctor-talk", "layout");
}

/** The author edits a held talk and sends it back for review ("Edit Post"). */
export async function editHeldAction(_: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireUser("/doctor-talk");
  const values = formValues(formData);
  const id = idSchema.safeParse(values.threadId);
  if (!id.success) return { status: "error", message: copy.errors.generic };
  if (!(await allowed(user.id))) return { status: "error", message: copy.errors.rateLimited, values };
  const result = await editHeldThread(user.id, id.data, { title: values.title, body: values.body });
  if (!result.ok) return { ...failure(result), values };
  revalidatePath("/doctor-talk", "layout");
  return { status: "success" };
}

/** The author withdraws a held talk ("Withdraw Post"). */
export async function withdrawThreadAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk");
  const id = idSchema.safeParse(formData.get("threadId"));
  if (!id.success || !(await allowed(user.id))) return;
  const result = await withdrawThread(user.id, id.data);
  if (!result.ok) return;
  revalidatePath("/doctor-talk", "layout");
}

/** The author's one appeal of a "Not published" decision. */
export async function appealThreadAction(_: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireUser("/doctor-talk");
  const values = formValues(formData);
  const id = idSchema.safeParse(values.threadId);
  if (!id.success) return { status: "error", message: copy.errors.generic };
  if (!(await allowed(user.id))) return { status: "error", message: copy.errors.rateLimited, values };
  const result = await appealThread(user.id, id.data, values.appeal);
  if (!result.ok) {
    return {
      status: "error",
      message: result.error === "invalid" ? copy.errors.appeal : copy.errors.generic,
      values,
    };
  }
  revalidatePath("/doctor-talk", "layout");
  return { status: "success", message: copy.held.appealSent };
}

/** Follow or unfollow a topic (any signed-in member). */
export async function followTopicAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk");
  const key = z.string().trim().min(1).max(64).safeParse(formData.get("topic"));
  const follow = z.enum(["follow", "unfollow"]).safeParse(formData.get("intent"));
  if (!key.success || !follow.success || !(await allowed(user.id, rateLimitRules.threadFollowPerUser))) return;
  const result = await setTopicFollow(user.id, key.data, follow.data === "follow");
  if (!result.ok) return;
  revalidatePath("/doctor-talk", "layout");
}

const savedHref = (extra = "") => `/doctor-talk?feed=saved${extra}`;

/** Make a named collection for saved talks; shows the collection, or the reason it failed. */
export async function createCollectionAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk?feed=saved");
  if (!(await allowed(user.id, rateLimitRules.threadReactPerUser))) redirect(savedHref("&cerr=invalid"));
  const result = await createCollection(user.id, formData.get("name"));
  revalidatePath("/doctor-talk", "layout");
  if (!result.ok) redirect(savedHref(`&cerr=${result.error}`));
  redirect(savedHref(`&collection=${result.id}`));
}

export async function renameCollectionAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk?feed=saved");
  const id = idSchema.safeParse(formData.get("collectionId"));
  if (!id.success || !(await allowed(user.id, rateLimitRules.threadReactPerUser))) redirect(savedHref());
  const result = await renameCollection(user.id, id.data, formData.get("name"));
  revalidatePath("/doctor-talk", "layout");
  redirect(savedHref(`&collection=${id.data}${result.ok ? "" : `&cerr=${result.error}`}`));
}

export async function deleteCollectionAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk?feed=saved");
  const id = idSchema.safeParse(formData.get("collectionId"));
  if (id.success && (await allowed(user.id, rateLimitRules.threadReactPerUser))) {
    await deleteCollection(user.id, id.data);
    revalidatePath("/doctor-talk", "layout");
  }
  redirect(savedHref());
}

/** File a saved talk in a collection ("" = take it out of its collection). */
export async function moveSaveAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk?feed=saved");
  const threadId = idSchema.safeParse(formData.get("threadId"));
  const raw = formData.get("collectionId");
  const collectionId = raw === "" || raw === null ? null : idSchema.safeParse(raw);
  const back = typeof formData.get("back") === "string" ? formData.get("back") : null;
  if (
    threadId.success &&
    (collectionId === null || collectionId.success) &&
    (await allowed(user.id, rateLimitRules.threadReactPerUser))
  ) {
    await moveSave(user.id, threadId.data, collectionId === null ? null : collectionId.data);
    revalidatePath("/doctor-talk", "layout");
  }
  // Back to the same collection view, if the address is one of the feed's own.
  redirect(typeof back === "string" && /^\/doctor-talk\?[A-Za-z0-9=&_.%+-]{0,300}$/.test(back) ? back : savedHref());
}

const memberId = z.string().trim().min(1).max(64);

/** Block a member (or unblock). Private: the blocked member is never told. */
export async function blockAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk");
  const id = memberId.safeParse(formData.get("userId"));
  const intent = z.enum(["block", "unblock"]).safeParse(formData.get("intent") ?? "block");
  if (!id.success || !intent.success || !(await allowed(user.id))) return;
  await setBlock(user.id, id.data, intent.data === "block");
  revalidatePath("/doctor-talk", "layout");
  revalidatePath("/account/blocked-and-muted");
  if (formData.get("from") === "detail") redirect("/doctor-talk");
}

/** Mute a member's posts in the feeds (or unmute). */
export async function muteAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk");
  const id = memberId.safeParse(formData.get("userId"));
  const intent = z.enum(["mute", "unmute"]).safeParse(formData.get("intent") ?? "mute");
  if (!id.success || !intent.success || !(await allowed(user.id))) return;
  await setMute(user.id, id.data, intent.data === "mute");
  revalidatePath("/doctor-talk", "layout");
  revalidatePath("/account/blocked-and-muted");
  if (formData.get("from") === "detail") redirect("/doctor-talk");
}

/** "Not interested" in one post (or undo it from the Blocked and muted list). */
export async function notInterestedAction(formData: FormData): Promise<void> {
  const { user } = await requireUser("/doctor-talk");
  const id = idSchema.safeParse(formData.get("threadId"));
  const intent = z.enum(["mark", "undo"]).safeParse(formData.get("intent") ?? "mark");
  if (!id.success || !intent.success || !(await allowed(user.id))) return;
  await setNotInterested(user.id, id.data, intent.data === "mark");
  revalidatePath("/doctor-talk", "layout");
  revalidatePath("/account/blocked-and-muted");
  if (formData.get("from") === "detail") redirect("/doctor-talk");
}
