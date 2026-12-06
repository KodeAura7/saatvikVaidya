import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeUser } from "../../../tests/setup/shop";
import { linkHost, normalizeLink, youtubeVideoId } from "@/lib/threads";
import { isPrivateAddress } from "./link-preview";
import { createThread, listThreads, setAdminPin, setProfilePin } from "./threads";

// Dr. Talk links and pins: a link replaces images and brings its thumbnail,
// an admin pins to the top of Dr. Talk, an author pins to their own profile.

vi.mock("./link-preview", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./link-preview")>()),
  fetchLinkPreview: vi.fn(async () => ({
    title: "My video",
    image: {
      bytes: Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]),
      contentType: "image/png",
      extension: "png",
    },
  })),
}));

const valid = { categoryId: 0, title: "My talk", body: "Details of the talk here." };

beforeAll(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
  valid.categoryId = (await db.threadCategory.findUniqueOrThrow({ where: { key: "kidney-care" } })).id;
});
beforeEach(async () => {
  await clearAuthTables(db);
});
afterAll(async () => {
  await clearAuthTables(db);
  await db.$disconnect();
});

const doctor = () => makeUser(db, { type: "doctor", verificationStatus: "approved" });

describe("link helpers", () => {
  it("cleans links and refuses other schemes", () => {
    expect(normalizeLink("www.example.com/a")).toBe("https://www.example.com/a");
    expect(normalizeLink("javascript:alert(1)")).toBeNull();
    expect(normalizeLink("not a link")).toBeNull();
    expect(normalizeLink("http://localhost/x")).toBeNull();
    expect(normalizeLink("https://user:pw@example.com")).toBeNull();
  });
  it("finds YouTube ids", () => {
    expect(youtubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeVideoId("https://youtu.be/dQw4w9WgXcQ?t=3")).toBe("dQw4w9WgXcQ");
    expect(youtubeVideoId("https://youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeVideoId("https://example.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(linkHost("https://www.instagram.com/p/abc")).toBe("instagram.com");
  });
  it("treats private and local addresses as not public", () => {
    for (const a of ["127.0.0.1", "10.0.0.5", "192.168.1.1", "169.254.169.254", "172.16.0.1", "::1", "fd00::1", "::ffff:127.0.0.1"])
      expect(isPrivateAddress(a)).toBe(true);
    expect(isPrivateAddress("8.8.8.8")).toBe(false);
  });
});

describe("a talk with a link", () => {
  it("saves the link and its thumbnail as the talk's picture", async () => {
    const author = await doctor();
    const result = await createThread(author, { ...valid, link: "https://youtu.be/dQw4w9WgXcQ" });
    expect(result.ok).toBe(true);
    const [talk] = await listThreads(author);
    expect(talk?.link).toEqual({ url: "https://youtu.be/dQw4w9WgXcQ", title: "My video", host: "youtu.be" });
    expect(talk?.images).toHaveLength(1);
  });
  it("refuses a bad link, and a link together with images", async () => {
    const author = await doctor();
    const bad = await createThread(author, { ...valid, link: "ftp://example.com/x" });
    expect(bad.ok).toBe(false);
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
    const both = await createThread(author, { ...valid, link: "https://example.com/x" }, [png]);
    expect(both).toMatchObject({ ok: false, fieldErrors: { link: expect.any(String) } });
    expect(await listThreads(author)).toHaveLength(0);
  });
});

describe("pins", () => {
  it("shows an admin's pin at the top of the feed, for everyone", async () => {
    const author = await doctor();
    const a = await createThread(author, valid);
    await createThread(author, valid);
    if (!a.ok) throw new Error("setup");
    expect((await listThreads(author))[0]?.id).not.toBe(a.id);
    await setAdminPin(a.id, true);
    const viewer = await makeUser(db, { type: "customer" });
    const pinned = (await listThreads(viewer))[0];
    expect(pinned).toMatchObject({ id: a.id, pinned: true });
    await setAdminPin(a.id, false);
    expect((await listThreads(viewer))[0]?.id).not.toBe(a.id);
  });
  it("lets only the author pin to their profile, up to three", async () => {
    const author = await doctor();
    const other = await doctor();
    const ids: number[] = [];
    for (let i = 0; i < 5; i++) {
      const r = await createThread(author, valid);
      if (r.ok) ids.push(r.id);
    }
    expect(await setProfilePin(other, ids[0]!, true)).toMatchObject({ ok: false });
    for (const id of ids.slice(0, 3)) expect(await setProfilePin(author, id, true)).toEqual({ ok: true });
    expect(await setProfilePin(author, ids[3]!, true)).toMatchObject({ ok: false, error: "invalid" });
    const profile = await listThreads(author, { authorId: author });
    expect(profile.slice(0, 3).every((t) => t.profilePinned)).toBe(true);
    expect(profile[3]?.profilePinned).toBe(false);
    expect(await setProfilePin(author, ids[0]!, false)).toEqual({ ok: true });
  });
});
