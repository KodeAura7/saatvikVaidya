import { NextResponse } from "next/server";
import { z } from "zod";
import { pinLookupPattern } from "@/lib/pin-address";
import { lookupPin } from "@/server/address/pin-lookup";
import { rateLimitRules } from "@/server/auth/policy";
import { hitRateLimit } from "@/server/auth/rate-limit";
import { requestIp } from "@/server/request-origin";

// GET /api/pin-lookup?pin=411001: the places for a PIN code, for the address
// form. Public (the form is also used while signing up), so it is limited by
// IP. It reads a free public service and returns only places, never user data.

const query = z.object({ pin: z.string().regex(pinLookupPattern) });

export async function GET(request: Request) {
  const parsed = query.safeParse({ pin: new URL(request.url).searchParams.get("pin") ?? "" });
  if (!parsed.success) return NextResponse.json({ status: "invalid" }, { status: 400 });
  if (!(await hitRateLimit(rateLimitRules.pinLookupPerIp, await requestIp())).allowed) {
    return NextResponse.json({ status: "unavailable" }, { status: 429 });
  }
  const result = await lookupPin(parsed.data.pin);
  return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
}
