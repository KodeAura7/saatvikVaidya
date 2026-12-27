import { NextResponse } from "next/server";
import { z } from "zod";
import { canPublish } from "@/lib/threads";
import { rateLimitRules } from "@/server/auth/policy";
import { hitRateLimit } from "@/server/auth/rate-limit";
import { getSession } from "@/server/auth/session";
import { isSameOrigin } from "@/server/request-origin";
import { suggestTags } from "@/server/threads/tags";
import { getCapabilitiesFor } from "@/server/threads/threads";

// POST /api/tags/suggest { text, exclude }: up to three library tags the
// text points to, for the composer. Suggestions only; nothing is selected or
// saved, and the post text never creates a tag.

const body = z.object({
  text: z.string().max(6000),
  exclude: z.array(z.number().int().positive()).max(3).default([]),
});

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ ok: false }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false }, { status: 401 });
  if (!canPublish(await getCapabilitiesFor(session.user.id))) return NextResponse.json({ ok: false }, { status: 403 });
  if (!(await hitRateLimit(rateLimitRules.tagSearchPerUser, session.user.id)).allowed) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: true, tags: [] });
  return NextResponse.json({ ok: true, tags: await suggestTags(parsed.data.text, parsed.data.exclude) });
}
