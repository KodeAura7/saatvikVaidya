import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { listNotifications } from "@/server/notifications/notifications";
import { seedDatabase } from "@/server/seed";
import {
  clearAuthTables,
  clearContentTables,
} from "../../../tests/setup/content-db";
import { makeUser } from "../../../tests/setup/shop";
import { listPeople, readProfile, setFollow } from "./follows";
import { createThread, listThreads } from "./threads";

// Dr. Talk follows: members follow verified doctors, see the counts and
// lists, get a notification when a followed doctor posts, and see those
// threads under "Following".

let categoryId = 0;

beforeAll(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
  categoryId = (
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

const doctor = () =>
  makeUser(db, { type: "doctor", verificationStatus: "approved" });

const post = (authorId: string, title: string) =>
  createThread(authorId, { categoryId, title, body: "Details of the thread." });

describe("profiles", () => {
  it("exist for verified doctors only", async () => {
    const viewer = await makeUser(db);
    const dr = await doctor();
    const profile = await readProfile(viewer, dr);
    expect(profile).toMatchObject({
      id: dr,
      isDoctor: true,
      isMe: false,
      followedByMe: false,
      postCount: 0,
      followerCount: 0,
      followingCount: 0,
    });
    expect((await readProfile(dr, dr))?.isMe).toBe(true);
    const pending = await makeUser(db, { type: "doctor", verificationStatus: "pending" });
    expect(await readProfile(viewer, pending)).toBeNull();
    expect(await readProfile(viewer, viewer)).toBeNull();
    expect(await readProfile(viewer, "no-such-user")).toBeNull();
    expect(await readProfile(viewer, "")).toBeNull();
    expect(await readProfile(viewer, 42)).toBeNull();
  });

  it("count only visible threads", async () => {
    const dr = await doctor();
    const shown = await post(dr, "Shown thread");
    const hidden = await post(dr, "Hidden thread");
    if (!shown.ok || !hidden.ok) throw new Error("setup failed");
    await db.thread.update({ where: { id: hidden.id }, data: { hidden: true } });
    expect((await readProfile(dr, dr))?.postCount).toBe(1);
    expect((await listThreads(dr, { authorId: dr })).map((t) => t.title)).toEqual(["Shown thread"]);
  });
});

describe("follow and unfollow", () => {
  it("follows a doctor once, unfollows, and counts both sides", async () => {
    const member = await makeUser(db);
    const dr = await doctor();
    expect(await setFollow(member, dr, true)).toEqual({ ok: true, following: true });
    expect(await setFollow(member, dr, true)).toEqual({ ok: true, following: true });
    expect(await db.userFollow.count()).toBe(1);

    const profile = await readProfile(member, dr);
    expect(profile).toMatchObject({ followedByMe: true, followerCount: 1 });

    const other = await doctor();
    await setFollow(dr, other, true);
    expect((await readProfile(member, dr))?.followingCount).toBe(1);

    expect(await setFollow(member, dr, false)).toEqual({ ok: true, following: false });
    expect(await setFollow(member, dr, false)).toEqual({ ok: true, following: false });
    expect((await readProfile(member, dr))?.followerCount).toBe(0);
  });

  it("refuses following yourself, customers, unverified doctors and unknown ids", async () => {
    const dr = await doctor();
    const customer = await makeUser(db);
    const pending = await makeUser(db, { type: "doctor", verificationStatus: "pending" });
    expect(await setFollow(dr, dr, true)).toEqual({ ok: false, error: "self" });
    expect(await setFollow(dr, customer, true)).toEqual({ ok: false, error: "notFound" });
    expect(await setFollow(dr, pending, true)).toEqual({ ok: false, error: "notFound" });
    expect(await setFollow(dr, "nobody", true)).toEqual({ ok: false, error: "notFound" });
    expect(await setFollow(dr, "x".repeat(65), true)).toEqual({ ok: false, error: "notFound" });
    expect(await setFollow("nobody", dr, true)).toEqual({ ok: false, error: "notFound" });
    expect(await db.userFollow.count()).toBe(0);
  });

  it("tells the doctor about a new follower, once", async () => {
    const member = await makeUser(db);
    const dr = await doctor();
    await setFollow(member, dr, true);
    await setFollow(member, dr, true);
    const items = await listNotifications(dr);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kind: "doctor_talk",
      title: `Name ${member} started following you`,
      href: `/doctor-talk/people/${dr}?tab=followers`,
    });
  });

  it("goes away with either account", async () => {
    const member = await makeUser(db);
    const dr = await doctor();
    await setFollow(member, dr, true);
    await db.user.delete({ where: { id: member } });
    expect(await db.userFollow.count()).toBe(0);
  });
});

describe("followers and following lists", () => {
  it("lists people newest first, with whether the viewer follows each", async () => {
    const dr = await doctor();
    const viewer = await makeUser(db);
    const customer = await makeUser(db);
    const colleague = await doctor();
    await setFollow(customer, dr, true);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await setFollow(colleague, dr, true);
    await setFollow(viewer, colleague, true);
    await setFollow(dr, colleague, true);

    const followers = await listPeople(viewer, dr, "followers");
    expect(followers.map((p) => p.id)).toEqual([colleague, customer]);
    expect(followers[0]).toMatchObject({ isDoctor: true, followedByMe: true });
    expect(followers[1]).toMatchObject({ isDoctor: false, followedByMe: false });

    expect((await listPeople(viewer, dr, "following")).map((p) => p.id)).toEqual([colleague]);
    expect(await listPeople(viewer, customer, "following")).toEqual([]);
    expect(await listPeople(viewer, "nobody", "followers")).toEqual([]);
  });
});

describe("updates from followed doctors", () => {
  it("notifies followers of a new thread and fills their Following feed", async () => {
    const dr = await doctor();
    const quiet = await doctor();
    const fan = await makeUser(db);
    const stranger = await makeUser(db);
    await setFollow(fan, dr, true);

    const created = await post(dr, "Managing kidney stones");
    if (!created.ok) throw new Error("setup failed");
    await post(quiet, "Not followed");

    const [note] = await listNotifications(fan);
    expect(note).toMatchObject({
      kind: "doctor_talk",
      title: `Name ${dr} posted in Dr. Talk`,
      body: "Managing kidney stones",
      href: `/doctor-talk/${created.id}`,
    });
    expect(await listNotifications(fan)).toHaveLength(1);
    expect(await listNotifications(stranger)).toHaveLength(0);

    expect((await listThreads(fan, { following: true })).map((t) => t.title)).toEqual([
      "Managing kidney stones",
    ]);
    expect(await listThreads(stranger, { following: true })).toEqual([]);
    expect((await listThreads(stranger)).length).toBe(2);
  });

  it("gives every thread author an id for the profile link", async () => {
    const dr = await doctor();
    await post(dr, "With author id");
    const [thread] = await listThreads(dr);
    expect(thread!.author).toMatchObject({ id: dr, name: `Name ${dr}`, isDoctor: true });
  });
});
