"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { intId } from "@/server/admin/form";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { threads as copy } from "@/content/threads";
import { normaliseTerm } from "@/lib/search-text";
import {
  addTag,
  addTagAlias,
  dismissTagMiss,
  mergeTags,
  renameTag,
  setTagActive,
  type TagAdminResult,
} from "@/server/threads/tags";

// Admin > Dr. Talk tags. Each action needs the content permission, is logged
// by the tag functions, and redirects back with a notice or an error line.

const back = "/admin/content/tags";
const text = z.string().max(500).catch("");

function done(result: TagAdminResult, notice: string): never {
  revalidatePath(back);
  revalidatePath("/doctor-talk", "layout");
  if (result.ok) redirect(`${back}?notice=${notice}`);
  redirect(`${back}?error=${encodeURIComponent(result.error)}`);
}

export async function addTagAction(formData: FormData): Promise<void> {
  const { user } = await requireAdmin("content");
  const groupIds = formData.getAll("groupIds").map(Number).filter((id) => Number.isInteger(id) && id > 0);
  const aliases = text.parse(formData.get("aliases") ?? "").split(",");
  done(await addTag(user.id, { name: text.parse(formData.get("name")), groupIds, aliases }), "added");
}

export async function renameTagAction(formData: FormData): Promise<void> {
  const { user } = await requireAdmin("content");
  const id = intId.safeParse(formData.get("id"));
  if (!id.success) redirect(`${back}?error=${encodeURIComponent(copy.tags.admin.missing)}`);
  done(await renameTag(user.id, id.data, text.parse(formData.get("name"))), "renamed");
}

export async function mergeTagAction(formData: FormData): Promise<void> {
  const { user } = await requireAdmin("content");
  const id = intId.safeParse(formData.get("id"));
  if (!id.success) redirect(`${back}?error=${encodeURIComponent(copy.tags.admin.missing)}`);
  // The tag to keep is typed by its name or one of its spellings.
  const typed = text.parse(formData.get("target")).trim();
  const target = typed
    ? await db.tag.findFirst({
        where: { OR: [{ name: typed }, { aliases: { some: { alias: typed } } }] },
        select: { id: true, mergedIntoId: true },
      })
    : null;
  if (!target) redirect(`${back}?error=${encodeURIComponent(copy.tags.admin.mergeTarget)}`);
  done(await mergeTags(user.id, id.data, target.mergedIntoId ?? target.id), "merged");
}

export async function toggleTagAction(formData: FormData): Promise<void> {
  const { user } = await requireAdmin("content");
  const id = intId.safeParse(formData.get("id"));
  if (!id.success) redirect(`${back}?error=${encodeURIComponent(copy.tags.admin.missing)}`);
  const turnOn = formData.get("active") === "true";
  done(await setTagActive(user.id, id.data, turnOn), turnOn ? "activated" : "deactivated");
}

export async function addAliasAction(formData: FormData): Promise<void> {
  const { user } = await requireAdmin("content");
  const id = intId.safeParse(formData.get("id"));
  if (!id.success) redirect(`${back}?error=${encodeURIComponent(copy.tags.admin.missing)}`);
  done(await addTagAlias(user.id, id.data, text.parse(formData.get("alias"))), "alias");
}

export async function dismissMissAction(formData: FormData): Promise<void> {
  await requireAdmin("content");
  await dismissTagMiss(normaliseTerm(text.parse(formData.get("term"))));
  done({ ok: true, id: 0 }, "dismissed");
}
