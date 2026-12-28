import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeUser } from "../../../tests/setup/shop";
import {
  searchBuildYourBrand,
  searchCourses,
  searchLive,
  searchPeople,
  searchThreads,
  searchVideos,
} from "./search";

// Universal search (C2): ranking, spelling variants, and what is left out
// before anything is counted or shown.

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

const course = (title: string, extra: { videoUrl?: string; active?: boolean } = {}) =>
  db.courseTeaser.create({
    data: {
      key: `usearch-${randomUUID().slice(0, 8)}`,
      tag: "Beginner",
      title,
      body: "A course made by the search test.",
      metaLabel: "Duration",
      metaValue: "3 days",
      linkLabel: "Details",
      videoUrl: extra.videoUrl,
      active: extra.active ?? true,
      status: "published",
    },
  });

describe("ranking", () => {
  it("puts an exact title first, then one that starts with the words, then one that contains them", async () => {
    const w = word();
    await course(`Guide to ${w}`);
    await course(`${w} for beginners`);
    await course(w);
    const found = await searchCourses(w);
    expect(found.items.map((item) => item.title)).toEqual([w, `${w} for beginners`, `Guide to ${w}`]);
  });
});

describe("spelling variants", () => {
  it("finds a Sanskrit title by its Hinglish spelling, and keeps other concepts apart", async () => {
    const w = word();
    await db.searchAlias.createMany({
      data: [
        { variant: `bukhar${w}`, canonical: `jwara${w}` },
        { variant: `fever${w}`, canonical: `jwara${w}` },
      ],
    });
    await course(`Jwara${w} care`);
    await course(`Amavata${w} care`);
    const found = await searchCourses(`bukhar${w}`);
    expect(found.items.map((item) => item.title)).toEqual([`Jwara${w} care`]);
    expect((await searchCourses(`fever${w}`)).total).toBe(1);
    // Related, but not an alias: never merged.
    expect((await searchCourses(`amavata${w}`)).items.map((item) => item.title)).toEqual([`Amavata${w} care`]);
  });
});

describe("what never shows", () => {
  it("leaves out unlisted courses and Live sessions, and hands out no video address", async () => {
    const w = word();
    await course(`Listed ${w}`, { videoUrl: "https://video.example/secret-overview" });
    await course(`Hidden ${w}`, { active: false });
    await db.liveSession.create({
      data: { key: `usearch-${w}`, tag: "Live", title: `Hidden live ${w}`, body: "x", metaLabel: "When", metaValue: "Monday", linkLabel: "Join", active: false },
    });
    expect((await searchCourses(w)).total).toBe(1);
    expect((await searchLive(w)).total).toBe(0);
    const videos = await searchVideos(null, w);
    expect(videos.total).toBe(1);
    expect(Object.keys(videos.items[0]!).sort()).toEqual(["href", "key", "kind", "snippet", "title"]);
    expect(JSON.stringify(videos)).not.toContain("secret-overview");
  });

  it("counts and lists only posts the member may open, with a cleaned snippet", async () => {
    const w = word();
    const author = await makeUser(db, { type: "doctor", verificationStatus: "approved" });
    const customer = await makeUser(db);
    const verified = await makeUser(db, { type: "doctor", verificationStatus: "approved" });
    const make = (title: string, extra: Record<string, unknown> = {}) =>
      db.thread.create({ data: { authorId: author, title, body: "Plain text", ...extra } });
    await make(`Public ${w}`, {
      body: "Patient name: Ramesh Kumar, call 9876543210, mail a@b.com, fee ₹500 https://x.example Good outcome.",
    });
    await make(`Restricted ${w}`, { visibility: "restricted", body: "private case details" });
    await make(`Held ${w}`, { status: "under_review" });
    await make(`Withdrawn ${w}`, { status: "withdrawn" });
    await make(`Hidden ${w}`, { hidden: true });

    const seen = await searchThreads(customer, w);
    expect(seen.total).toBe(1);
    expect(seen.items.map((item) => item.title)).toEqual([`Public ${w}`]);
    const snippet = seen.items[0]!.snippet;
    expect(snippet).toContain("Good outcome");
    for (const leak of ["Ramesh", "9876543210", "a@b.com", "500", "https"]) expect(snippet).not.toContain(leak);

    // A verified professional, who may open restricted cases, also counts that one.
    const professional = await searchThreads(verified, w);
    expect(professional.total).toBe(2);
    expect(professional.items.map((item) => item.title).sort()).toEqual([`Public ${w}`, `Restricted ${w}`]);
    // Held and hidden posts never show, for anyone; restricted text never reaches the others.
    expect(JSON.stringify(seen)).not.toContain("private case details");
    expect(JSON.stringify(professional)).not.toContain("Held");
    expect(JSON.stringify(professional)).not.toContain("Hidden");

    // Videos use the same access.
    expect((await searchVideos(customer, w)).total).toBe(0);
  });

  it("shows no price for Build Your Brand products and no contact details for people", async () => {
    const w = word();
    const person = await makeUser(db, { type: "doctor", verificationStatus: "approved", email: `p-${w}@example.test` });
    await db.user.update({ where: { id: person }, data: { name: `Dr. ${w}` } });
    const people = await searchPeople(w);
    expect(JSON.stringify(people)).not.toContain("example.test");
    const brand = await searchBuildYourBrand(w);
    expect(JSON.stringify(brand)).not.toMatch(/price|Paise/i);
  });

  it("finds the official account by name", async () => {
    const found = await searchPeople("saatvik vaidya official");
    expect(found.items[0]).toMatchObject({ official: true, href: "/doctor-talk?by=official" });
  });
});
