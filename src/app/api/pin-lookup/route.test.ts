import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { rateLimitRules } from "@/server/auth/policy";
import { db } from "@/server/db";

// GET /api/pin-lookup: Zod on the PIN, a per-IP limit, and the provider
// failing never becoming an error page. The lookup itself is mocked.

const lookup = vi.hoisted(() => ({ result: { status: "found", places: [] } as unknown, ip: "10.99.1.1" }));
vi.mock("@/server/address/pin-lookup", () => ({ lookupPin: vi.fn(async () => lookup.result) }));
vi.mock("@/server/request-origin", () => ({ requestIp: vi.fn(async () => lookup.ip) }));

const { GET } = await import("./route");

const call = (pin?: string) =>
  GET(new Request(`http://localhost:3000/api/pin-lookup${pin === undefined ? "" : `?pin=${encodeURIComponent(pin)}`}`));

beforeEach(async () => {
  lookup.ip = `10.99.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  lookup.result = { status: "found", places: [] };
  await db.authRateLimit.deleteMany({ where: { key: { startsWith: rateLimitRules.pinLookupPerIp.name } } });
});

afterAll(async () => {
  await db.authRateLimit.deleteMany({ where: { key: { startsWith: rateLimitRules.pinLookupPerIp.name } } });
  await db.$disconnect();
});

describe("GET /api/pin-lookup", () => {
  it("refuses anything but six digits", async () => {
    for (const pin of [undefined, "", "4110", "41100a", "4110011", "../x"]) {
      expect((await call(pin)).status, String(pin)).toBe(400);
    }
  });

  it("answers with the lookup result, never cached", async () => {
    const response = await call("411001");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ status: "found", places: [] });
    lookup.result = { status: "unavailable" };
    expect(await (await call("411001")).json()).toEqual({ status: "unavailable" });
  });

  it("limits lookups per IP", async () => {
    for (let i = 0; i < rateLimitRules.pinLookupPerIp.max; i += 1) {
      expect((await call("411001")).status).toBe(200);
    }
    const blocked = await call("411001");
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toEqual({ status: "unavailable" });
  });
});
