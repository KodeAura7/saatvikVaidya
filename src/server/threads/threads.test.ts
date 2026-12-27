import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { threads as copy } from "@/content/threads";
import { publishingByUserType, type ThreadCapabilities } from "@/lib/threads";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import {
  clearAuthTables,
  clearContentTables,
} from "../../../tests/setup/content-db";
import { makeUser } from "../../../tests/setup/shop";
import { getStorage } from "@/server/storage";
import {
  addReply,
  getCapabilitiesFor,
  createThread,
  findViewableThreadImage,
  listThreadCategories,
  isPreviewImage,
  listThreads,
  visitorFeed,
  visitorThread,
  readThread,
  setSaved,
  toggleLike,
  votePoll,
} from "./threads";

// Dr. Talk threads: only approved doctors post and reply, everyone reads and
// likes, and the author always comes from the caller's id.

beforeAll(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
  valid.categoryId = (
    await db.threadCategory.findUniqueOrThrow({ where: { key: "clinical-discussion" } })
  ).id;
});

beforeEach(async () => {
  await clearAuthTables(db);
});

afterAll(async () => {
  await clearAuthTables(db);
  await db.$disconnect();
});

/** categoryId is the seeded "Clinical Discussion" category, set in beforeAll. */
const valid = {
  categoryId: 0,
  title: "Dosage of Ashwagandha?",
  body: "What dose do you use for stress?",
};

async function doctor() {
  return makeUser(db, { type: "doctor", verificationStatus: "approved" });
}

describe("who may write", () => {
  const all = { comment: true, text: true, media: true, poll: true };
  const commentOnly = { comment: true, text: false, media: false, poll: false };

  it("gives approved doctors, students and clinics everything, and everyone else comments only", async () => {
    expect(await getCapabilitiesFor(await doctor())).toEqual(all);
    expect(
      await getCapabilitiesFor(await makeUser(db, { type: "student", verificationStatus: "approved" })),
    ).toEqual(all);
    expect(
      await getCapabilitiesFor(await makeUser(db, { type: "clinic", verificationStatus: "approved" })),
    ).toEqual(all);
    for (const [type, status] of [
      ["doctor", "pending"],
      ["doctor", "rejected"],
      ["student", "pending"],
      ["clinic", "none"],
      ["customer", "none"],
      ["pharmacy", "approved"],
      ["stockist", "approved"],
    ] as const) {
      expect(
        await getCapabilitiesFor(await makeUser(db, { type, verificationStatus: status })),
        `${type} ${status}`,
      ).toEqual(commentOnly);
    }
    // An unknown account can do nothing.
    expect(await getCapabilitiesFor("no-such-user")).toEqual({
      comment: false,
      text: false,
      media: false,
      poll: false,
    });
  });

  it("checks text, media and poll rights on every direct request", async () => {
    // A text-only role (such as therapist, from task A1) is not seeded yet, so
    // give the pharmacy type one for this test only.
    const table = publishingByUserType as Record<string, ThreadCapabilities>;
    const before = table.pharmacy;
    table.pharmacy = { comment: true, text: true, media: false, poll: false };
    try {
      const textOnly = await makeUser(db, { type: "pharmacy", verificationStatus: "approved" });
      expect(await createThread(textOnly, valid)).toMatchObject({ ok: true });
      expect(await createThread(textOnly, { ...valid, pollOptions: ["Yes", "No"] })).toMatchObject({
        ok: false,
        error: "forbidden",
      });
      expect(
        await createThread(textOnly, { ...valid, link: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }),
      ).toMatchObject({ ok: false, error: "forbidden" });
      expect(await createThread(textOnly, valid, [new Uint8Array([1, 2, 3])])).toMatchObject({
        ok: false,
        error: "forbidden",
      });
      expect(await db.thread.count()).toBe(1);
      expect(await db.threadImage.count()).toBe(0);
    } finally {
      if (before) table.pharmacy = before;
      else delete table.pharmacy;
    }
    // Back to comment only.
    expect(
      await createThread(await makeUser(db, { type: "pharmacy", verificationStatus: "approved" }), valid),
    ).toMatchObject({ ok: false, error: "forbidden" });
  });

  it("lets every member comment, but only publishers start threads", async () => {
    const author = await doctor();
    const created = await createThread(author, valid);
    if (!created.ok) throw new Error("setup failed");
    const customer = await makeUser(db, { type: "customer" });
    expect(await createThread(customer, valid)).toMatchObject({
      ok: false,
      error: "forbidden",
    });
    expect(await addReply(customer, created.id, { body: "hi" })).toEqual({ ok: true });
    expect(await addReply("no-such-user", created.id, { body: "hi" })).toMatchObject({
      ok: false,
      error: "forbidden",
    });
    expect(await db.thread.count()).toBe(1);
    expect(await db.threadReply.count()).toBe(1);
  });

  it("lets every member like, but not unknown users", async () => {
    const author = await doctor();
    const created = await createThread(author, valid);
    if (!created.ok) throw new Error("setup failed");
    const members = [
      await makeUser(db, { type: "customer" }),
      await makeUser(db, { type: "pharmacy", verificationStatus: "approved" }),
      await makeUser(db, { type: "doctor", verificationStatus: "pending" }),
    ];
    for (const id of members)
      expect(await toggleLike(id, created.id)).toEqual({
        ok: true,
        liked: true,
      });
    expect((await readThread(members[0], created.id))?.thread).toMatchObject({
      likeCount: 3,
      likedByMe: true,
    });
    expect(await toggleLike(members[0], created.id)).toEqual({
      ok: true,
      liked: false,
    });
    expect(await toggleLike("no-such-user", created.id)).toMatchObject({
      ok: false,
      error: "forbidden",
    });
    expect(await toggleLike(members[0], 999_999)).toMatchObject({
      ok: false,
      error: "notFound",
    });
    expect(await db.threadLike.count()).toBe(2);
  });
});

describe("threads", () => {
  it("validates input", async () => {
    const id = await doctor();
    const bad = await createThread(id, {
      categoryId: "gossip",
      title: "x",
      body: "short",
    });
    expect(bad).toMatchObject({ ok: false, error: "invalid" });
    if (!bad.ok)
      expect(Object.keys(bad.fieldErrors ?? {}).sort()).toEqual([
        "body",
        "categoryId",
        "title",
      ]);
    expect(await db.thread.count()).toBe(0);
  });

  it("lists newest first, filters by category, and hides hidden threads", async () => {
    const id = await doctor();
    const second = await db.threadCategory.findUniqueOrThrow({
      where: { key: "case-study" },
    });
    const a = await createThread(id, valid);
    const b = await createThread(id, {
      ...valid,
      categoryId: String(second.id),
      title: "A case of PCOS",
    });
    const c = await createThread(id, { ...valid, title: "Hidden one" });
    if (!a.ok || !b.ok || !c.ok) throw new Error("setup failed");
    await db.thread.update({ where: { id: c.id }, data: { hidden: true } });
    const reader = await makeUser(db, { type: "customer" });
    const latest = await listThreads(reader);
    expect(latest.map((t) => t.id)).toEqual([b.id, a.id]);
    expect(latest.map((t) => t.category)).toEqual([
      { key: "case-study", name: "Case Study" },
      { key: "clinical-discussion", name: "Clinical Discussion" },
    ]);
    expect(
      (await listThreads(reader, "case-study")).map((t) => t.id),
    ).toEqual([b.id]);
    expect(await listThreads(reader, "no-such-category")).toEqual([]);
    expect(await readThread(reader, c.id)).toBeNull();
  });

  it("files threads only under an active category, managed by admins", async () => {
    const id = await doctor();
    const reader = await makeUser(db, { type: "customer" });
    const names = (await listThreadCategories()).map((c) => c.name);
    expect(names.slice(0, 3)).toEqual([
      "Clinical Discussion",
      "Case Study",
      "Ask a Question",
    ]);

    const missing = await createThread(id, { ...valid, categoryId: undefined });
    expect(missing).toMatchObject({
      ok: false,
      fieldErrors: { categoryId: copy.errors.category },
    });
    expect(
      await createThread(id, { ...valid, categoryId: 999_999 }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { categoryId: copy.errors.category },
    });

    const temp = await db.threadCategory.create({
      data: { key: "t-temp", name: "Temporary", sortOrder: 5 },
    });
    try {
      const created = await createThread(id, { ...valid, categoryId: temp.id });
      if (!created.ok) throw new Error("setup failed");
      expect((await listThreadCategories())[0]?.name).toBe("Temporary");

      // Hidden: not offered, not a filter, and its threads show without it.
      await db.threadCategory.update({
        where: { id: temp.id },
        data: { active: false },
      });
      expect((await listThreadCategories()).map((c) => c.key)).not.toContain(
        "t-temp",
      );
      expect(
        await createThread(id, { ...valid, categoryId: temp.id }),
      ).toMatchObject({ ok: false, error: "invalid" });
      expect(await listThreads(reader, "t-temp")).toEqual([]);
      const [shown] = await listThreads(reader);
      expect(shown).toMatchObject({ id: created.id, category: null });

      // Deleted: the thread stays, with no category.
      await db.threadCategory.delete({ where: { id: temp.id } });
      expect(
        await db.thread.findUniqueOrThrow({ where: { id: created.id } }),
      ).toMatchObject({ categoryId: null });
    } finally {
      await db.threadCategory.deleteMany({ where: { key: "t-temp" } });
    }
    expect(await db.thread.count()).toBe(1);
  });

  it("counts replies and toggles one like per doctor", async () => {
    const author = await doctor();
    const other = await doctor();
    const created = await createThread(author, valid);
    if (!created.ok) throw new Error("setup failed");
    expect(
      await addReply(other, created.id, { body: "  Try 300 mg.  " }),
    ).toEqual({ ok: true });
    expect(await addReply(other, created.id, { body: "   " })).toMatchObject({
      ok: false,
      error: "invalid",
    });
    expect(await addReply(other, 999_999, { body: "hello" })).toMatchObject({
      ok: false,
      error: "notFound",
    });
    expect(await toggleLike(other, created.id)).toEqual({
      ok: true,
      liked: true,
    });
    const liked = await readThread(other, created.id);
    expect(liked?.thread).toMatchObject({
      replyCount: 1,
      likeCount: 1,
      likedByMe: true,
    });
    expect(liked?.replies[0]).toMatchObject({
      body: "Try 300 mg.",
      author: { isDoctor: true },
    });
    expect((await readThread(author, created.id))?.thread.likedByMe).toBe(
      false,
    );
    expect(await toggleLike(other, created.id)).toEqual({
      ok: true,
      liked: false,
    });
    expect((await readThread(other, created.id))?.thread.likeCount).toBe(0);
  });

  it("nests replies to a reply one level deep", async () => {
    const author = await doctor();
    const other = await doctor();
    const created = await createThread(author, valid);
    const second = await createThread(author, {
      ...valid,
      title: "Another thread",
    });
    if (!created.ok || !second.ok) throw new Error("setup failed");
    await addReply(other, created.id, { body: "Top-level reply" });
    const top = (await readThread(author, created.id))!.replies[0]!;
    expect(
      await addReply(author, created.id, {
        body: "Answer",
        parentId: String(top.id),
      }),
    ).toEqual({ ok: true });
    const answer = (await readThread(author, created.id))!.replies[0]!
      .replies[0]!;
    // Answering the nested reply files it under the same top-level reply.
    expect(
      await addReply(other, created.id, {
        body: "@Dr thanks",
        parentId: answer.id,
      }),
    ).toEqual({ ok: true });
    // A parent from another thread, or one that does not exist, is refused.
    expect(
      await addReply(other, second.id, { body: "Wrong", parentId: top.id }),
    ).toMatchObject({ error: "notFound" });
    expect(
      await addReply(other, created.id, { body: "Gone", parentId: 999_999 }),
    ).toMatchObject({ error: "notFound" });
    expect(
      await addReply(other, created.id, { body: "Bad", parentId: "x" }),
    ).toMatchObject({ error: "invalid" });

    const read = await readThread(author, created.id);
    expect(read?.thread.replyCount).toBe(3);
    expect(read?.replies).toHaveLength(1);
    expect(read?.replies[0]).toMatchObject({ body: "Top-level reply" });
    expect(read?.replies[0]?.replies.map((reply) => reply.body)).toEqual([
      "Answer",
      "@Dr thanks",
    ]);
    expect(
      read?.replies[0]?.replies.every((reply) => reply.replies.length === 0),
    ).toBe(true);

    // Hiding the top-level reply hides the replies under it too.
    await db.threadReply.update({
      where: { id: top.id },
      data: { hidden: true },
    });
    expect((await readThread(author, created.id))?.replies).toEqual([]);
  });

  it("keeps replies to a deleted reply, and lets their authors' accounts be deleted", async () => {
    const author = await doctor();
    const leaver = await doctor();
    const busy = await doctor();
    const created = await createThread(author, valid);
    if (!created.ok) throw new Error("setup failed");
    // One doctor writes a reply, answers in nested replies and answers those
    // again (the case MySQL's cascade limit used to refuse to delete).
    await addReply(busy, created.id, { body: "Busy top" });
    const busyTop = (await readThread(author, created.id))!.replies[0]!;
    for (const body of ["One", "Two", "Three"]) {
      await addReply(busy, created.id, { body, parentId: busyTop.id });
    }
    await addReply(leaver, created.id, { body: "Leaver top" });
    const leaverTop = (await readThread(author, created.id))!.replies[1]!;
    await addReply(author, created.id, {
      body: "Kept answer",
      parentId: leaverTop.id,
    });

    await db.user.delete({ where: { id: leaver } });
    let read = await readThread(author, created.id);
    expect(read?.replies.map((reply) => reply.body)).toEqual([
      "Busy top",
      "Kept answer",
    ]);
    // Answering the promoted reply nests under it.
    const kept = read!.replies[1]!;
    expect(
      await addReply(busy, created.id, {
        body: "Under kept",
        parentId: kept.id,
      }),
    ).toEqual({ ok: true });
    read = await readThread(author, created.id);
    expect(read?.replies[1]?.replies.map((reply) => reply.body)).toEqual([
      "Under kept",
    ]);

    await expect(db.user.delete({ where: { id: busy } })).resolves.toBeTruthy();
    read = await readThread(author, created.id);
    expect(read?.replies.map((reply) => reply.body)).toEqual(["Kept answer"]);
  });
});

describe("polls", () => {
  const withPoll = (pollOptions: string[]) => ({ ...valid, pollOptions });

  it("saves 2 to 6 distinct choices in order and drops blank ones", async () => {
    const id = await doctor();
    const created = await createThread(
      id,
      withPoll(["300 mg", " ", "500 mg ", "", "1 g", ""]),
    );
    if (!created.ok) throw new Error("setup failed");
    const poll = (await readThread(id, created.id))?.thread.poll;
    expect(poll?.options.map((o) => o.label)).toEqual([
      "300 mg",
      "500 mg",
      "1 g",
    ]);
    expect(poll).toMatchObject({
      totalVotes: 0,
      myOptionId: null,
      showResults: true,
    });
    const plain = await createThread(id, valid);
    if (!plain.ok) throw new Error("setup failed");
    expect((await readThread(id, plain.id))?.thread.poll).toBeNull();
  });

  it("refuses too few, too many, too long or repeated choices", async () => {
    const id = await doctor();
    for (const options of [
      ["Only one", "  "],
      ["a", "b", "c", "d", "e", "f", "g"],
      ["a", "x".repeat(121)],
      ["Yes", "yes"],
    ]) {
      const result = await createThread(id, withPoll(options));
      expect(result).toMatchObject({ ok: false, error: "invalid" });
      if (!result.ok)
        expect(Object.keys(result.fieldErrors ?? {})).toEqual(["pollOptions"]);
    }
    expect(await db.thread.count()).toBe(0);
  });

  it("gives every member one vote that moves or is removed", async () => {
    const author = await doctor();
    const created = await createThread(author, withPoll(["Yes", "No"]));
    if (!created.ok) throw new Error("setup failed");
    const [yes, no] = (await readThread(author, created.id))!.thread.poll!
      .options;
    const customer = await makeUser(db, { type: "customer" });
    const other = await doctor();

    const before = (await readThread(customer, created.id))?.thread.poll;
    expect(before).toMatchObject({ myOptionId: null, showResults: false });
    expect(await votePoll(customer, created.id, yes.id)).toEqual({
      ok: true,
      optionId: yes.id,
    });
    expect(await votePoll(other, created.id, yes.id)).toEqual({
      ok: true,
      optionId: yes.id,
    });
    expect(await votePoll(customer, created.id, no.id)).toEqual({
      ok: true,
      optionId: no.id,
    });
    const after = (await readThread(customer, created.id))?.thread.poll;
    expect(after).toMatchObject({
      totalVotes: 2,
      myOptionId: no.id,
      showResults: true,
    });
    expect(after?.options.map((o) => o.votes)).toEqual([1, 1]);

    expect(await votePoll(customer, created.id, no.id)).toEqual({
      ok: true,
      optionId: null,
    });
    expect((await readThread(customer, created.id))?.thread.poll).toMatchObject(
      { totalVotes: 1, myOptionId: null },
    );
    expect(await db.threadPollVote.count()).toBe(1);
  });

  it("refuses unknown users, choices from another thread and hidden threads", async () => {
    const author = await doctor();
    const a = await createThread(author, withPoll(["Yes", "No"]));
    const b = await createThread(author, withPoll(["Up", "Down"]));
    if (!a.ok || !b.ok) throw new Error("setup failed");
    const otherOption = (await readThread(author, b.id))!.thread.poll!
      .options[0];
    const voter = await makeUser(db, { type: "customer" });
    expect(await votePoll("no-such-user", b.id, otherOption.id)).toMatchObject({
      ok: false,
      error: "forbidden",
    });
    expect(await votePoll(voter, a.id, otherOption.id)).toMatchObject({
      ok: false,
      error: "notFound",
    });
    await db.thread.update({ where: { id: b.id }, data: { hidden: true } });
    expect(await votePoll(voter, b.id, otherOption.id)).toMatchObject({
      ok: false,
      error: "notFound",
    });
    expect(await db.threadPollVote.count()).toBe(0);
  });
});

describe("images", () => {
  const png = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4,
  ]);
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 1, 2]);

  it("stores up to four real images privately, in order", async () => {
    const author = await doctor();
    const created = await createThread(author, valid, [png, jpeg]);
    if (!created.ok) throw new Error("create failed");
    const rows = await db.threadImage.findMany({
      where: { threadId: created.id },
      orderBy: { position: "asc" },
    });
    expect(rows.map((row) => row.contentType)).toEqual([
      "image/png",
      "image/jpeg",
    ]);
    expect(rows[0].fileKey).toMatch(
      /^threads\/[a-z0-9_-]+\/[0-9a-f]{32}\.png$/,
    );
    expect(await getStorage().get(rows[0].fileKey)).not.toBeNull();
    expect((await readThread(author, created.id))?.thread.images).toEqual(
      rows.map((row) => row.id),
    );
    expect(await findViewableThreadImage(rows[1].id)).toEqual({
      key: rows[1].fileKey,
      contentType: "image/jpeg",
    });
  });

  it("refuses other files, too many images and too large ones, saving nothing", async () => {
    const author = await doctor();
    expect(await createThread(author, valid, [png, pdf])).toEqual({
      ok: false,
      error: "invalid",
      fieldErrors: { images: copy.errors.imageType },
    });
    expect(
      await createThread(author, valid, [png, png, png, png, png]),
    ).toMatchObject({
      fieldErrors: { images: copy.errors.imageCount },
    });
    const huge = new Uint8Array(5 * 1024 * 1024 + 1);
    huge.set(png);
    expect(await createThread(author, valid, [huge])).toMatchObject({
      fieldErrors: { images: copy.errors.imageTooLarge },
    });
    expect(await db.thread.count()).toBe(0);
    expect(await db.threadImage.count()).toBe(0);
  });

  it("hides the images of a hidden thread", async () => {
    const created = await createThread(await doctor(), valid, [png]);
    if (!created.ok) throw new Error("create failed");
    const image = await db.threadImage.findFirstOrThrow({
      where: { threadId: created.id },
    });
    await db.thread.update({
      where: { id: created.id },
      data: { hidden: true },
    });
    expect(await findViewableThreadImage(image.id)).toBeNull();
    expect(await findViewableThreadImage(999_999)).toBeNull();
  });
});

describe("saved talks, search and formats", () => {
  it("saves a talk privately for one member, and unsaves it", async () => {
    const author = await doctor();
    const created = await createThread(author, valid);
    if (!created.ok) throw new Error("setup failed");
    const member = await makeUser(db, { type: "customer" });
    const other = await makeUser(db, { type: "customer" });
    expect(await setSaved(member, created.id, true)).toEqual({ ok: true, saved: true });
    // Saving twice (a double tap) keeps one save.
    expect(await setSaved(member, created.id, true)).toEqual({ ok: true, saved: true });
    expect(await db.threadSave.count()).toBe(1);
    expect((await listThreads(member, { saved: true })).map((t) => t.id)).toEqual([created.id]);
    expect((await listThreads(member))[0]?.savedByMe).toBe(true);
    expect(await listThreads(other, { saved: true })).toEqual([]);
    expect((await listThreads(other))[0]?.savedByMe).toBe(false);
    expect(await setSaved(member, created.id, false)).toEqual({ ok: true, saved: false });
    expect(await listThreads(member, { saved: true })).toEqual([]);
  });

  it("refuses unknown users, unknown talks and hidden talks", async () => {
    const author = await doctor();
    const created = await createThread(author, valid);
    if (!created.ok) throw new Error("setup failed");
    const member = await makeUser(db, { type: "customer" });
    expect(await setSaved("no-such-user", created.id, true)).toMatchObject({
      ok: false,
      error: "forbidden",
    });
    expect(await setSaved(member, 999_999, true)).toMatchObject({
      ok: false,
      error: "notFound",
    });
    await setSaved(member, created.id, true);
    await db.thread.update({ where: { id: created.id }, data: { hidden: true } });
    expect(await listThreads(member, { saved: true })).toEqual([]);
    const other = await makeUser(db, { type: "customer" });
    expect(await setSaved(other, created.id, true)).toMatchObject({
      ok: false,
      error: "notFound",
    });
  });

  it("finds words in the heading or details, ignoring case", async () => {
    const author = await doctor();
    const a = await createThread(author, { ...valid, title: "Kapha in winter" });
    const b = await createThread(author, {
      ...valid,
      title: "Morning routine",
      body: "Does Triphala help with KAPHA imbalance?",
    });
    const c = await createThread(author, { ...valid, title: "Pitta and diet" });
    if (!a.ok || !b.ok || !c.ok) throw new Error("setup failed");
    const found = await listThreads(author, { search: "kapha" });
    expect(found.map((t) => t.id).sort()).toEqual([a.id, b.id].sort());
    expect(await listThreads(author, { search: "nothing like this" })).toEqual([]);
  });

  it("filters by format: text, photo, video link or poll", async () => {
    const author = await doctor();
    const text = await createThread(author, valid);
    const poll = await createThread(author, { ...valid, pollOptions: ["Yes", "No"] });
    const photo = await createThread(author, valid);
    const video = await createThread(author, valid);
    if (!text.ok || !poll.ok || !photo.ok || !video.ok) throw new Error("setup failed");
    await db.threadImage.create({
      data: {
        threadId: photo.id,
        fileKey: `test/format-${photo.id}.png`,
        contentType: "image/png",
        position: 0,
      },
    });
    await db.thread.update({
      where: { id: video.id },
      data: { linkUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
    });
    const ids = async (format: "text" | "photo" | "video" | "poll") =>
      (await listThreads(author, { format })).map((t) => t.id);
    expect(await ids("text")).toEqual([text.id]);
    expect(await ids("poll")).toEqual([poll.id]);
    expect(await ids("photo")).toEqual([photo.id]);
    expect(await ids("video")).toEqual([video.id]);
  });
});

describe("the signed-out preview", () => {
  it("shows the newest three talks in full, with photo, video link and poll, then only blurred teasers", async () => {
    const author = await doctor();
    const made: number[] = [];
    for (let i = 0; i < 5; i++) {
      const created = await createThread(author, {
        ...valid,
        title: `Visitor talk ${i}`,
        body: `Body ${i} ${"long text ".repeat(40)}`,
        ...(i === 4 ? { pollOptions: ["Yes", "No"] } : {}),
      });
      if (!created.ok) throw new Error("setup failed");
      made.push(created.id);
    }
    const [oldest, , third, fourth, newest] = made as [number, number, number, number, number];
    const oldImage = await db.threadImage.create({
      data: { threadId: oldest, fileKey: `test/prev-old-${oldest}.png`, contentType: "image/png", position: 0 },
    });
    const newImage = await db.threadImage.create({
      data: { threadId: newest, fileKey: `test/prev-new-${newest}.png`, contentType: "image/png", position: 0 },
    });
    await db.thread.update({
      where: { id: newest },
      data: { linkUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
    });

    const feed = await visitorFeed();
    expect(feed.full.map((t) => t.id)).toEqual([newest, fourth, third]);
    expect(feed.full[0]?.images).toEqual([newImage.id]);
    expect(feed.full[0]?.poll?.options.map((o) => o.label)).toEqual(["Yes", "No"]);
    expect(feed.full[0]?.link).not.toBeNull();
    // A full post is the whole text.
    expect(feed.full[2]?.body.length).toBeGreaterThan(300);
    // The next posts are teasers: a title and a few characters, never the whole text.
    expect(feed.blurred.map((t) => t.id)).toEqual([made[1], oldest]);
    for (const teaser of feed.blurred) {
      expect(Object.keys(teaser).sort()).toEqual(["id", "snippet", "title"]);
      expect(teaser.snippet.length).toBeLessThanOrEqual(80);
    }
    expect(JSON.stringify(feed.blurred)).not.toContain("long text ".repeat(20));

    expect((await visitorThread(third))?.kind).toBe("full");
    expect((await visitorThread(oldest))?.kind).toBe("blurred");
    expect(await visitorThread(999_999)).toBeNull();

    expect(await isPreviewImage(newImage.id)).toBe(true);
    expect(await isPreviewImage(oldImage.id)).toBe(false);
  });
});

