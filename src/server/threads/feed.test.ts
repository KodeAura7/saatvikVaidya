import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { emptyFeedState, type TalkFeedState } from "@/lib/talk-feed";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeUser } from "../../../tests/setup/shop";
import {
  createCollection,
  deleteCollection,
  moveSave,
  readCollections,
  renameCollection,
} from "./collections";
import { listFeedPage } from "./feed";
import { setFollow } from "./follows";
import { readFollowSuggestions, setTopicFollow, listFollowedTopicKeys } from "./topics";
import { readThread, setSaved, visitorFeed } from "./threads";

// The Dr. Talk feed tabs and filters (B8): each filter, the tab logic,
// ranking, collections, followed topics and what visitors get.

const now = new Date("2026-12-28T12:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3600_000);
const categoryIds = new Map<string, number>();

beforeAll(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
  for (const row of await db.threadCategory.findMany()) categoryIds.set(row.key, row.id);
});

beforeEach(async () => {
  await clearAuthTables(db);
});

afterAll(async () => {
  await clearAuthTables(db);
  await db.$disconnect();
});

type Make = {
  author: string;
  topic?: string;
  at?: Date;
  title?: string;
  linkUrl?: string;
  status?: "published" | "under_review";
};

let counter = 0;
async function post(make: Make): Promise<number> {
  counter += 1;
  const row = await db.thread.create({
    data: {
      authorId: make.author,
      categoryId: categoryIds.get(make.topic ?? "general")!,
      title: make.title ?? `Talk number ${counter}`,
      body: "A body that is long enough to be a talk.",
      createdAt: make.at ?? hoursAgo(1),
      linkUrl: make.linkUrl,
      status: make.status ?? "published",
    },
    select: { id: true },
  });
  return row.id;
}

const state = (patch: Partial<TalkFeedState> = {}): TalkFeedState => ({ ...emptyFeedState, feed: "latest", ...patch });
const idsOf = async (viewer: string, patch: Partial<TalkFeedState>) =>
  (await listFeedPage(viewer, state(patch), null, now)).threads.map((thread) => thread.id);
const approved = (type: string) => makeUser(db, { type, verificationStatus: "approved" });

describe("filters", () => {
  it("filters by discipline, from the author's category", async () => {
    const viewer = await makeUser(db);
    const ayurveda = await post({ author: await approved("doctor") });
    const unani = await post({ author: await approved("unani_doctor") });
    const therapist = await post({ author: await approved("therapist") });
    expect(await idsOf(viewer, { discipline: "ayurveda" })).toEqual([ayurveda]);
    expect(await idsOf(viewer, { discipline: "unani" })).toEqual([unani]);
    expect(await idsOf(viewer, { discipline: "other_healthcare" })).toEqual([therapist]);
    expect(await idsOf(viewer, { discipline: "siddha" })).toEqual([]);
    expect((await idsOf(viewer, {})).sort()).toEqual([ayurveda, unani, therapist].sort());
  });

  it("filters by who posted", async () => {
    const viewer = await makeUser(db);
    const staff = await approved("customer");
    await db.user.update({ where: { id: staff }, data: { role: "admin", adminRole: "content" } });
    const mine = {
      doctor: await post({ author: await approved("doctor") }),
      yoga: await post({ author: await approved("yoga_doctor") }),
      student: await post({ author: await approved("student") }),
      clinic: await post({ author: await approved("clinic") }),
      hospital: await post({ author: await approved("hospital") }),
      college: await post({ author: await approved("college") }),
      other: await post({ author: await approved("other_healthcare") }),
      therapist: await post({ author: await approved("therapist") }),
      official: await post({ author: staff }),
    };
    const sorted = (list: number[]) => [...list].sort((a, b) => a - b);
    expect(sorted(await idsOf(viewer, { postedBy: "doctors" }))).toEqual(sorted([mine.doctor, mine.yoga]));
    expect(await idsOf(viewer, { postedBy: "students" })).toEqual([mine.student]);
    expect(await idsOf(viewer, { postedBy: "teachers" })).toEqual([mine.yoga]);
    expect(await idsOf(viewer, { postedBy: "healthcare" })).toEqual([mine.other]);
    expect(await idsOf(viewer, { postedBy: "therapy_nursing" })).toEqual([mine.therapist]);
    expect(sorted(await idsOf(viewer, { postedBy: "hospitals_clinics" }))).toEqual(sorted([mine.clinic, mine.hospital]));
    expect(await idsOf(viewer, { postedBy: "colleges" })).toEqual([mine.college]);
    expect(await idsOf(viewer, { postedBy: "official" })).toEqual([mine.official]);
  });

  it("filters by date window (rolling) against the clock it is given", async () => {
    const viewer = await makeUser(db);
    const author = await approved("doctor");
    const today = await post({ author, at: hoursAgo(2) });
    const week = await post({ author, at: hoursAgo(24 * 3) });
    const month = await post({ author, at: hoursAgo(24 * 20) });
    const year = await post({ author, at: hoursAgo(24 * 200) });
    expect(await idsOf(viewer, { date: "today" })).toEqual([today]);
    expect(await idsOf(viewer, { date: "week" })).toEqual([today, week]);
    expect(await idsOf(viewer, { date: "month" })).toEqual([today, week, month]);
    expect(await idsOf(viewer, { date: "year" })).toEqual([today, week, month, year]);
    expect(await idsOf(viewer, {})).toEqual([today, week, month, year]);
  });

  it("Verified Profiles Only keeps approved professionals and staff", async () => {
    const viewer = await makeUser(db);
    const verified = await post({ author: await approved("doctor") });
    await post({ author: await makeUser(db, { type: "doctor", verificationStatus: "pending" }) });
    await post({ author: await makeUser(db, { type: "customer" }) });
    const staff = await makeUser(db);
    await db.user.update({ where: { id: staff }, data: { role: "admin", adminRole: "content" } });
    const official = await post({ author: staff });
    expect((await idsOf(viewer, { verified: true })).sort()).toEqual([verified, official].sort());
  });

  it("Unanswered keeps Ask a Question posts with no visible replies", async () => {
    const viewer = await makeUser(db);
    const author = await approved("doctor");
    const open = await post({ author, topic: "ask-a-question" });
    const answered = await post({ author, topic: "ask-a-question" });
    const hiddenReply = await post({ author, topic: "ask-a-question" });
    await post({ author, topic: "general" });
    await db.threadReply.create({ data: { threadId: answered, authorId: viewer, body: "Try this." } });
    await db.threadReply.create({ data: { threadId: hiddenReply, authorId: viewer, body: "Spam", hidden: true } });
    expect((await idsOf(viewer, { unanswered: true })).sort()).toEqual([open, hiddenReply].sort());
    // The Questions tab is the topic; Unanswered narrows it.
    expect((await idsOf(viewer, { feed: "questions" })).sort()).toEqual([open, answered, hiddenReply].sort());
    expect((await idsOf(viewer, { feed: "questions", unanswered: true })).sort()).toEqual([open, hiddenReply].sort());
  });

  it("Posts with References: a link, a Books or Research topic, or a Books or Research tag", async () => {
    const viewer = await makeUser(db);
    const author = await approved("doctor");
    const link = await post({ author, linkUrl: "https://example.com/paper" });
    const books = await post({ author, topic: "books-classical-references" });
    const research = await post({ author, topic: "research-evidence" });
    const tagged = await post({ author, topic: "general" });
    const plain = await post({ author, topic: "general" });
    const group = await db.tagGroup.findUniqueOrThrow({ where: { key: "13-books-literature" } });
    const member = await db.tagGroupMember.findFirstOrThrow({ where: { groupId: group.id } });
    await db.threadTag.create({ data: { threadId: tagged, tagId: member.tagId } });
    const found = await idsOf(viewer, { references: true });
    expect(found.sort()).toEqual([link, books, research, tagged].sort());
    expect(found).not.toContain(plain);
  });

  it("filters by content type and by topic, and leaves held posts out", async () => {
    const viewer = await makeUser(db);
    const author = await approved("doctor");
    const text = await post({ author, topic: "diet-lifestyle" });
    const video = await post({ author, linkUrl: "https://youtu.be/abcdefghijk" });
    await post({ author, status: "under_review" });
    expect(await idsOf(viewer, { format: "video" })).toEqual([video]);
    expect(await idsOf(viewer, { format: "text" })).toContain(text);
    expect(await idsOf(viewer, { category: "diet-lifestyle" })).toEqual([text]);
  });

  it("combines filters (all must hold) and searches", async () => {
    const viewer = await makeUser(db);
    const doctor = await approved("doctor");
    const student = await approved("student");
    const match = await post({ author: doctor, title: "Triphala dosage question", topic: "ask-a-question" });
    await post({ author: student, title: "Triphala dosage question", topic: "ask-a-question" });
    await post({ author: doctor, title: "Something else", topic: "ask-a-question" });
    expect(await idsOf(viewer, { postedBy: "doctors", search: "triphala", category: "ask-a-question" })).toEqual([match]);
  });
});

describe("tabs", () => {
  it("Latest is newest first; a post the member hid stays out", async () => {
    const viewer = await makeUser(db);
    const author = await approved("doctor");
    const older = await post({ author, at: hoursAgo(5) });
    const newer = await post({ author, at: hoursAgo(2) });
    const hidden = await post({ author, at: hoursAgo(1) });
    await db.threadHide.create({ data: { threadId: hidden, userId: viewer } });
    expect(await idsOf(viewer, {})).toEqual([newer, older]);
  });

  it("Following shows followed accounts AND followed topics, not both required", async () => {
    const viewer = await makeUser(db);
    const followed = await approved("doctor");
    const stranger = await approved("unani_doctor");
    const fromAccount = await post({ author: followed, topic: "general" });
    const fromTopic = await post({ author: stranger, topic: "diet-lifestyle" });
    await post({ author: stranger, topic: "general" });
    expect(await idsOf(viewer, { feed: "following" })).toEqual([]);
    expect(await setFollow(viewer, followed, true)).toEqual({ ok: true, following: true });
    expect(await idsOf(viewer, { feed: "following" })).toEqual([fromAccount]);
    expect(await setTopicFollow(viewer, "diet-lifestyle", true)).toEqual({ ok: true, following: true });
    expect((await idsOf(viewer, { feed: "following" })).sort()).toEqual([fromAccount, fromTopic].sort());
    await setTopicFollow(viewer, "diet-lifestyle", false);
    expect(await idsOf(viewer, { feed: "following" })).toEqual([fromAccount]);
  });

  it("offers suggestions only to a member who follows nothing", async () => {
    const viewer = await makeUser(db);
    const busy = await approved("doctor");
    await post({ author: busy });
    await post({ author: busy });
    await post({ author: await makeUser(db, { type: "customer" }) });
    const suggestions = await readFollowSuggestions(viewer);
    expect(suggestions?.accounts.map((account) => account.id)).toEqual([busy]);
    expect(suggestions?.accounts[0]).toMatchObject({ categoryLabel: "Ayurveda Doctor", followable: true });
    expect(suggestions?.topics.length).toBeGreaterThanOrEqual(12);
    await setTopicFollow(viewer, "case-study", true);
    expect(await readFollowSuggestions(viewer)).toBeNull();
  });

  it("a topic can be followed once, an unknown or hidden one not at all", async () => {
    const viewer = await makeUser(db);
    expect(await setTopicFollow(viewer, "case-study", true)).toEqual({ ok: true, following: true });
    expect(await setTopicFollow(viewer, "case-study", true)).toEqual({ ok: true, following: true });
    expect(await listFollowedTopicKeys(viewer)).toEqual(["case-study"]);
    expect(await setTopicFollow(viewer, "no-such-topic", true)).toEqual({ ok: false, error: "notFound" });
    expect(await setTopicFollow(viewer, "", true)).toEqual({ ok: false, error: "notFound" });
    await db.threadCategory.update({ where: { key: "general" }, data: { active: false } });
    expect(await setTopicFollow(viewer, "general", true)).toEqual({ ok: false, error: "notFound" });
    await db.threadCategory.update({ where: { key: "general" }, data: { active: true } });
    await setTopicFollow(viewer, "case-study", false);
    expect(await listFollowedTopicKeys(viewer)).toEqual([]);
  });

  it("Saved shows only the member's own saves", async () => {
    const viewer = await makeUser(db);
    const other = await makeUser(db);
    const author = await approved("doctor");
    const mine = await post({ author });
    const theirs = await post({ author });
    await post({ author });
    await setSaved(viewer, mine, true);
    await setSaved(other, theirs, true);
    expect(await idsOf(viewer, { feed: "saved" })).toEqual([mine]);
    expect(await idsOf(other, { feed: "saved" })).toEqual([theirs]);
  });
});

describe("saved collections", () => {
  it("creates, files, filters, renames and deletes collections without losing saves", async () => {
    const viewer = await makeUser(db);
    const author = await approved("doctor");
    const a = await post({ author });
    const b = await post({ author });
    await setSaved(viewer, a, true);
    await setSaved(viewer, b, true);
    const made = await createCollection(viewer, "  Panchakarma notes ");
    expect(made).toMatchObject({ ok: true });
    const id = made.id!;
    expect(await moveSave(viewer, a, id)).toEqual({ ok: true });
    expect(await idsOf(viewer, { feed: "saved", collection: id })).toEqual([a]);
    expect(await idsOf(viewer, { feed: "saved", collection: "none" })).toEqual([b]);
    expect((await idsOf(viewer, { feed: "saved", collection: null })).sort()).toEqual([a, b].sort());
    expect(await readCollections(viewer)).toEqual({
      collections: [{ id, name: "Panchakarma notes", count: 1 }],
      total: 2,
      unfiled: 1,
    });
    // The post shows which collection it is in.
    const read = await readThread(viewer, a);
    expect(read?.thread.collectionId).toBe(id);
    expect(await renameCollection(viewer, id, "Therapies")).toEqual({ ok: true });
    expect(await moveSave(viewer, a, null)).toEqual({ ok: true });
    expect(await idsOf(viewer, { feed: "saved", collection: id })).toEqual([]);
    await moveSave(viewer, a, id);
    expect(await deleteCollection(viewer, id)).toEqual({ ok: true });
    expect((await idsOf(viewer, { feed: "saved" })).sort()).toEqual([a, b].sort());
    expect((await readCollections(viewer)).unfiled).toBe(2);
  });

  it("refuses bad, duplicate and too many names, and other members' collections and saves", async () => {
    const viewer = await makeUser(db);
    const other = await makeUser(db);
    const author = await approved("doctor");
    const saved = await post({ author });
    await setSaved(viewer, saved, true);
    expect(await createCollection(viewer, "   ")).toEqual({ ok: false, error: "invalid" });
    expect(await createCollection(viewer, "x".repeat(61))).toEqual({ ok: false, error: "invalid" });
    expect(await createCollection(viewer, 42)).toEqual({ ok: false, error: "invalid" });
    const first = await createCollection(viewer, "Reading");
    expect(await createCollection(viewer, "reading")).toEqual({ ok: false, error: "exists" });
    expect(await renameCollection(viewer, first.id!, "READING")).toEqual({ ok: true });
    // Another member's collection is not yours to file into, rename or delete.
    expect(await moveSave(other, saved, first.id!)).toEqual({ ok: false, error: "notFound" });
    expect(await renameCollection(other, first.id!, "Mine now")).toEqual({ ok: false, error: "notFound" });
    expect(await deleteCollection(other, first.id!)).toEqual({ ok: false, error: "notFound" });
    // A talk you did not save cannot be filed.
    const unsaved = await post({ author });
    expect(await moveSave(viewer, unsaved, first.id!)).toEqual({ ok: false, error: "notFound" });
    // Someone else's collection shows nothing in your Saved tab.
    expect(await idsOf(other, { feed: "saved", collection: first.id! })).toEqual([]);
    for (let n = 0; n < 19; n++) await createCollection(viewer, `Folder ${n}`);
    expect(await createCollection(viewer, "One more")).toEqual({ ok: false, error: "limit" });
  });
});

describe("For You and Trending", () => {
  it("ranks by the member's signals, repeatably, and says why", async () => {
    const viewer = await makeUser(db);
    const followed = await approved("doctor");
    const stranger = await approved("unani_doctor");
    const fromFollowed = await post({ author: followed, topic: "general", at: hoursAgo(20) });
    const interesting = await post({ author: stranger, topic: "panchakarma-therapies", at: hoursAgo(20) });
    const plain = await post({ author: stranger, topic: "general", at: hoursAgo(20) });
    await setFollow(viewer, followed, true);
    await db.userInterest.create({ data: { userId: viewer, interest: "panchakarma_therapies" } });
    const run = async () => (await listFeedPage(viewer, state({ feed: "for_you" }), null, now)).threads;
    const first = await run();
    expect(first.map((thread) => thread.id)).toEqual([fromFollowed, interesting, plain]);
    expect(first.map((thread) => thread.whyKey)).toContain("followed_author");
    expect(first.find((thread) => thread.id === interesting)?.whyKey).toBe("interest");
    expect((await run()).map((thread) => thread.id)).toEqual(first.map((thread) => thread.id));
  });

  it("learns from likes and hides", async () => {
    const viewer = await makeUser(db);
    const author = await approved("doctor");
    const diet1 = await post({ author, topic: "diet-lifestyle", at: hoursAgo(30) });
    const diet2 = await post({ author, topic: "diet-lifestyle", at: hoursAgo(30) });
    const medicine = await post({ author, topic: "medicines-formulations", at: hoursAgo(29) });
    expect((await idsOf(viewer, { feed: "for_you" }))[0]).toBe(medicine);
    await db.threadLike.create({ data: { threadId: diet1, userId: viewer } });
    await db.threadHide.create({ data: { threadId: medicine, userId: viewer } });
    const ids = await idsOf(viewer, { feed: "for_you" });
    expect(ids).toEqual([diet2, diet1].sort((a, b) => ids.indexOf(a) - ids.indexOf(b)));
    expect(ids).not.toContain(medicine);
  });

  it("filters still apply to For You, and a later page continues the ranking", async () => {
    const viewer = await makeUser(db);
    const author = await approved("doctor");
    const unani = await approved("unani_doctor");
    const ids: number[] = [];
    for (let n = 0; n < 25; n++) ids.push(await post({ author, at: hoursAgo(2 + n) }));
    const other = await post({ author: unani });
    const first = await listFeedPage(viewer, state({ feed: "for_you", discipline: "ayurveda" }), null, now);
    expect(first.threads).toHaveLength(20);
    expect(first.nextCursor).toBe("r20");
    const second = await listFeedPage(viewer, state({ feed: "for_you", discipline: "ayurveda" }), first.nextCursor, now);
    expect(second.threads).toHaveLength(5);
    expect(second.nextCursor).toBeNull();
    const all = [...first.threads, ...second.threads].map((thread) => thread.id);
    expect(new Set(all).size).toBe(25);
    expect(all).not.toContain(other);
    expect(all.sort()).toEqual([...ids].sort());
    // A bad cursor starts over rather than failing.
    const reset = await listFeedPage(viewer, state({ feed: "for_you" }), "garbage", now);
    expect(reset.threads.length).toBeGreaterThan(0);
  });

  it("Trending weighs recent replies and likes, not the age of the post", async () => {
    const viewer = await makeUser(db);
    const author = await approved("doctor");
    const quiet = await post({ author, at: hoursAgo(1) });
    const busy = await post({ author, at: hoursAgo(24 * 10) });
    await db.threadReply.create({ data: { threadId: busy, authorId: viewer, body: "Recent reply", createdAt: hoursAgo(3) } });
    await db.threadReply.create({ data: { threadId: busy, authorId: author, body: "Another", createdAt: hoursAgo(2) } });
    // A like from long ago does not count.
    await db.threadLike.create({ data: { threadId: quiet, userId: viewer, createdAt: hoursAgo(24 * 30) } });
    expect(await idsOf(viewer, { sort: "trending" })).toEqual([busy, quiet]);
    expect(await idsOf(viewer, { sort: "latest" })).toEqual([quiet, busy]);
  });
});

describe("visitors and private data", () => {
  it("a visitor never gets personal tabs: only the newest public posts, three in full", async () => {
    const author = await approved("doctor");
    const ids: number[] = [];
    for (let n = 0; n < 7; n++) ids.push(await post({ author, at: hoursAgo(n + 1) }));
    await post({ author, status: "under_review" });
    const visitor = await visitorFeed();
    expect(visitor.full.map((thread) => thread.id)).toEqual(ids.slice(0, 3));
    expect(visitor.blurred.map((preview) => preview.id)).toEqual(ids.slice(3, 6));
    expect(visitor.full.every((thread) => thread.whyKey === null && !thread.savedByMe && !thread.likedByMe)).toBe(true);
  });

  it("an author's identity carries no phone or email, on posts or on comments", async () => {
    const viewer = await makeUser(db);
    const doctorId = await approved("doctor");
    await db.user.update({ where: { id: doctorId }, data: { phoneNumber: "+919876543210", contactPhone: "+919812345678" } });
    await db.professionalProfile.create({
      data: { userId: doctorId, profileKind: "doctor", designation: "Panchakarma Consultant", draft: false },
    });
    const id = await post({ author: doctorId });
    await db.threadReply.create({ data: { threadId: id, authorId: doctorId, body: "Reply from the doctor" } });
    const read = await readThread(viewer, id);
    const text = JSON.stringify(read);
    expect(text).not.toContain("example.test");
    expect(text).not.toContain("9876543210");
    expect(text).not.toContain("9812345678");
    expect(read?.thread.author).toMatchObject({ categoryLabel: "Ayurveda Doctor", roleText: "Panchakarma Consultant", verified: true });
    expect(read?.replies[0]?.author).toMatchObject({ categoryLabel: "Ayurveda Doctor", roleText: "Panchakarma Consultant", verified: true });
  });

  it("a draft profile's role is not shown, and an unverified role is self-declared", async () => {
    const viewer = await makeUser(db);
    const pending = await makeUser(db, { type: "student", verificationStatus: "pending" });
    await db.professionalProfile.create({
      data: { userId: pending, profileKind: "student", designation: "Final year", draft: true },
    });
    const id = await post({ author: pending });
    const author = (await readThread(viewer, id))?.thread.author;
    expect(author).toMatchObject({ categoryLabel: "Ayurveda Student", roleText: null, selfDeclared: true, verified: false });
  });
});
