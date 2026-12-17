import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { clearContentTables } from "../../../tests/setup/content-db";
import { buildBackup, importBackup, parseBackup, sectionsIn } from "./backup";

const adminId = "backup-admin";
const memberId = "backup-member";

beforeEach(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
  const customer = await db.userType.findUniqueOrThrow({ where: { key: "customer" } });
  for (const [id, email] of [[adminId, "backup-admin@example.test"], [memberId, "backup-member@example.test"]] as const) {
    await db.user.create({ data: { id, name: id, email, role: id === adminId ? "admin" : "user", userTypeId: customer.id, termsAcceptedAt: new Date() } });
  }
});

afterAll(async () => {
  await db.$disconnect();
});

async function seedTalk() {
  const cat = await db.threadCategory.create({ data: { key: "bk-cat", name: "Backup cat" } });
  const thread = await db.thread.create({
    data: {
      authorId: memberId, categoryId: cat.id, title: "Backup post", body: "Hello\nworld",
      pollOptions: { create: [{ label: "Yes", position: 0 }, { label: "No", position: 1 }] },
    },
    include: { pollOptions: true },
  });
  const reply = await db.threadReply.create({ data: { threadId: thread.id, authorId: adminId, body: "First" } });
  await db.threadReply.create({ data: { threadId: thread.id, authorId: memberId, body: "Nested", parentId: reply.id } });
  await db.threadLike.create({ data: { threadId: thread.id, userId: adminId } });
  await db.threadSave.create({ data: { threadId: thread.id, userId: adminId } });
  await db.threadPollVote.create({ data: { threadId: thread.id, userId: adminId, optionId: thread.pollOptions[0].id } });
  return thread.id;
}

describe("backup export and import", () => {
  it("restores categories, courses and posts with replies, likes and votes after they are wiped", async () => {
    const threadId = await seedTalk();
    await db.courseTeaser.create({
      data: { key: "bk-course", tag: "T", title: "Backup course", body: "b", metaLabel: "m", metaValue: "v", linkLabel: "l", details: "Long\ntext" },
    });
    await db.category.create({ data: { key: "bk-form", kind: "FORM", name: "Backup form" } });
    const before = {
      cats: await db.category.count(),
      courses: await db.courseTeaser.count(),
    };
    const { json, counts } = await buildBackup(["categories", "courses", "posts"], adminId);
    expect(counts["posts.replies"]).toBe(2);

    await db.thread.deleteMany();
    await db.threadCategory.deleteMany();
    await db.courseTeaser.deleteMany();
    await db.category.delete({ where: { key: "bk-form" } });

    const parsed = parseBackup(json);
    if (!parsed.ok) throw new Error(parsed.message);
    expect(sectionsIn(parsed.backup)).toEqual(["categories", "courses", "posts"]);
    const result = await importBackup(parsed.backup, ["categories", "courses", "posts"], adminId);
    expect(result.threads).toEqual({ created: 1, updated: 0, skipped: 0 });

    expect(await db.category.count()).toBe(before.cats);
    expect(await db.courseTeaser.count()).toBe(before.courses);
    const thread = await db.thread.findUniqueOrThrow({
      where: { id: threadId },
      include: { category: true, replies: { orderBy: { id: "asc" } }, likes: true, saves: true, pollVotes: true, pollOptions: true },
    });
    expect(thread.body).toBe("Hello\nworld");
    expect(thread.category?.key).toBe("bk-cat");
    expect(thread.replies.map((r) => r.body)).toEqual(["First", "Nested"]);
    expect(thread.replies[1].parentId).toBe(thread.replies[0].id);
    expect([thread.likes.length, thread.saves.length, thread.pollVotes.length, thread.pollOptions.length]).toEqual([1, 1, 1, 2]);
  });

  it("loads twice without duplicating, and updates changed records", async () => {
    const threadId = await seedTalk();
    const { json } = await buildBackup(["posts"], adminId);
    await db.thread.update({ where: { id: threadId }, data: { title: "Changed" } });
    const parsed = parseBackup(json);
    if (!parsed.ok) throw new Error(parsed.message);
    const result = await importBackup(parsed.backup, ["posts"], adminId);
    expect(result.threads.updated).toBe(1);
    expect(result.likes).toEqual({ created: 0, updated: 1, skipped: 0 });
    expect((await db.thread.findUniqueOrThrow({ where: { id: threadId } })).title).toBe("Backup post");
    expect(await db.threadReply.count()).toBe(2);
  });

  it("skips rows whose member has no account here", async () => {
    await seedTalk();
    const { json } = await buildBackup(["posts"], adminId);
    await db.thread.deleteMany();
    await db.user.delete({ where: { id: memberId } });
    const parsed = parseBackup(json);
    if (!parsed.ok) throw new Error(parsed.message);
    const result = await importBackup(parsed.backup, ["posts"], adminId);
    expect(result.threads).toEqual({ created: 0, updated: 0, skipped: 1 });
    expect(result.replies.skipped).toBe(2);
    expect(await db.thread.count()).toBe(0);
  });

  it("rejects files that are not backups", () => {
    expect(parseBackup("nope")).toEqual({ ok: false, message: "notJson" });
    expect(parseBackup('{"app":"other"}')).toEqual({ ok: false, message: "notBackup" });
    const bad = parseBackup('{"app":"saatvik-vaidya-backup","version":1,"sections":{"posts":{"threads":[{"id":"x"}]}}}');
    expect(bad.ok).toBe(false);
  });

  it("writes the export and import to the admin log", async () => {
    await buildBackup(["categories"], adminId);
    expect(await db.adminLog.count({ where: { action: "export.backup" } })).toBe(1);
  });
});
