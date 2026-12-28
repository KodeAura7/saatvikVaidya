import { NextResponse } from "next/server";
import { z } from "zod";
import { canPublish, } from "@/lib/threads";
import { tagSearchMax } from "@/lib/tags";
import { rateLimitRules } from "@/server/auth/policy";
import { hitRateLimit } from "@/server/auth/rate-limit";
import { getSession } from "@/server/auth/session";
import { searchTags } from "@/server/threads/tags";
import { getCapabilitiesFor } from "@/server/threads/threads";

// GET /api/tags?q=...&exclude=1,2: the composer's tag search ("Search a
// disease, medicine, book or subject"). For members who can post. Returns up
// to eight active library tags, across all 20 groups, and counts a search
// with no match in aggregate (no account is stored with it).

const query = z.object({
  q: z.string().trim().max(tagSearchMax),
  exclude: z
    .string()
    .max(40)
    .optional()
    .transform((value) =>
      (value ?? "").split(",").map(Number).filter((id) => Number.isInteger(id) && id > 0).slice(0, 3),
    ),
});

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false }, { status: 401 });
  if (!canPublish(await getCapabilitiesFor(session.user.id))) return NextResponse.json({ ok: false }, { status: 403 });
  if (!(await hitRateLimit(rateLimitRules.tagSearchPerUser, session.user.id)).allowed) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }
  const url = new URL(request.url);
  const parsed = query.safeParse({
    q: url.searchParams.get("q") ?? "",
    exclude: url.searchParams.get("exclude") ?? undefined,
  });
  if (!parsed.success) return NextResponse.json({ ok: true, tags: [] });
  const tags = await searchTags(parsed.data.q, { exclude: parsed.data.exclude, record: parsed.data.exclude.length === 0 });
  return NextResponse.json({ ok: true, tags });
}
