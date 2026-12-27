import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { seedDatabase } from "@/server/seed";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeUser } from "../../../tests/setup/shop";
import { getPostPreview } from "./preview";
import { generateMetadata } from "@/app/(site)/doctor-talk/[id]/page";

// C5: only a public, published, unrestricted post gets a preview of its own.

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

async function post(extra: Record<string, unknown> = {}) {
  const authorId = await makeUser(db, { type: "doctor", verificationStatus: "approved" });
  return db.thread.create({
    data: {
      authorId,
      title: "Triphala for constipation",
      body: "<p>Patient name: Ramesh. Call 9876543210 or mail a@b.com. Fee ₹500. Works well.</p>",
      ...extra,
    },
  });
}

const metaOf = (id: number) => generateMetadata({ params: Promise.resolve({ id: String(id) }) });

describe("post previews", () => {
  it("gives a public post its cleaned title and snippet", async () => {
    const thread = await post();
    const preview = await getPostPreview(thread.id);
    expect(preview).toMatchObject({ kind: "post", title: "Triphala for constipation" });
    if (preview.kind !== "post") throw new Error("expected a post preview");
    for (const leak of ["Ramesh", "9876543210", "a@b.com", "500", "<p>"]) expect(preview.description).not.toContain(leak);
    expect(preview.description).toContain("Works well");

    const meta = await metaOf(thread.id);
    expect(meta.openGraph).toMatchObject({ title: expect.stringContaining("Triphala for constipation") });
    expect(JSON.stringify(meta.openGraph?.images)).toContain("share");
    expect(meta.twitter).toMatchObject({ card: "summary_large_image" });
    expect(meta.robots).toBeUndefined();
  });

  it("gives restricted, held, hidden, withdrawn and missing posts the same generic card", async () => {
    const cases = [
      await post({ visibility: "restricted", title: "Secret case", body: "Secret details" }),
      await post({ status: "under_review", title: "Secret held", body: "Secret details" }),
      await post({ hidden: true, title: "Secret hidden", body: "Secret details" }),
      await post({ status: "withdrawn", title: "Secret withdrawn", body: "Secret details" }),
    ];
    const generic = await metaOf(999_999_999);
    for (const thread of cases) {
      expect(await getPostPreview(thread.id)).toEqual({ kind: "generic" });
      const meta = await metaOf(thread.id);
      expect(JSON.stringify(meta)).not.toContain("Secret");
      expect(meta).toEqual(generic);
      expect(meta.robots).toMatchObject({ index: false });
    }
    expect(await getPostPreview(Number.NaN)).toEqual({ kind: "generic" });
  });
});
