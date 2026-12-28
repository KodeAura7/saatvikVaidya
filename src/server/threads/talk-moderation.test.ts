import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { listNotifications } from "@/server/notifications/notifications";
import { seedDatabase } from "@/server/seed";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeUser } from "../../../tests/setup/shop";
import { followerBatchSize, notifyFollowersOfThread } from "./follows";
import { listReportedItems, moderateReported, reviewThread } from "./moderation";
import { searchThreads } from "@/server/search/search";
import {
  addReply,
  appealThread,
  createThread,
  editHeldThread,
  listMyHeldThreads,
  listThreads,
  listThreadsPage,
  readReplies,
  readThread,
  reportReply,
  reportThread,
  setCommentsClosed,
  toggleLike,
  visitorFeed,
  visitorThread,
  withdrawThread,
} from "./threads";

// Reports (which never hide anything), review decisions, closed comments, the admin decisions, reply notifications, the feed's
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
  categoryId = (await db.threadCategory.findUniqueOrThrow({ where: { key: "clinical-discussion" } })).id;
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
const reason = "Spam or Repeated Content";

describe("reports only queue content for review", () => {
  it("never hides a talk, however many members report it", async () => {
    const author = await doctor();
    const id = await post(author);
    const people = await reporters(8);
    for (const person of people) expect(await reportThread(person, id, reason)).toEqual({ ok: true });
    // The same member reporting again is still one report.
    expect(await reportThread(people[0]!, id, "Abusive or Offensive Language")).toEqual({ ok: true });
    const row = await db.thread.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({ hidden: false, status: "published" });
    expect(await listThreads(author)).toHaveLength(1);
    expect(await db.threadReport.count({ where: { threadId: id } })).toBe(8);
    expect(await listReportedItems("open")).toEqual([
      expect.objectContaining({ target: "thread", id, hidden: false, reportCount: 8 }),
    ]);
  });

  it("never hides a reply or the replies under it", async () => {
    const author = await doctor();
    const id = await post(author);
    const top = await reply(author, id, "Top");
    await reply(author, id, "Nested", top);
    for (const person of await reporters(8)) {
      expect((await reportReply(person, top, reason)).ok).toBe(true);
    }
    expect((await db.threadReply.findUniqueOrThrow({ where: { id: top } })).hidden).toBe(false);
    expect((await readThread(author, id))?.replies[0]?.replies).toHaveLength(1);
    expect(await reportReply(author, 999999, reason)).toEqual({ ok: false, error: "notFound" });
    expect((await reportReply(author, top, "nonsense")).ok).toBe(false);
  });

  it("takes the 15 reasons, keeps the optional context for reviewers only", async () => {
    const author = await doctor();
    const id = await post(author);
    const replyId = await reply(author, id, "A reply");
    const reporter = await makeUser(db);
    expect(await reportThread(reporter, id, "Patient Privacy Violation", "  Shows a name  ")).toEqual({ ok: true });
    expect(await reportReply(reporter, replyId, "Other")).toEqual({ ok: true });
    expect(await reportThread(reporter, id, "x".repeat(10), "")).toMatchObject({ ok: false, error: "invalid" });
    expect(await reportThread(reporter, id, "Other", "y".repeat(501))).toMatchObject({ ok: false });
    expect((await db.threadReport.findFirstOrThrow({ where: { threadId: id } })).context).toBe("Shows a name");
    expect((await db.threadReplyReport.findFirstOrThrow({ where: { replyId } })).context).toBeNull();
    // What the author reads never carries the reporter.
    const seen = JSON.stringify(await readThread(author, id));
    expect(seen).not.toContain(reporter);
    expect(seen).not.toContain("Shows a name");
    expect(await reportThread("no-such-user", id, "Other")).toMatchObject({ ok: false, error: "forbidden" });
  });

  it("restoring dismisses the reports", async () => {
    const author = await doctor();
    const admin = await doctor();
    const id = await post(author);
    const people = await reporters(3);
    for (const person of people) await reportThread(person, id, reason);
    expect(await moderateReported(admin, "thread", id, "hide")).toEqual({ ok: true });
    expect((await listReportedItems("actioned"))[0]).toMatchObject({ target: "thread", id, hidden: true });
    expect(await moderateReported(admin, "thread", id, "restore")).toEqual({ ok: true });
    expect((await db.thread.findUniqueOrThrow({ where: { id } })).hidden).toBe(false);
    expect(await db.threadReport.count({ where: { threadId: id, status: "dismissed", resolvedById: admin } })).toBe(3);
    expect(await listReportedItems("open")).toEqual([]);
    expect(await db.adminLog.count({ where: { action: "thread.restore", resourceId: String(id) } })).toBe(1);
  });
});

describe("review decisions", () => {
  const status = async (id: number) => (await db.thread.findUniqueOrThrow({ where: { id } })).status;

  it("holds a talk out of the feed, search and previews, but not from its author or reviewers", async () => {
    const author = await doctor();
    const reviewer = await doctor();
    const stranger = await makeUser(db);
    const id = await post(author, "Held talk about Kapha");
    expect(await reviewThread(reviewer, id, "under_review", "May show a patient name")).toEqual({ ok: true });
    expect(await status(id)).toBe("under_review");

    expect(await listThreads(stranger)).toEqual([]);
    expect(await listThreads(author)).toEqual([]);
    expect(await listThreads(stranger, { search: "Kapha" })).toEqual([]);
    expect((await visitorFeed()).full).toEqual([]);
    expect(await visitorThread(id)).toBeNull();
    expect(await readThread(stranger, id)).toBeNull();
    expect(await readReplies(id, null, { id: stranger })).toBeNull();
    expect(await db.thread.count({ where: { id, status: "published" } })).toBe(0);
    expect(await searchThreads(stranger, "Kapha")).toEqual({ total: 0, items: [] });
    // Nobody can react to, reply to or report it.
    expect(await addReply(stranger, id, { body: "hello" })).toMatchObject({ ok: false, error: "notFound" });
    expect(await toggleLike(stranger, id)).toMatchObject({ ok: false, error: "notFound" });
    expect(await reportThread(stranger, id, "Other")).toMatchObject({ ok: false, error: "notFound" });

    // The author and a reviewer can open it, with the reason.
    const own = await readThread(author, id);
    expect(own?.thread.held).toMatchObject({ status: "under_review", reason: "May show a patient name" });
    expect((await readThread(reviewer, id, true))?.thread.id).toBe(id);
    expect(await readThread(reviewer, id)).toBeNull();
    expect(await listMyHeldThreads(author)).toEqual([
      { id, title: "Held talk about Kapha", status: "under_review", reason: "May show a patient name" },
    ]);

    // Published again: back in the feed, the reason cleared.
    expect(await reviewThread(reviewer, id, "published", "")).toEqual({ ok: true });
    expect((await listThreads(stranger)).map((t) => t.id)).toEqual([id]);
    expect((await readThread(author, id))?.thread.held).toBeNull();
  });

  it("logs every decision with reviewer, reason and time, tells the author, and needs a reason", async () => {
    const author = await doctor();
    const reviewer = await doctor();
    const id = await post(author, "Needs work");
    await reportThread(await makeUser(db), id, "False or Misleading Medical Information", "Secret reporter note");
    expect(await reviewThread(reviewer, id, "changes_needed", "")).toMatchObject({ ok: false, error: "invalid" });
    expect(await reviewThread(reviewer, id, "not_published", "x".repeat(501))).toMatchObject({ ok: false });
    expect(await status(id)).toBe("published");
    expect(await reviewThread(reviewer, 999999, "published", "")).toEqual({ ok: false, error: "notFound" });

    expect(await reviewThread(reviewer, id, "changes_needed", "Remove the patient photo")).toEqual({ ok: true });
    const log = await db.threadReview.findMany({ where: { threadId: id } });
    expect(log).toEqual([
      expect.objectContaining({ reviewerId: reviewer, decision: "changes_needed", reason: "Remove the patient photo" }),
    ]);
    expect(log[0]?.createdAt).toBeInstanceOf(Date);
    // Open reports are resolved by the decision.
    expect(await db.threadReport.count({ where: { threadId: id, status: "open" } })).toBe(0);
    const notes = await listNotifications(author);
    const notice = notes.find((n) => n.href === `/doctor-talk/${id}`);
    expect(notice).toMatchObject({ kind: "doctor_talk", title: "Changes needed on your post" });
    expect(notice?.body).toContain("Remove the patient photo");
    expect(JSON.stringify(notes)).not.toContain("Secret reporter note");
  });

  it("lets the author edit and resubmit, withdraw, and appeal a refusal once", async () => {
    const author = await doctor();
    const reviewer = await doctor();
    const other = await doctor();
    const id = await post(author, "Draft");
    await reviewThread(reviewer, id, "changes_needed", "Reword the claim");
    expect(await editHeldThread(other, id, { title: "Hijack", body: "Somebody else's words" })).toMatchObject({ ok: false });
    expect(await editHeldThread(author, id, { title: "Short", body: "x" })).toMatchObject({ ok: false, error: "invalid" });
    expect(await editHeldThread(author, id, { title: "Better title", body: "A much better body text." })).toEqual({ ok: true });
    expect(await db.thread.findUniqueOrThrow({ where: { id } })).toMatchObject({
      status: "under_review", statusReason: null, title: "Better title",
    });
    // Waiting in the reviewers' queue with no report at all.
    expect((await listReportedItems("open"))[0]).toMatchObject({ target: "thread", id, status: "under_review" });

    await reviewThread(reviewer, id, "not_published", "Cannot be verified");
    expect(await appealThread(other, id, "Please look again at the references")).toMatchObject({ ok: false });
    expect(await appealThread(author, id, "short")).toMatchObject({ ok: false, error: "invalid" });
    expect(await appealThread(author, id, "Please look again at the references")).toEqual({ ok: true });
    expect(await appealThread(author, id, "A second appeal should be refused")).toMatchObject({ ok: false });
    const queued = (await listReportedItems("open"))[0];
    expect(queued).toMatchObject({ id, appeal: { text: "Please look again at the references", pending: true } });
    expect(queued?.history[0]).toMatchObject({ decision: "not_published", reason: "Cannot be verified" });
    expect((await readThread(author, id))?.thread.held).toMatchObject({ canAppeal: false, appealed: true });

    // An answer to the appeal closes it.
    await reviewThread(reviewer, id, "published", "");
    expect((await db.thread.findUniqueOrThrow({ where: { id } })).appealStatus).toBe("decided");
    expect(await listReportedItems("open")).toEqual([]);

    // Withdrawing is the author's alone and is final.
    const held = await post(author, "To withdraw");
    await reviewThread(reviewer, held, "under_review", "Checking");
    expect(await withdrawThread(other, held)).toMatchObject({ ok: false });
    expect(await withdrawThread(author, held)).toEqual({ ok: true });
    expect(await status(held)).toBe("withdrawn");
    expect(await reviewThread(reviewer, held, "published", "")).toEqual({ ok: false, error: "notFound" });
    expect(await listThreads(author)).toHaveLength(1);
  });
});

describe("closed comments", () => {
  it("lets only the author close and reopen; replies stay readable; new ones are refused", async () => {
    const author = await doctor();
    const reader = await makeUser(db);
    const id = await post(author);
    await reply(reader, id, "Before closing");
    expect(await setCommentsClosed(reader, id, true)).toMatchObject({ ok: false });
    expect(await setCommentsClosed(author, id, true)).toEqual({ ok: true });
    expect(await addReply(reader, id, { body: "Too late" })).toEqual({ ok: false, error: "closed" });
    expect(await addReply(author, id, { body: "Even the author" })).toEqual({ ok: false, error: "closed" });
    const read = await readThread(reader, id);
    expect(read?.thread.commentsClosed).toBe(true);
    expect(read?.replies.map((r) => r.body)).toEqual(["Before closing"]);
    expect(await setCommentsClosed(author, id, false)).toEqual({ ok: true });
    expect(await addReply(reader, id, { body: "Reopened" })).toEqual({ ok: true });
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
    await reportReply(b, replyId, "Abusive or Offensive Language");
    const queue = await listReportedItems("open");
    expect(queue.map((item) => item.target).sort()).toEqual(["reply", "thread"]);
    expect(queue.find((item) => item.target === "reply")).toMatchObject({
      authorName: expect.any(String), threadId: id, reasons: [{ reason: "Abusive or Offensive Language", count: 1 }],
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
    const rest = await readReplies(id, first?.nextCursor, { id: author });
    expect(rest?.replies.map((r) => r.body)).toEqual(["Reply 50", "Reply 51"]);
    expect(rest?.replies[1]?.replies).toHaveLength(1);
    expect(rest?.nextCursor).toBeNull();
    expect(await readReplies(999999, null, { id: author })).toBeNull();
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
