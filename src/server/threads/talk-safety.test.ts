import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { getStorage } from "@/server/storage";
import { parseByteRange } from "@/server/storage/serve";
import { searchThreads, searchInfluencers } from "@/server/search/search";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeUser } from "../../../tests/setup/shop";
import { readCollections } from "./collections";
import { listFeedPage, readRankProfile } from "./feed";
import { readProfile, setFollow } from "./follows";
import { readFollowSuggestions } from "./topics";
import { notifyReply } from "./reply-notify";
import {
  blockedIdsOf,
  isBlockedBy,
  listBlockedAndMuted,
  setBlock,
  setMute,
  setNotInterested,
} from "./blocks";
import {
  addReply,
  createThread,
  deleteThread,
  findViewableReplyMedia,
  findViewableThreadImage,
  hideThread,
  isPreviewImage,
  listThreads,
  readReplies,
  readThread,
  reportReply,
  reportThread,
  setSaved,
  toggleLike,
  visitorFeed,
  visitorThread,
  votePoll,
} from "./threads";
import { canOpenRestrictedCases } from "@/lib/threads";
import { parseFeedState } from "@/lib/talk-feed";

// Block / Mute / Not Interested (B10), restricted clinical cases (B11) and
// comment and post media (B12). Every access path is checked for a visitor,
// a member who is not verified, and a member our team verified.

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const mp4 = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 1, 2, 3]);
const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4]);
const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 1, 2]);

let clinicalId = 0;
let studyId = 0;
let askId = 0;

beforeAll(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
  clinicalId = (await db.threadCategory.findUniqueOrThrow({ where: { key: "clinical-discussion" } })).id;
  studyId = (await db.threadCategory.findUniqueOrThrow({ where: { key: "case-study" } })).id;
  askId = (await db.threadCategory.findUniqueOrThrow({ where: { key: "ask-a-question" } })).id;
});

beforeEach(async () => {
  await clearAuthTables(db);
});

afterAll(async () => {
  await clearAuthTables(db);
  await db.$disconnect();
});

const doctor = () => makeUser(db, { type: "doctor", verificationStatus: "approved" });
const student = () => makeUser(db, { type: "student", verificationStatus: "approved" });
const pendingDoctor = () => makeUser(db, { type: "doctor", verificationStatus: "pending" });
const customer = () => makeUser(db, { type: "customer" });
const post = (categoryId: number, extra: object = {}) => ({
  categoryId,
  title: "A restricted case of vata",
  body: "A 40 year old presented with long standing joint pain.",
  ...extra,
});

/** A restricted case by a verified doctor, with a stored image and a reply. */
async function makeCase(author: string) {
  const created = await createThread(author, post(studyId, { clinicalCase: "on" }), [png]);
  if (!created.ok) throw new Error(`create failed: ${JSON.stringify(created)}`);
  const image = await db.threadImage.findFirstOrThrow({ where: { threadId: created.id } });
  return { id: created.id, imageId: image.id };
}

describe("who may open restricted cases", () => {
  it("is staff, or a member our team approved in a professional category", () => {
    const ok = (userTypeKey: string, verificationStatus: string, isStaff = false) =>
      canOpenRestrictedCases({ userTypeKey, verificationStatus, isStaff });
    expect(ok("doctor", "approved")).toBe(true);
    expect(ok("student", "approved")).toBe(true);
    expect(ok("clinic", "approved")).toBe(true);
    expect(ok("doctor", "pending")).toBe(false);
    expect(ok("doctor", "rejected")).toBe(false);
    expect(ok("pharmacy", "approved")).toBe(false);
    expect(ok("customer", "none")).toBe(false);
    expect(ok("customer", "none", true)).toBe(true);
    expect(canOpenRestrictedCases(null)).toBe(false);
  });
});

describe("marking a post a clinical case", () => {
  it("makes it restricted in the two clinical topics only", async () => {
    const author = await doctor();
    const a = await createThread(author, post(studyId, { clinicalCase: "on" }));
    const b = await createThread(author, post(clinicalId, { clinicalCase: true }));
    const plain = await createThread(author, post(clinicalId));
    for (const r of [a, b, plain]) if (!r.ok) throw new Error("create failed");
    const visibility = async (id: number) => (await db.thread.findUniqueOrThrow({ where: { id } })).visibility;
    expect(await visibility((a as { id: number }).id)).toBe("restricted");
    expect(await visibility((b as { id: number }).id)).toBe("restricted");
    expect(await visibility((plain as { id: number }).id)).toBe("public");
    expect(await createThread(author, post(askId, { clinicalCase: "on" }))).toMatchObject({
      ok: false,
      error: "invalid",
      fieldErrors: { clinicalCase: expect.any(String) },
    });
  });

  it("is refused for someone who has lost verification", async () => {
    const author = await doctor();
    await db.user.update({ where: { id: author }, data: { verificationStatus: "rejected" } });
    expect(await createThread(author, post(studyId, { clinicalCase: "on" }))).toEqual({
      ok: false,
      error: "forbidden",
    });
  });
});

describe("restricted cases stay private on every path", () => {
  it("hides them from visitors: feed, thread page, previews and image files", async () => {
    const { id, imageId } = await makeCase(await doctor());
    expect(JSON.stringify(await visitorFeed())).not.toContain("restricted case");
    expect(await visitorThread(id)).toBeNull();
    expect(await isPreviewImage(imageId)).toBe(false);
    expect(await findViewableThreadImage(imageId)).toBeNull();
  });

  it("hides them from members who are not verified, and opens them for verified ones", async () => {
    const author = await doctor();
    const { id, imageId } = await makeCase(author);
    const reply = await addReply(author, id, { body: "Own note" });
    expect(reply.ok).toBe(true);
    const verified = await student();
    const blocked = [await pendingDoctor(), await customer()];

    expect((await readThread(verified, id))?.thread.id).toBe(id);
    expect((await readThread(verified, id))?.thread.clinicalCase).toBe(true);
    expect(await findViewableThreadImage(imageId, { id: verified })).not.toBeNull();
    expect(await readReplies(id, null, { id: verified })).not.toBeNull();
    expect((await listThreads(verified)).map((t) => t.id)).toContain(id);

    for (const member of blocked) {
      expect(await readThread(member, id)).toBeNull();
      expect(await findViewableThreadImage(imageId, { id: member })).toBeNull();
      expect(await readReplies(id, null, { id: member })).toBeNull();
      expect((await listThreads(member)).map((t) => t.id)).not.toContain(id);
      // Direct writes find nothing, the same as a missing post.
      expect(await toggleLike(member, id)).toEqual({ ok: false, error: "notFound" });
      expect(await setSaved(member, id, true)).toEqual({ ok: false, error: "notFound" });
      expect(await addReply(member, id, { body: "Hello there" })).toEqual({ ok: false, error: "notFound" });
      expect(await reportThread(member, id, "Spam or Repeated Content")).toEqual({ ok: false, error: "notFound" });
      expect(await hideThread(member, id)).toEqual({ ok: false, error: "notFound" });
      expect(await setNotInterested(member, id, true)).toEqual({ ok: false, error: "notFound" });
    }
    // Staff may open it to review.
    const staff = await customer();
    await db.user.update({ where: { id: staff }, data: { role: "admin" } });
    expect(await readThread(staff, id)).not.toBeNull();
  });

  it("checks again on every open: losing verification closes it, and a share link or saved item grants nothing", async () => {
    const author = await doctor();
    const { id, imageId } = await makeCase(author);
    const member = await student();
    expect(await setSaved(member, id, true)).toMatchObject({ ok: true });
    expect(await readThread(member, id)).not.toBeNull();
    await db.user.update({ where: { id: member }, data: { verificationStatus: "rejected" } });
    expect(await readThread(member, id)).toBeNull();
    expect(await findViewableThreadImage(imageId, { id: member })).toBeNull();
    // The saved row is still there, but the Saved tab and its counts show nothing.
    expect(await db.threadSave.count({ where: { userId: member, threadId: id } })).toBe(1);
    const saved = await listFeedPage(member, parseFeedState({ feed: "saved" }));
    expect(saved.threads).toHaveLength(0);
    expect(await readCollections(member)).toMatchObject({ total: 0, unfiled: 0 });
  });

  it("counts a saved case only for members who may open it", async () => {
    const author = await doctor();
    const { id } = await makeCase(author);
    const member = await student();
    await setSaved(member, id, true);
    expect(await readCollections(member)).toMatchObject({ total: 1 });
    expect((await listFeedPage(member, parseFeedState({ feed: "saved" }))).threads.map((t) => t.id)).toEqual([id]);
  });

  it("leaves them out of search: results, counts and snippets (and held cases too)", async () => {
    const author = await doctor();
    const created = await createThread(
      author,
      post(studyId, { clinicalCase: "on", title: "Zqrestrictedword case", body: "Zqrestrictedword details of the patient history." }),
    );
    if (!created.ok) throw new Error("create failed");
    const verified = await student();
    const pending = await pendingDoctor();
    const guest = await customer();

    const found = await searchThreads(verified, "zqrestrictedword");
    expect(found.total).toBe(1);
    expect(found.items[0]?.snippet).toContain("patient history");
    for (const member of [pending, guest]) {
      expect(await searchThreads(member, "zqrestrictedword")).toEqual({ total: 0, items: [] });
      const feed = await listFeedPage(member, parseFeedState({ q: "zqrestrictedword" }));
      expect(feed.threads).toHaveLength(0);
    }
    expect(await searchThreads(null, "zqrestrictedword")).toEqual({ total: 0, items: [] });
    // C4: a restricted case that is also held for review is out of search even for verified members.
    await db.thread.update({ where: { id: created.id }, data: { status: "under_review" } });
    expect(await searchThreads(verified, "zqrestrictedword")).toEqual({ total: 0, items: [] });
  });

  it("leaves them out of profile counts and follow suggestions", async () => {
    const author = await doctor();
    await makeCase(author);
    const viewer = await customer();
    expect((await readProfile(viewer, author))?.postCount).toBe(0);
    const hit = (await searchInfluencers(undefined)).items;
    expect(hit.find((person) => person.id === author)?.postCount ?? 0).toBe(0);
    const suggestions = await readFollowSuggestions(viewer);
    expect(suggestions?.accounts.map((person) => person.id) ?? []).not.toContain(author);
  });

  it("tells only authorised followers about a new case, and only authorised people about replies", async () => {
    const author = await doctor();
    const verified = await student();
    const pending = await pendingDoctor();
    await db.userFollow.createMany({
      data: [
        { followerId: verified, followingId: author },
        { followerId: pending, followingId: author },
      ],
    });
    const created = await createThread(author, post(studyId, { clinicalCase: "on" }));
    if (!created.ok) throw new Error("create failed");
    expect(await db.notification.count({ where: { userId: verified } })).toBe(1);
    expect(await db.notification.count({ where: { userId: pending } })).toBe(0);
    // An unverified answered member is not told what was said in a restricted case.
    await notifyReply({ threadId: created.id, replierId: verified, answeredAuthorId: pending, body: "A private clinical comment" });
    expect(await db.notification.count({ where: { userId: pending } })).toBe(0);
    expect(await db.notification.count({ where: { userId: author } })).toBe(1);
  });
});

describe("Not Interested, Mute and Block", () => {
  async function postBy(author: string, title: string) {
    const created = await createThread(author, { categoryId: askId, title, body: "Body text of the post." });
    if (!created.ok) throw new Error("create failed");
    return created.id;
  }

  it("keeps a talk out of the feed after Not interested, and undoes it", async () => {
    const author = await doctor();
    const member = await customer();
    const id = await postBy(author, "Not for me");
    expect((await listThreads(member)).map((t) => t.id)).toContain(id);
    expect(await setNotInterested(member, id, true)).toEqual({ ok: true });
    expect((await listThreads(member)).map((t) => t.id)).not.toContain(id);
    expect((await listBlockedAndMuted(member)).notInterested.map((t) => t.id)).toEqual([id]);
    await setNotInterested(member, id, false);
    expect((await listThreads(member)).map((t) => t.id)).toContain(id);
  });

  it("weighs similar talks down in For You", async () => {
    const author = await doctor();
    const member = await customer();
    const id = await postBy(author, "Down-rank me");
    await setNotInterested(member, id, true);
    const profile = await readRankProfile(member);
    expect(profile.notInterestedTopics.get("ask-a-question")).toBe(1);
    expect(profile.notInterestedAuthorIds.has(author)).toBe(true);
  });

  it("hides a muted author's talks from feeds without telling them, and unmutes", async () => {
    const author = await doctor();
    const member = await customer();
    const id = await postBy(author, "Muted post");
    expect(await setMute(member, author, true)).toEqual({ ok: true });
    expect((await listThreads(member)).map((t) => t.id)).not.toContain(id);
    expect((await listThreads(member, { authorId: author })).map((t) => t.id)).toContain(id);
    expect(await db.notification.count({ where: { userId: author } })).toBe(0);
    expect((await listBlockedAndMuted(member)).muted.map((p) => p.id)).toEqual([author]);
    await setMute(member, author, false);
    expect((await listThreads(member)).map((t) => t.id)).toContain(id);
    expect(await setMute(member, member, true)).toEqual({ ok: false, error: "self" });
  });

  it("makes a blocked member's talks and comments disappear, ends follows, and refuses their reply or follow without saying why", async () => {
    const blocker = await doctor();
    const blocked = await doctor();
    const third = await customer();
    const byBlocked = await postBy(blocked, "By the blocked one");
    const byBlocker = await postBy(blocker, "By the blocker");
    await db.userFollow.create({ data: { followerId: blocked, followingId: blocker } });
    // A comment by the blocked member on a third talk.
    const thirdTalk = await postBy(third === blocker ? blocker : await doctor(), "A third talk");
    expect(await addReply(blocked, thirdTalk, { body: "Visible comment" })).toEqual({ ok: true });

    expect(await setBlock(blocker, blocked, true)).toEqual({ ok: true });
    expect(await isBlockedBy(blocker, blocked)).toBe(true);
    expect(await blockedIdsOf(blocker)).toEqual([blocked]);
    expect(await db.userFollow.count()).toBe(0);
    expect((await listThreads(blocker)).map((t) => t.id)).not.toContain(byBlocked);
    expect((await listThreads(blocker, { authorId: blocked })).map((t) => t.id)).toEqual([]);
    expect((await readThread(blocker, thirdTalk))?.replies).toHaveLength(0);
    // The blocked member still sees everything, and is only refused the reply and the follow.
    expect((await listThreads(blocked)).map((t) => t.id)).toContain(byBlocker);
    expect((await readThread(blocked, thirdTalk))?.replies).toHaveLength(1);
    expect(await addReply(blocked, byBlocker, { body: "Trying to reply" })).toEqual({ ok: false, error: "forbidden" });
    expect(await db.threadReply.count({ where: { threadId: byBlocker } })).toBe(0);
    expect(await setFollow(blocked, blocker, true)).toEqual({ ok: false, error: "notFound" });
    // Nor may they answer the blocker's comment on someone else's talk.
    const blockerComment = await addReply(blocker, thirdTalk, { body: "Comment of the blocker" });
    expect(blockerComment.ok).toBe(true);
    const row = await db.threadReply.findFirstOrThrow({ where: { authorId: blocker } });
    expect(await addReply(blocked, thirdTalk, { body: "Answer", parentId: row.id })).toEqual({ ok: false, error: "forbidden" });

    expect((await listBlockedAndMuted(blocker)).blocked.map((p) => p.id)).toEqual([blocked]);
    await setBlock(blocker, blocked, false);
    expect((await listThreads(blocker)).map((t) => t.id)).toContain(byBlocked);
    expect(await addReply(blocked, byBlocker, { body: "Now allowed" })).toEqual({ ok: true });
  });
});

describe("comment media and video upload", () => {
  async function plainPost(author: string) {
    const created = await createThread(author, { categoryId: askId, title: "A talk for replies", body: "Body text of the post." });
    if (!created.ok) throw new Error("create failed");
    return created.id;
  }

  it("lets only roles with the media right attach photos or a video to a reply, on every request", async () => {
    const talk = await plainPost(await doctor());
    const noMedia = [await customer(), await pendingDoctor(), await makeUser(db, { type: "therapist", verificationStatus: "approved" })];
    for (const member of noMedia) {
      expect(await addReply(member, talk, { body: "With a photo" }, { images: [png] })).toEqual({ ok: false, error: "forbidden" });
      expect(await addReply(member, talk, { body: "With a video" }, { video: mp4 })).toEqual({ ok: false, error: "forbidden" });
      // A text reply is still fine for everyone.
      expect(await addReply(member, talk, { body: "Just text" })).toEqual({ ok: true });
    }
    expect(await db.threadReplyMedia.count()).toBe(0);
  });

  it("stores photos and a video from their real type, and rejects the rest", async () => {
    const talk = await plainPost(await doctor());
    const member = await student();
    expect(await addReply(member, talk, { body: "Two photos" }, { images: [png, png] })).toEqual({ ok: true });
    expect(await addReply(member, talk, { body: "A video" }, { video: mp4 })).toEqual({ ok: true });
    expect(await addReply(member, talk, { body: "A webm" }, { video: webm })).toEqual({ ok: true });
    const types = (await db.threadReplyMedia.findMany({ orderBy: { id: "asc" } })).map((m) => m.contentType);
    expect(types).toEqual(["image/png", "image/png", "video/mp4", "video/webm"]);
    const keys = (await db.threadReplyMedia.findMany()).map((m) => m.fileKey);
    for (const key of keys) {
      expect(key).toMatch(/^replies\/[a-z0-9_-]+\/[0-9a-f]{32}\.(png|mp4|webm)$/);
      expect(await getStorage().get(key)).not.toBeNull();
    }
    // A PDF named as a photo, too many photos, mixed media and an oversized video are refused.
    expect(await addReply(member, talk, { body: "A pdf" }, { images: [pdf] })).toMatchObject({ ok: false, error: "invalid" });
    expect(await addReply(member, talk, { body: "Three" }, { images: [png, png, png] })).toMatchObject({ ok: false, error: "invalid" });
    expect(await addReply(member, talk, { body: "Mixed" }, { images: [png], video: mp4 })).toMatchObject({ ok: false, error: "invalid" });
    const big = new Uint8Array(40 * 1024 * 1024 + 1);
    big.set(mp4);
    expect(await addReply(member, talk, { body: "Too big" }, { video: big })).toMatchObject({ ok: false, error: "invalid" });
    expect(await addReply(member, talk, { body: "A pdf as video" }, { video: pdf })).toMatchObject({ ok: false, error: "invalid" });
    expect(await db.threadReply.count()).toBe(3);
  });

  it("shows reply media in the thread and serves it by the same access rules as the post", async () => {
    const author = await doctor();
    const talk = await plainPost(author);
    const member = await student();
    await addReply(member, talk, { body: "With a photo" }, { images: [png] });
    const media = await db.threadReplyMedia.findFirstOrThrow();
    const read = await readThread(author, talk);
    expect(read?.replies[0]?.media).toEqual([{ id: media.id, kind: "image" }]);
    expect(await findViewableReplyMedia(media.id, { id: author })).toMatchObject({ contentType: "image/png" });
    // Held, hidden and blocked.
    await db.thread.update({ where: { id: talk }, data: { status: "under_review" } });
    expect(await findViewableReplyMedia(media.id, { id: await customer() })).toBeNull();
    await db.thread.update({ where: { id: talk }, data: { status: "published" } });
    await db.threadReply.updateMany({ where: { threadId: talk }, data: { hidden: true } });
    expect(await findViewableReplyMedia(media.id, { id: author })).toBeNull();
    await db.threadReply.updateMany({ where: { threadId: talk }, data: { hidden: false } });
    await setBlock(author, member, true);
    expect(await findViewableReplyMedia(media.id, { id: author })).toBeNull();
  });

  it("keeps media of a restricted case's replies and a post's own video behind the restricted rule", async () => {
    const author = await doctor();
    const { id } = await makeCase(author);
    const member = await student();
    await addReply(member, id, { body: "Case reply" }, { images: [png] });
    const media = await db.threadReplyMedia.findFirstOrThrow();
    expect(await findViewableReplyMedia(media.id, { id: member })).not.toBeNull();
    for (const viewer of [await pendingDoctor(), await customer()]) {
      expect(await findViewableReplyMedia(media.id, { id: viewer })).toBeNull();
    }
    const video = await createThread(author, post(studyId, { clinicalCase: "on" }), [], { video: mp4 });
    if (!video.ok) throw new Error("create failed");
    const row = await db.threadImage.findFirstOrThrow({ where: { threadId: video.id } });
    expect(row.contentType).toBe("video/mp4");
    expect(await findViewableThreadImage(row.id, { id: member })).not.toBeNull();
    expect(await findViewableThreadImage(row.id, { id: await customer() })).toBeNull();
    expect(await findViewableThreadImage(row.id)).toBeNull();
  });

  it("uploads a post video only for the media right, checks its bytes, and keeps it apart from images and links", async () => {
    const author = await doctor();
    const created = await createThread(author, post(askId), [], { video: webm });
    if (!created.ok) throw new Error("create failed");
    const view = (await readThread(author, created.id))?.thread;
    expect(view?.videos).toHaveLength(1);
    expect(view?.images).toHaveLength(0);
    expect(await createThread(author, post(askId), [], { video: pdf })).toMatchObject({ ok: false, error: "invalid" });
    expect(await createThread(author, post(askId), [png], { video: mp4 })).toMatchObject({ ok: false, error: "invalid" });
    expect(await createThread(author, post(askId, { link: "https://example.com/x" }), [], { video: mp4 })).toMatchObject({
      ok: false,
      error: "invalid",
    });
    const therapist = await makeUser(db, { type: "therapist", verificationStatus: "approved" });
    expect(await createThread(therapist, post(askId), [], { video: mp4 })).toEqual({ ok: false, error: "forbidden" });
  });

  it("removes the files of a deleted talk's replies", async () => {
    const author = await doctor();
    const talk = await plainPost(author);
    await addReply(await student(), talk, { body: "With a photo" }, { images: [png] });
    const key = (await db.threadReplyMedia.findFirstOrThrow()).fileKey;
    expect(await getStorage().get(key)).not.toBeNull();
    expect(await deleteThread(author, false, talk)).toEqual({ ok: true });
    expect(await getStorage().get(key)).toBeNull();
  });

  it("reports on a reply of a held-back talk as not found", async () => {
    const talk = await plainPost(await doctor());
    const member = await student();
    await addReply(member, talk, { body: "A reply" });
    const reply = await db.threadReply.findFirstOrThrow();
    await db.thread.update({ where: { id: talk }, data: { visibility: "restricted" } });
    expect(await reportReply(await customer(), reply.id, "Spam or Repeated Content")).toEqual({ ok: false, error: "notFound" });
    expect(await reportReply(member, reply.id, "Spam or Repeated Content")).toEqual({ ok: true });
    expect(await votePoll(await customer(), talk, 1)).toEqual({ ok: false, error: "notFound" });
  });
});

describe("byte ranges for streamed video", () => {
  it("reads open, closed and suffix ranges, and rejects the impossible", () => {
    expect(parseByteRange("bytes=0-99", 1000)).toEqual({ start: 0, end: 99 });
    expect(parseByteRange("bytes=500-", 1000)).toEqual({ start: 500, end: 999 });
    expect(parseByteRange("bytes=-100", 1000)).toEqual({ start: 900, end: 999 });
    expect(parseByteRange("bytes=900-5000", 1000)).toEqual({ start: 900, end: 999 });
    expect(parseByteRange("bytes=1000-", 1000)).toBeNull();
    expect(parseByteRange("bytes=5-2", 1000)).toBeNull();
    expect(parseByteRange("bytes=-", 1000)).toBeNull();
    expect(parseByteRange("items=0-1", 1000)).toBeNull();
  });
});
