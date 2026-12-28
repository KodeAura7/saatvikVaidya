import { NextResponse } from "next/server";
import { z } from "zod";
import { tagSearchMax } from "@/lib/tags";
import { rateLimitRules } from "@/server/auth/policy";
import { hitRateLimit } from "@/server/auth/rate-limit";
import { getSession } from "@/server/auth/session";
import { searchTags } from "@/server/threads/tags";

// GET /api/tags/find?q=...: the Dr. Talk feed's tag filter. Any signed-in
// member may search the library (it is only names); unlike /api/tags this
// never counts the search as a miss and needs no publishing right.

const query = z.object({ q: z.string().trim().max(tagSearchMax) });

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false }, { status: 401 });
  if (!(await hitRateLimit(rateLimitRules.tagSearchPerUser, session.user.id)).allowed) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }
  const parsed = query.safeParse({ q: new URL(request.url).searchParams.get("q") ?? "" });
  if (!parsed.success || parsed.data.q.length < 2) return NextResponse.json({ ok: true, tags: [] });
  const tags = await searchTags(parsed.data.q, { exclude: [], record: false });
  return NextResponse.json({ ok: true, tags });
}
