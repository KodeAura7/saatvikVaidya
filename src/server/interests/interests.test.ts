import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeUser } from "../../../tests/setup/shop";
import { listInterests, saveInterests } from "./interests";

// Step 3 interests: optional, editable, the reward paid once.

beforeAll(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
});

beforeEach(async () => {
  await clearAuthTables(db);
});

afterAll(async () => {
  await db.$disconnect();
});

const balance = async (userId: string) =>
  (await db.coinLedger.aggregate({ where: { userId }, _sum: { amount: true } }))._sum.amount ?? 0;

describe("saveInterests", () => {
  it("starts empty, saves a choice and lists it in the site's order", async () => {
    const userId = await makeUser(db);
    expect(await listInterests(userId)).toEqual([]);
    await saveInterests(userId, ["books", "courses"]);
    expect(await listInterests(userId)).toEqual(["courses", "books"]);
  });

  it("replaces the choice when edited, and can clear it", async () => {
    const userId = await makeUser(db);
    await saveInterests(userId, ["courses", "books", "distribution"]);
    await saveInterests(userId, ["books", "personal_wellness"]);
    expect(await listInterests(userId)).toEqual(["books", "personal_wellness"]);
    await saveInterests(userId, []);
    expect(await listInterests(userId)).toEqual([]);
  });

  it("ignores unknown and repeated values", async () => {
    const userId = await makeUser(db);
    await saveInterests(userId, ["courses", "courses", "nonsense", 7, null]);
    expect(await listInterests(userId)).toEqual(["courses"]);
    expect(await db.userInterest.count({ where: { userId } })).toBe(1);
  });

  it("keeps each member's interests apart", async () => {
    const a = await makeUser(db);
    const b = await makeUser(db);
    await saveInterests(a, ["courses"]);
    await saveInterests(b, ["books"]);
    expect(await listInterests(a)).toEqual(["courses"]);
    expect(await listInterests(b)).toEqual(["books"]);
  });

  it("pays the interests reward once, only for a real choice", async () => {
    const userId = await makeUser(db);
    expect(await saveInterests(userId, [])).toBe(0);
    expect(await balance(userId)).toBe(0);
    expect(await saveInterests(userId, ["courses"])).toBe(250);
    expect(await saveInterests(userId, ["courses", "books"])).toBe(0);
    await saveInterests(userId, []);
    expect(await saveInterests(userId, ["books"])).toBe(0);
    expect(await balance(userId)).toBe(250);
  });
});
