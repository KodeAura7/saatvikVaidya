import "server-only";
import { safeSnippet, safeTitle } from "@/lib/post-preview";
import { db } from "@/server/db";
import { publicThreadWhere } from "@/server/threads/access";

// What a link preview (WhatsApp, Facebook, X, search engines) may say about a
// post (C5). Only a public, published, not restricted, not hidden post has a
// preview; anything else (restricted, held, hidden, withdrawn, missing) gets
// the same generic card, so a preview never confirms a post exists. The text
// is cleaned of markup, links, phone numbers, emails, prices and patient names.

export type PostPreview = { kind: "post"; title: string; description: string } | { kind: "generic" };

export async function getPostPreview(id: number): Promise<PostPreview> {
  if (!Number.isInteger(id) || id <= 0) return { kind: "generic" };
  const row = await db.thread.findFirst({
    where: { id, ...publicThreadWhere },
    select: { title: true, body: true },
  });
  if (!row) return { kind: "generic" };
  const title = safeTitle(row.title);
  if (!title) return { kind: "generic" };
  return { kind: "post", title, description: safeSnippet(row.body) };
}
