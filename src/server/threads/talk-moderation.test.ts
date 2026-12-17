import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { listNotifications } from "@/server/notifications/notifications";
import { seedDatabase } from "@/server/seed";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeUser } from "../../../tests/setup/shop";
import { autoHideReportThreshold } from "@/lib/threads";
import { followerBatchSize, notifyFollowersOfThread } from "./follows";
import { listReportedItems, moderateReported } from "./moderation";
import {
  addReply,
  createThread,
  listThreads,
  listThreadsPage,
  readReplies,
  readThread,
  reportReply,
  reportThread,
} from "./threads";

// Reports and auto-hide, the admin decisions, reply notifications, the feed's
// search and paging, paged replies and the batched follower notices.

const logError = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("@/server/errors/record", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/errors/record")>()),
  logError,
}));

let categoryId = 0;
beforeAll(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
  categoryId = (await db.threadCategory.findUniqueOrThrow({ where: { key: "kidney-care" } })).id;
});
beforeEach(async () => {
  await clearAuthTables(db);
  logError.mockClear();
});
afterAll(async () => {
  await clearAuthTables(db);
  await db.$disconnect();
});

const doctor = () => makeUser(db, { type: "doctor", verificationStatus: "approved" });
const post = async (authorId: string, title = "A talk", body = "Details of the thread.") => {
  const result = await createThread(authorId, { categoryId, title, body });
  if (!result.ok) throw new Error("create failed");
  return result.id;
};
const reply = async (authorId: string, threadId: number, body = "A reply", parentId?: number) => {
  expect(await addReply(authorId, threadId, { body, parentId })).toEqual({ ok: true });
  const row = await db.threadReply.findFirstOrThrow({ where: { threadId }, orderBy: { id: "desc" } });
  return row.id;
};
const reporters = (n: number) => Promise.all(Array.from({ length: n }, () => makeUser(db)));
const reason = "Spam or promotion";

describe("auto-hide", () => {
  it("hides a talk at the threshold of different members, once", async () => {
    const author = await doctor();
    const id = await post(author);
    const people = await reporters(autoHideReportThreshold);
    for (const person of people.slice(0, -1)) {
      expect(await reportThread(person, id, reason)).toEqual({ ok: true, autoHidden: false });
    }
    // The same member reporting again is still one report.
    await reportThread(people[0]!, id, "Abusive content");
    expect((await db.thread.findUniqueOrThrow({ where: { id } })).hidden).toBe(false);
    expect(await reportThread(people.at(-1)!, id, reason)).toEqual({ ok: true, autoHidden: true });
    expect((await db.thread.findUniqueOrThrow({ where: { id } })).hidden).toBe(true);
    expect(await listThreads(author)).toHaveLength(0);
    // Hidden talks can't be reported again: nothing changes (idempotent).
    expect(await reportThread(people[0]!, id, reason)).toEqual({ ok: false, error: "notFound" });
    expect(await db.threadReport.count({ where: { threadId: id } })).toBe(autoHideReportThreshold);
  });

  it("hides a reply the same way, and the replies under it", async () => {
    const author = await doctor();
    const id = await post(author);
    const top = await reply(author, id, "Top");
    await reply(author, id, "Nested", top);
    for (const person of await reporters(autoHideReportThreshold)) {
      expect((await reportReply(person, top, reason)).ok).toBe(true);
    }
    expect((await db.threadReply.findUniqueOrThrow({ where: { id: top } })).hidden).toBe(true);
    expect((await readThread(author, id))?.replies).toEqual([]);
    expect(await reportReply(author, 999999, reason)).toEqual({ ok: false, error: "notFound" });
    expect((await reportReply(author, top, "nonsense")).ok).toBe(false);
  });

  it("restoring dismisses the reports, so it is not hidden again at once", async () => {
    const author = await doctor();
    const admin = await doctor();
    const id = await post(author);
    const people = await reporters(autoHideReportThreshold);
    for (const person of people) await reportThread(person, id, reason);
    expect((await listReportedItems("open"))[0]).toMatchObject({
      target: "thread", id, hidden: true, reportCount: autoHideReportThreshold,
    });
    expect(await moderateReported(admin, "thread", id, "restore")).toEqual({ ok: true });
    expect((await db.thread.findUniqueOrThrow({ where: { id } })).hidden).toBe(false);
    expect(await db.threadReport.count({ where: { threadId: id, status: "dismissed", resolvedById: admin } })).toBe(
      autoHideReportThreshold,
    );
    expect(await listReportedItems("open")).toEqual([]);
    // One new report is not enough to hide it again.
    await reportThread(people[0]!, id, reason);
    expect((await db.thread.findUniqueOrThrow({ where: { id } })).hidden).toBe(false);
    expect(await db.adminLog.count({ where: { action: "thread.restore", resourceId: String(id) } })).toBe(1);
  });
});

describe("moderator decisions", () => {
  it("hides, dismisses and deletes, each in the admin log", async () => {
    const author = await doctor();
    const admin = await doctor();
    const a = await doctor();
    const b = await makeUser(db);
    const id = await post(author, "Reported talk");
    const replyId = await reply(author, id, "Reported reply");
    const child = await reply(a, id, "Child", replyId);
    await reportThread(a, id, reason);
    await reportReply(b, replyId, "Abusive content");
    const queue = await listReportedItems("open");
    expect(queue.map((item) => item.target).sort()).toEqual(["reply", "thread"]);
    expect(queue.find((item) => item.target === "reply")).toMatchObject({
      authorName: expect.any(String), threadId: id, reasons: [{ reason: "Abusive content", count: 1 }],
    });

    expect(await moderateReported(admin, "thread", id, "dismiss")).toEqual({ ok: true });
    expect(await db.threadReport.count({ where: { threadId: id, status: "dismissed" } })).toBe(1);

    expect(await moderateReported(admin, "reply", replyId, "hide")).toEqual({ ok: true });
    expect((await listReportedItems("open")).length).toBe(0);
    expect((await listReportedItems("actioned"))[0]).toMatchObject({ target: "reply", id: replyId, hidden: true });

    expect(await moderateReported(admin, "reply", replyId, "delete")).toEqual({ ok: true });
    expect(await db.threadReply.count({ where: { id: { in: [replyId, child] } } })).toBe(0);
    expect(await moderateReported(admin, "thread", id, "delete")).toEqual({ ok: true });
    expect(await moderateReported(admin, "thread", id, "hide")).toEqual({ ok: false, error: "notFound" });
    const actions = (await db.adminLog.findMany({ where: { userId: admin } })).map((row) => row.action).sort();
    expect(actions).toEqual(["reply.delete", "reply.hide", "thread.delete", "thread.report.dismiss"]);
  });
});

describe("reply notifications", () => {
  it("tells the talk's author and the answered author, never yourself, one unread per talk", async () => {
    const author = await doctor();
    const other = await doctor();
    const third = await doctor();
    const id = await post(author, "Kapha talk");
    await reply(author, id, "My own reply");
    expect((await listNotifications(author))).toHaveLength(0);

    const top = await reply(other, id, "First");
    await reply(other, id, "Second");
    let mine = (await listNotifications(author));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ kind: "doctor_talk", read: false, href: `/doctor-talk/${id}#replies-title` });

    // Answering other's reply tells other, and the talk's author once.
    await reply(third, id, "Answer", top);
    expect((await listNotifications(other))).toHaveLength(1);
    mine = (await listNotifications(author));
    expect(mine).toHaveLength(1);
    expect(mine[0]?.title).toContain("replied");

    // Once read, a new reply makes a new notification.
    await db.notification.updateMany({ where: { userId: author }, data: { readAt: new Date() } });
    await reply(third, id, "Again");
    expect((await listNotifications(author))).toHaveLength(2);
  });
});

describe("search and paging", () => {
  it("finds words through the full-text index, short words in titles, and keeps filters", async () => {
    const author = await doctor();
    await post(author, "Managing kapha in spring", "Diet and routine notes.");
    await post(author, "Other topic", "A long discussion of vata balance.");
    await post(author, "AB testing", "Nothing here.");
    const titles = async (search: string) => (await listThreads(author, { search })).map((t) => t.title);
    expect(await titles("KAPHA")).toEqual(["Managing kapha in spring"]);
    expect(await titles("vat")).toEqual(["Other topic"]);
    expect(await titles("ab")).toEqual(["AB testing"]);
    expect(await titles("spring routine")).toEqual(["Managing kapha in spring"]);
    expect(await titles("kapha vata")).toEqual([]);
    expect(await titles("zzzz")).toEqual([]);
    expect(await titles("+-")).toEqual([]);
  });

  it("pages the feed by cursor, pinned talks on the first page only", async () => {
    const author = await doctor();
    const ids: number[] = [];
    for (let i = 0; i < 25; i++) ids.push(await post(author, `Talk ${i}`));
    await db.thread.update({ where: { id: ids[0]! }, data: { pinnedAt: new Date() } });
    const first = await listThreadsPage(author);
    expect(first.threads).toHaveLength(21);
    expect(first.threads[0]?.id).toBe(ids[0]);
    expect(first.nextCursor).not.toBeNull();
    const second = await listThreadsPage(author, null, first.nextCursor);
    expect(second.nextCursor).toBeNull();
    const all = [...first.threads, ...second.threads].map((t) => t.id);
    expect(new Set(all).size).toBe(25);
    expect(second.threads.map((t) => t.id)).not.toContain(ids[0]);
    expect((await listThreadsPage(author, null, "junk")).threads).toHaveLength(21);
  });

  it("pages replies, with the replies under them and the right total", async () => {
    const author = await doctor();
    const id = await post(author);
    const tops: number[] = [];
    for (let i = 0; i < 52; i++) tops.push(await reply(author, id, `Reply ${i}`));
    await reply(author, id, "Under the last", tops.at(-1)!);
    await reply(author, id, "Under the first", tops[0]!);
    const first = await readThread(author, id);
    expect(first?.thread.replyCount).toBe(54);
    expect(first?.replies).toHaveLength(50);
    expect(first?.replies[0]?.replies.map((r) => r.body)).toEqual(["Under the first"]);
    expect(first?.nextCursor).toBe(String(tops[49]));
    const rest = await readReplies(id, first?.nextCursor);
    expect(rest?.replies.map((r) => r.body)).toEqual(["Reply 50", "Reply 51"]);
    expect(rest?.replies[1]?.replies).toHaveLength(1);
    expect(rest?.nextCursor).toBeNull();
    expect(await readReplies(999999, null)).toBeNull();
  });
});

describe("telling followers", () => {
  const follow = async (authorId: string, n: number) => {
    const people = await reporters(n);
    await db.userFollow.createMany({ data: people.map((followerId) => ({ followerId, followingId: authorId })) });
    return people;
  };

  it("writes one batch at a time and counts them", async () => {
    const author = await doctor();
    const people = await follow(author, 7);
    const spy = vi.spyOn(db.notification, "createMany");
    expect(await notifyFollowersOfThread(author, 1, "Title", 3)).toBe(7);
    expect(spy.mock.calls.map(([args]) => (args as { data: unknown[] }).data.length)).toEqual([3, 3, 1]);
    spy.mockRestore();
    expect(await db.notification.count({ where: { userId: { in: people } } })).toBe(7);
    // An exact multiple needs no extra empty read to finish.
    expect(await notifyFollowersOfThread(author, 2, "Title", 7)).toBe(7);
    expect(followerBatchSize).toBe(500);
  });

  it("logs a failed batch and carries on with the next", async () => {
    const author = await doctor();
    await follow(author, 7);
    const real = db.notification.createMany.bind(db.notification);
    let calls = 0;
    const spy = vi.spyOn(db.notification, "createMany").mockImplementation(((args: Parameters<typeof real>[0]) => {
      calls++;
      if (calls === 2) throw new Error("database went away");
      return real(args);
    }) as typeof real);
    expect(await notifyFollowersOfThread(author, 1, "Title", 3)).toBe(4);
    spy.mockRestore();
    expect(calls).toBe(3);
    expect(logError).toHaveBeenCalledTimes(1);
    expect(logError.mock.calls[0]).toMatchObject([
      expect.objectContaining({ message: "database went away" }),
      expect.objectContaining({ where: "notifyFollowersOfThread", batch: 2, threadId: 1 }),
    ]);
  });
});
