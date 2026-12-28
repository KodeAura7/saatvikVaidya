import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearPinLookupCache, lookupPin, PIN_LOOKUP_TIMEOUT_MS } from "./pin-lookup";

// The India Post lookup with fetch mocked: nothing here reaches the network.

const answer = (offices: Record<string, string>[]) => [
  { Message: "ok", Status: "Success", PostOffice: offices },
];
const office = { Name: "Shivajinagar", District: "Pune", State: "Maharashtra", Block: "Pune City" };

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

beforeEach(() => clearPinLookupCache());

describe("lookupPin", () => {
  it("returns the places and sends only the PIN, with a timeout", async () => {
    const fetchImpl = vi.fn<typeof fetch>(() => json(answer([office])));
    const result = await lookupPin("411001", { fetchImpl });
    expect(result).toEqual({
      status: "found",
      places: [{ locality: "Shivajinagar", city: "Pune City", district: "Pune", state: "MH" }],
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(String(url)).toBe("https://api.postalpincode.in/pincode/411001");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(init?.credentials).toBeUndefined();
    expect(init?.body).toBeUndefined();
    expect(PIN_LOOKUP_TIMEOUT_MS).toBeLessThanOrEqual(5000);
  });

  it("says not_found when the provider has no records", async () => {
    const fetchImpl = vi.fn(() => json([{ Message: "No records found", Status: "Error", PostOffice: null }]));
    expect(await lookupPin("999999", { fetchImpl })).toEqual({ status: "not_found" });
  });

  it("degrades to unavailable on an error status, a bad body, a network error or a timeout", async () => {
    expect(await lookupPin("411001", { fetchImpl: vi.fn(() => json({}, 500)) })).toEqual({ status: "unavailable" });
    expect(
      await lookupPin("411001", {
        fetchImpl: vi.fn(() => Promise.resolve(new Response("<html>", { status: 200 }))),
      }),
    ).toEqual({ status: "unavailable" });
    expect(await lookupPin("411001", { fetchImpl: vi.fn(() => Promise.reject(new TypeError("offline"))) })).toEqual({
      status: "unavailable",
    });
    const timeout = vi.fn(() => Promise.reject(new DOMException("timed out", "TimeoutError")));
    expect(await lookupPin("411001", { fetchImpl: timeout })).toEqual({ status: "unavailable" });
  });

  it("does not ask the provider for anything but six digits", async () => {
    const fetchImpl = vi.fn(() => json(answer([office])));
    for (const bad of ["", "4110", "41100a", "../etc", "411001/../x"]) {
      expect(await lookupPin(bad, { fetchImpl })).toEqual({ status: "not_found" });
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("keeps good answers for a day but retries failures", async () => {
    const fetchImpl = vi.fn(() => json(answer([office])));
    await lookupPin("411001", { fetchImpl, now: 0 });
    await lookupPin("411001", { fetchImpl, now: 1000 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    await lookupPin("411001", { fetchImpl, now: 25 * 60 * 60 * 1000 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    const failing = vi.fn(() => Promise.reject(new Error("down")));
    await lookupPin("560001", { fetchImpl: failing });
    await lookupPin("560001", { fetchImpl: failing });
    expect(failing).toHaveBeenCalledTimes(2);
  });
});
