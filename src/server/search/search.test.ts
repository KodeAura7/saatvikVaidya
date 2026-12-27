import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeUser } from "../../../tests/setup/shop";
import {
  searchCourses,
  searchEbooks,
  searchInfluencers,
  searchThreads,
  searchTypeSchema,
  searchWords,
} from "./search";

// Site search by category: courses, eBooks and Dr. Talk threads (products
// are the catalogue's own search). Only listed items are found, every word
// must match, and Dr. Talk is for signed-in members only.

const word = () => `zq${randomUUID().slice(0, 8)}`;

beforeAll(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
});

beforeEach(async () => {
  await clearAuthTables(db);
});

afterAll(async () => {
  await clearAuthTables(db);
  await db.$disconnect();
});

async function makeCourse(title: string, extra: { instructor?: string; active?: boolean; status?: "pending" | "published"; pricePaise?: number } = {}) {
  return db.courseTeaser.create({
    data: {
      key: `search-${randomUUID().slice(0, 8)}`,
      tag: "Beginner",
      title,
      body: "A course made by the search test.",
      metaLabel: "Duration",
      metaValue: "3 days",
      linkLabel: "Details",
      instructor: extra.instructor ?? null,
      active: extra.active ?? true,
      status: extra.status ?? "published",
      pricePaise: extra.pricePaise ?? null,
    },
  });
}

describe("the tab in the URL", () => {
  it("accepts known tabs and falls back to all", () => {
    expect(searchTypeSchema.parse("courses")).toBe("courses");
    expect(searchTypeSchema.parse("people")).toBe("people");
    expect(searchTypeSchema.parse("videos")).toBe("videos");
    // Addresses from before the tabs were renamed still open the right tab.
    expect(searchTypeSchema.parse(["threads", "x"])).toBe("posts");
    expect(searchTypeSchema.parse("influencers")).toBe("people");
    expect(searchTypeSchema.parse("ebooks")).toBe("books");
    expect(searchTypeSchema.parse("nonsense")).toBe("all");
    expect(searchTypeSchema.parse(undefined)).toBe("all");
  });

  it("splits up to five words", () => {
    expect(searchWords("  a b  c d e f ")).toEqual(["a", "b", "c", "d", "e"]);
    expect(searchWords(undefined)).toEqual([]);
  });
});

describe("courses", () => {
  it("finds listed courses by title or instructor, every word matching", async () => {
    const w = word();
    await makeCourse(`Pulse reading ${w}`, { instructor: "Dr. Abhishek Rao", pricePaise: 99_900 });
    await makeCourse(`Hidden ${w}`, { active: false });
    await makeCourse(`Waiting ${w}`, { status: "pending" });

    const byTitle = await searchCourses(w);
    expect(byTitle.total).toBe(1);
    expect(byTitle.items[0]).toMatchObject({ title: `Pulse reading ${w}`, pricePaise: 99_900 });
    expect(byTitle.items[0]?.href).toMatch(/^\/courses\/search-/);

    expect((await searchCourses(`abhishek ${w}`)).total).toBe(1);
    expect((await searchCourses(`abhishek ${w} nothingelse`)).total).toBe(0);
  });

  it("counts without listing when asked for none, and finds nothing for no words", async () => {
    const w = word();
    await makeCourse(`Course ${w}`);
    expect(await searchCourses(w, 0)).toEqual({ total: 1, items: [] });
    expect(await searchCourses("   ")).toEqual({ total: 0, items: [] });
  });

  it("sends a course that isn't sold online to the courses list", async () => {
    const w = word();
    await makeCourse(`Call to enrol ${w}`);
    expect((await searchCourses(w)).items[0]).toMatchObject({ pricePaise: null, href: "/courses" });
  });
});

describe("eBooks", () => {
  it("finds active books by title or author", async () => {
    const w = word();
    const make = (title: string, active = true) =>
      db.ebook.create({
        data: {
          slug: `search-${randomUUID().slice(0, 8)}`,
          title,
          author: "Vaidya Abhishek",
          description: "A book made by the search test.",
          isFree: true,
          active,
        },
      });
    await make(`Herbs ${w}`);
    await make(`Hidden ${w}`, false);
    const found = await searchEbooks(w);
    expect(found.total).toBe(1);
    expect(found.items[0]).toMatchObject({ title: `Herbs ${w}`, isFree: true });
    expect((await searchEbooks(`abhishek ${w}`)).total).toBe(1);
  });
});

describe("Dr. Talk threads", () => {
  it("finds visible threads by words or author name, for signed-in members only", async () => {
    const w = word();
    const author = await makeUser(db, { type: "doctor", verificationStatus: "approved" });
    await db.user.update({ where: { id: author }, data: { name: `Dr. Abhishek ${w}` } });
    const reader = await makeUser(db);
    await db.thread.create({ data: { authorId: author, title: "Kidney stones", body: "x".repeat(400) } });
    await db.thread.create({ data: { authorId: author, title: "Hidden one", body: "Gone", hidden: true } });

    const found = await searchThreads(reader, w);
    expect(found.total).toBe(1);
    expect(found.items[0]).toMatchObject({ title: "Kidney stones", authorName: `Dr. Abhishek ${w}`, replyCount: 0 });
    // The body is cut on the server.
    expect(found.items[0]?.snippet.length).toBeLessThanOrEqual(161);

    expect((await searchThreads(reader, `kidney ${w}`)).total).toBe(1);
    expect(await searchThreads(null, w)).toEqual({ total: 0, items: [] });
  });
});

describe("influencers", () => {
  it("finds verified users by name, most followed first, with a profile only for doctors", async () => {
    const w = word();
    const name = async (id: string, value: string) => {
      await db.user.update({ where: { id }, data: { name: value } });
      return id;
    };
    const doctor = await name(await makeUser(db, { type: "doctor", verificationStatus: "approved" }), `Dr. Abhishek ${w}`);
    const clinic = await name(await makeUser(db, { type: "clinic", verificationStatus: "approved" }), `Abhishek Clinic ${w}`);
    await name(await makeUser(db, { type: "doctor", verificationStatus: "pending" }), `Pending ${w}`);
    await name(await makeUser(db), `Customer ${w}`);
    const fan = await makeUser(db);
    await db.userFollow.create({ data: { followerId: fan, followingId: clinic } });

    const found = await searchInfluencers(w);
    expect(found.total).toBe(2);
    expect(found.items.map((item) => item.id)).toEqual([clinic, doctor]);
    expect(found.items[0]).toMatchObject({ followerCount: 1, href: null });
    expect(found.items[1]?.href).toBe(`/doctor-talk/people/${doctor}`);
    expect(found.items[1]?.typeLabel).toBe("Ayurveda Doctor");
    // Nothing private is returned.
    expect(Object.keys(found.items[0]!).sort()).toEqual(
      ["followerCount", "href", "id", "name", "postCount", "typeLabel"],
    );

    expect((await searchInfluencers(`clinic ${w}`)).total).toBe(1);
    expect(await searchInfluencers(w, 0)).toEqual({ total: 2, items: [] });
  });
});
