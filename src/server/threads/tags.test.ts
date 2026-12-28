import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { threads as copy } from "@/content/threads";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { seedTagLibrary } from "@/server/seed/tags";
import { searchThreads } from "@/server/search/search";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeUser } from "../../../tests/setup/shop";
import { moderateReported, reviewThread } from "./moderation";
import {
  addTag,
  addTagAlias,
  listTagMisses,
  mergeTags,
  renameTag,
  resolveTag,
  searchTags,
  setTagActive,
  suggestTags,
} from "./tags";
import { createThread, listThreads, readThread } from "./threads";

// The tag library (457 tags, 20 groups, aliases), the three-tag limit and its
// checks on the server, merges that keep old ids working, and Dr. Talk search
// across titles, text, tags and Hindi / Sanskrit / Hinglish spellings.

let categoryId = 0;
// Admin actions are logged against a real account.
let adminId = "";
beforeAll(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
  categoryId = (await db.threadCategory.findUniqueOrThrow({ where: { key: "clinical-discussion" } })).id;
});
beforeEach(async () => {
  await clearAuthTables(db);
  await db.tagMiss.deleteMany();
  adminId = await makeUser(db, { type: "customer" });
});
afterAll(async () => {
  await clearAuthTables(db);
  await db.$disconnect();
});

// Admin actions are logged against a real account.
const doctor = () => makeUser(db, { type: "doctor", verificationStatus: "approved" });
const tagId = async (name: string) => (await db.tag.findUniqueOrThrow({ where: { name } })).id;
const make = (authorId: string, extra: Record<string, unknown> = {}) =>
  createThread(authorId, { categoryId, title: "A clinical question", body: "Details of the discussion.", ...extra });

describe("the seeded library", () => {
  it("has 457 distinct tags in 20 groups, one id per tag even when it is in several groups", async () => {
    expect(await db.tag.count()).toBe(457);
    expect(await db.tagGroup.count()).toBe(20);
    // 460 group entries, three tags sit in two groups.
    expect(await db.tagGroupMember.count()).toBe(460);
    const physio = await db.tag.findUniqueOrThrow({ where: { name: "Physiotherapy" }, include: { groups: true } });
    expect(physio.groups).toHaveLength(2);
    expect(await db.tag.count({ where: { name: "Physiotherapy" } })).toBe(1);
  });

  it("leads equivalent spellings to one tag and never makes an alias a second tag", async () => {
    const haritaki = await tagId("Haritaki");
    for (const spelling of ["Harad", "हरड़", "हरीतकी"]) {
      expect((await searchTags(spelling, { record: false })).map((t) => t.id)).toEqual([haritaki]);
    }
    expect(await db.tag.count({ where: { name: { in: ["Harad", "हरीतकी"] } } })).toBe(0);
  });

  it("can be seeded again without changing anything", async () => {
    await db.$transaction((tx) => seedTagLibrary(tx));
    expect(await db.tag.count()).toBe(457);
    expect(await db.tagGroupMember.count()).toBe(460);
  });
});

describe("tags on a post", () => {
  it("takes 0, 1 and 3 tags in the author's order and rejects a 4th", async () => {
    const author = await doctor();
    const [a, b, c, d] = await Promise.all(["Haritaki", "Liver", "Vitiligo", "Sleep"].map(tagId));
    const none = await make(author);
    const one = await make(author, { tagIds: [a] });
    const three = await make(author, { tagIds: [c, a, b] });
    if (!none.ok || !one.ok || !three.ok) throw new Error("setup failed");
    expect((await readThread(author, none.id))?.thread.tags).toEqual([]);
    expect((await readThread(author, one.id))?.thread.tags.map((t) => t.name)).toEqual(["Haritaki"]);
    expect((await readThread(author, three.id))?.thread.tags.map((t) => t.name)).toEqual(["Vitiligo", "Haritaki", "Liver"]);

    const four = await make(author, { tagIds: [a, b, c, d] });
    expect(four).toMatchObject({ ok: false, error: "invalid", fieldErrors: { tags: copy.tags.errors.tooMany } });
    expect(await db.thread.count()).toBe(3);
  });

  it("rejects an unknown, an inactive and a repeated tag, and an alias that leads to a tag already chosen", async () => {
    const author = await doctor();
    const haritaki = await tagId("Haritaki");
    const liver = await tagId("Liver");
    expect(await make(author, { tagIds: [999_999] })).toMatchObject({ ok: false, fieldErrors: { tags: copy.tags.errors.unknown } });
    expect(await make(author, { tagIds: ["abc"] })).toMatchObject({ ok: false, fieldErrors: { tags: copy.tags.errors.unknown } });
    expect(await make(author, { tagIds: [liver, liver] })).toMatchObject({ ok: false, fieldErrors: { tags: copy.tags.errors.duplicate } });

    // The old id of a merged tag is an alias of the tag it became.
    const old = await addTag(adminId, { name: "Haritaki Old Spelling" });
    if (!old.ok) throw new Error("setup failed");
    await mergeTags(adminId, old.id, haritaki);
    expect(await make(author, { tagIds: [haritaki, old.id] })).toMatchObject({ ok: false, fieldErrors: { tags: copy.tags.errors.duplicate } });

    await setTagActive(adminId, liver, false);
    expect(await make(author, { tagIds: [liver] })).toMatchObject({ ok: false, fieldErrors: { tags: copy.tags.errors.unknown } });
    await setTagActive(adminId, liver, true);
    expect(await db.thread.count()).toBe(0);
  });

  it("requires a topic", async () => {
    const author = await doctor();
    expect(await make(author, { categoryId: undefined })).toMatchObject({
      ok: false,
      fieldErrors: { categoryId: copy.errors.category },
    });
  });

  it("never creates a tag from the text of a post", async () => {
    const author = await doctor();
    const before = await db.tag.count();
    await make(author, { title: "Notes on Zzyzx Rasayana", body: "A brand new book called Zzyzx Rasayana Digest." });
    expect(await db.tag.count()).toBe(before);
    expect(await db.tag.count({ where: { name: { contains: "Zzyzx" } } })).toBe(0);
  });
});

describe("searching and suggesting tags", () => {
  it("finds tags across groups by name or alias, best match first, and skips chosen ones", async () => {
    const found = await searchTags("liver", { record: false });
    expect(found[0]?.name).toBe("Liver");
    expect(found.map((t) => t.name)).toContain("Liver Cirrhosis");
    const liver = await tagId("Liver");
    expect((await searchTags("liver", { exclude: [liver], record: false })).map((t) => t.id)).not.toContain(liver);
    expect((await searchTags("giloy", { record: false }))[0]).toMatchObject({ name: "Guduchi" });
  });

  it("counts searches with no match in aggregate, without any account", async () => {
    expect(await searchTags("qqzzmatchless")).toEqual([]);
    await searchTags("qqzzmatchless");
    const misses = await listTagMisses();
    expect(misses).toEqual([expect.objectContaining({ term: "qqzzmatchless", count: 2 })]);
    expect(Object.keys(misses[0]!).sort()).toEqual(["count", "lastSeenAt", "term"]);
  });

  it("suggests up to three tags from the text and never ones already chosen", async () => {
    const text = "Ashwagandha, Haritaki, Amalaki and Guduchi for a patient with Vitiligo and Sleep problems";
    const suggested = await suggestTags(text);
    expect(suggested.length).toBeLessThanOrEqual(3);
    expect(suggested.length).toBe(3);
    const first = suggested[0]!;
    const next = await suggestTags(text, [first.id]);
    expect(next.map((t) => t.id)).not.toContain(first.id);
    expect((await suggestTags("harad churna")).map((t) => t.name)).toContain("Haritaki");
    expect(await suggestTags("hi")).toEqual([]);
  });
});

describe("the admin tools", () => {
  it("adds, renames (the old name keeps finding it), deactivates and adds spellings", async () => {
    const added = await addTag(adminId, { name: "Zeta Test Tag", aliases: ["Zeta Spelling"] });
    if (!added.ok) throw new Error("setup failed");
    expect(await addTag(adminId, { name: "zeta test tag" })).toMatchObject({ ok: false });
    expect(await addTag(adminId, { name: "Another", aliases: ["Zeta Spelling"] })).toMatchObject({ ok: false });
    expect((await searchTags("zeta spelling", { record: false })).map((t) => t.id)).toEqual([added.id]);

    expect(await renameTag(adminId, added.id, "Zeta Renamed")).toMatchObject({ ok: true });
    expect((await searchTags("zeta test tag", { record: false }))[0]).toMatchObject({ id: added.id, name: "Zeta Renamed" });
    expect(await addTagAlias(adminId, added.id, "Zeta Third")).toMatchObject({ ok: true });
    expect(await addTagAlias(adminId, added.id, "Liver")).toMatchObject({ ok: false });

    await setTagActive(adminId, added.id, false);
    expect(await searchTags("zeta renamed", { record: false })).toEqual([]);
    expect(await resolveTag(added.id)).toBeNull();
  });

  it("merges a tag: posts keep their tag, the old id and links keep working, and the old name finds the kept tag", async () => {
    const author = await doctor();
    const keep = await addTag(adminId, { name: "Merge Keep" });
    const drop = await addTag(adminId, { name: "Merge Drop", aliases: ["Merge Drop Alias"] });
    if (!keep.ok || !drop.ok) throw new Error("setup failed");
    const both = await make(author, { tagIds: [keep.id, drop.id] });
    const onlyDrop = await make(author, { tagIds: [drop.id] });
    if (!both.ok || !onlyDrop.ok) throw new Error("setup failed");

    expect(await mergeTags(adminId, drop.id, keep.id)).toMatchObject({ ok: true });
    expect(await mergeTags(adminId, keep.id, keep.id)).toMatchObject({ ok: false });

    // Both posts now carry the kept tag (once), and the old id leads to it.
    expect((await readThread(author, both.id))?.thread.tags.map((t) => t.id)).toEqual([keep.id]);
    expect((await readThread(author, onlyDrop.id))?.thread.tags.map((t) => t.id)).toEqual([keep.id]);
    expect(await resolveTag(drop.id)).toEqual({ id: keep.id, name: "Merge Keep" });
    expect((await listThreads(author, { tagId: drop.id })).map((t) => t.id).sort()).toEqual([both.id, onlyDrop.id].sort());
    expect((await searchTags("merge drop alias", { record: false }))[0]?.id).toBe(keep.id);
    expect((await searchTags("merge drop", { record: false })).map((t) => t.id)).toEqual([keep.id]);
    // The retired tag is out of the composer and cannot be merged again.
    expect(await mergeTags(adminId, drop.id, keep.id)).toMatchObject({ ok: false });
    expect(await make(author, { tagIds: [keep.id, drop.id] })).toMatchObject({ ok: false });
  });
});

describe("filtering the feed by one tag", () => {
  it("shows only talks with that tag, separately from the topic", async () => {
    const author = await doctor();
    const liver = await tagId("Liver");
    const a = await make(author, { title: "Liver talk", tagIds: [liver] });
    const b = await make(author, { title: "Other talk" });
    if (!a.ok || !b.ok) throw new Error("setup failed");
    expect((await listThreads(author, { tagId: liver })).map((t) => t.id)).toEqual([a.id]);
    expect((await listThreads(author, { tagId: 999_999 })).map((t) => t.id)).toEqual([]);
    const other = await db.threadCategory.findUniqueOrThrow({ where: { key: "case-study" } });
    expect(await listThreads(author, { tagId: liver, categoryKey: other.key })).toEqual([]);
  });
});

describe("Dr. Talk search with Hindi, Sanskrit and Hinglish spellings", () => {
  const titles = async (viewer: string, search: string) => (await listThreads(viewer, { search })).map((t) => t.title);

  it("finds a post by a word it never uses through the alias table", async () => {
    const author = await doctor();
    await make(author, { title: "Managing fever in children", body: "Notes on seasonal illness." });
    await make(author, { title: "Unrelated talk", body: "Nothing about it." });
    for (const word of ["bukhar", "jwara", "ज्वर", "बुखार", "FEVER"]) {
      expect(await titles(author, word)).toEqual(["Managing fever in children"]);
    }
    await make(author, { title: "Sugar levels", body: "About madhumeha management." });
    expect((await titles(author, "diabetes")).sort()).toEqual(["Sugar levels"]);
    expect((await titles(author, "मधुमेह")).sort()).toEqual(["Sugar levels"]);
  });

  it("matches tag names and aliases, including Devanagari", async () => {
    const author = await doctor();
    const haritaki = await tagId("Haritaki");
    await make(author, { title: "Triphala ingredients", body: "A short note.", tagIds: [haritaki] });
    await make(author, { title: "Another note", body: "Nothing relevant." });
    for (const word of ["Haritaki", "harad", "हरड़", "हरीतकी"]) {
      expect(await titles(author, word)).toEqual(["Triphala ingredients"]);
    }
  });

  it("lists exact matches first, then the rest newest first", async () => {
    const author = await doctor();
    await make(author, { title: "Notes on fever in summer", body: "Details of the case." });
    await make(author, { title: "Fever", body: "Details of the case." });
    await make(author, { title: "Recent: fever advice", body: "Details of the case." });
    const found = await titles(author, "fever");
    // Every title contains the whole search, so all three are exact; the newest is first.
    expect(found[0]).toBe("Recent: fever advice");
    // A search for text that appears only in the body is found, after title matches.
    await make(author, { title: "Plain title", body: "Mentions fever only in the text." });
    const again = await titles(author, "fever");
    expect(again).toContain("Plain title");
    expect(again.indexOf("Plain title")).toBe(again.length - 1);
  });

  it("never lets a held or hidden post into the feed search or the site search, counts included", async () => {
    const author = await doctor();
    const reader = await makeUser(db, { type: "customer" });
    const open = await make(author, { title: "Fever open talk", body: "Public fever notes." });
    const held = await make(author, { title: "Fever held talk", body: "Held fever notes." });
    if (!open.ok || !held.ok) throw new Error("setup failed");
    const reviewer = await makeUser(db, { type: "customer" });
    expect(await reviewThread(reviewer, held.id, "under_review", "Checking")).toMatchObject({ ok: true });
    for (const word of ["fever", "bukhar"]) {
      expect(await titles(reader, word)).toEqual(["Fever open talk"]);
      const site = await searchThreads(reader, word);
      expect(site.total).toBe(1);
      expect(site.items.map((i) => i.title)).toEqual(["Fever open talk"]);
      expect(JSON.stringify(site)).not.toContain("Held fever notes");
    }
    // A talk hidden by a moderator is out too.
    await moderateReported(reviewer, "thread", open.id, "hide");
    expect((await searchThreads(reader, "fever")).total).toBe(0);
    expect(await titles(reader, "bukhar")).toEqual([]);
  });
});
