import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { homeInputSchemas } from "@/server/admin/home-content";
import { addCourseToCart, readCart, type CartOwner } from "@/server/cart/cart";
import { createAddress, parseAddress } from "@/server/checkout/addresses";
import { placeOrder } from "@/server/checkout/orders";
import { completePayment } from "@/server/checkout/payments";
import { db } from "@/server/db";
import type { PricingViewer } from "@/server/pricing/rules";
import { seedDatabase } from "@/server/seed";
import { clearAuthTables, clearContentTables } from "../../../tests/setup/content-db";
import { makeAdmin } from "../../../tests/setup/orders";
import { makeUser, validAddress } from "../../../tests/setup/shop";
import {
  listClassroom,
  listCourseFeedback,
  listFeedbackForStaff,
  listLearningResources,
  listPastBatches,
  saveCourseFeedback,
  setFeedbackHidden,
  showCreateCourse,
} from "./learning";

// The /courses tabs: My classroom, feedback, past batches and resources.

const shipping = { feePaise: 8_000, freeFromPaise: 99_900 };
const customer: PricingViewer = { kind: "customer", professional: false, bulk: false };

beforeAll(async () => {
  await clearContentTables(db);
  await seedDatabase(db);
});

beforeEach(async () => {
  await clearAuthTables(db);
  await db.courseTeaser.deleteMany({ where: { key: { startsWith: "t-" } } });
  await db.learningResource.deleteMany({ where: { key: { startsWith: "t-" } } });
});

afterAll(async () => {
  await db.$disconnect();
});

async function listedCourse(key: string, enrolledBase = 0) {
  return db.courseTeaser.create({
    data: {
      key,
      tag: "Panchakarma",
      title: `Course ${key}`,
      body: "Six sessions.",
      metaLabel: "Format",
      metaValue: "Online",
      linkLabel: "View course",
      pricePaise: 99_900,
      enrolledBase,
    },
  });
}

async function enrol(courseId: number, name: string, paidAt?: Date) {
  const userId = await makeUser(db, { type: "customer" });
  await db.user.update({ where: { id: userId }, data: { name } });
  const parsed = parseAddress(validAddress);
  if (!parsed.success) throw new Error("fixture should be valid");
  const address = await createAddress(userId, parsed.data);
  if (!address.ok) throw new Error("address not created");
  const owner: CartOwner = { kind: "user", userId };
  const added = await addCourseToCart(owner, courseId);
  if (!added.ok) throw new Error("not added");
  const cart = await readCart(owner, customer, shipping);
  const placed = await placeOrder({
    userId,
    viewer: customer,
    addressId: address.id,
    checkoutKey: randomUUID(),
    expectedTotalPaise: cart.totals.totalPaise,
    shipping,
  });
  if (!placed.ok) throw new Error("order refused");
  const payment = await db.payment.findFirstOrThrow({ where: { orderId: placed.orderId, status: "created" } });
  await completePayment({ reference: payment.reference, outcome: "succeeded" });
  if (paidAt) await db.order.update({ where: { id: placed.orderId }, data: { paidAt } });
  return userId;
}

describe("My classroom and feedback", () => {
  it("lists the learner's courses and takes feedback only from enrolled learners", async () => {
    const course = await listedCourse("t-classroom");
    const learner = await enrol(course.id, "Asha Rao");
    const stranger = await makeUser(db);

    expect(await listClassroom(stranger)).toEqual([]);
    expect(await listClassroom(learner)).toMatchObject([{ key: "t-classroom", id: course.id, feedback: null }]);

    const form = { courseId: String(course.id), rating: "4", comment: "Useful protocols for my clinic." };
    expect(await saveCourseFeedback(stranger, form)).toMatchObject({ ok: false });
    expect(await saveCourseFeedback(learner, { ...form, rating: "7" })).toMatchObject({
      ok: false,
      fieldErrors: { rating: expect.any(String) },
    });
    expect(await saveCourseFeedback(learner, { ...form, comment: "short" })).toMatchObject({
      ok: false,
      fieldErrors: { comment: expect.any(String) },
    });
    expect(await saveCourseFeedback(learner, form)).toEqual({ ok: true });
    // Saving again replaces it.
    expect(await saveCourseFeedback(learner, { ...form, rating: "5" })).toEqual({ ok: true });
    expect(await db.courseFeedback.count({ where: { courseId: course.id } })).toBe(1);
    expect(await listClassroom(learner)).toMatchObject([{ feedback: { rating: 5, hidden: false } }]);

    expect(await listCourseFeedback("t-classroom")).toMatchObject([
      { learner: "Asha R.", rating: 5, comment: form.comment, courseTitle: "Course t-classroom" },
    ]);
  });

  it("staff can hide feedback, which is logged and leaves the public list", async () => {
    const course = await listedCourse("t-hide");
    const learner = await enrol(course.id, "Ravi Kumar");
    await saveCourseFeedback(learner, { courseId: course.id, rating: 2, comment: "Not what I expected." });
    const [row] = await listFeedbackForStaff();
    const admin = await makeAdmin(db);

    expect(await setFeedbackHidden(admin, row.id, true)).toBe(true);
    expect(await listCourseFeedback("t-hide")).toEqual([]);
    expect(await db.adminLog.count({ where: { action: "course.feedback", resourceId: String(row.id) } })).toBe(1);
    // A learner editing it doesn't unhide it.
    await saveCourseFeedback(learner, { courseId: course.id, rating: 3, comment: "Edited after the batch." });
    expect(await listCourseFeedback("t-hide")).toEqual([]);
    expect(await setFeedbackHidden(admin, row.id, false)).toBe(true);
    expect(await listCourseFeedback("t-hide")).toHaveLength(1);
    expect(await setFeedbackHidden(admin, 999_999, true)).toBe(false);
  });
});

describe("past batches", () => {
  it("groups paid learners by India-time month, newest first, by short name", async () => {
    const course = await listedCourse("t-batches", 40);
    await enrol(course.id, "Asha Rao", new Date("2026-03-05T06:00:00Z"));
    await enrol(course.id, "Dr Meena Iyer", new Date("2026-03-20T06:00:00Z"));
    await enrol(course.id, "Kiran Shah", new Date("2026-06-01T06:00:00Z"));
    const empty = await listedCourse("t-no-learners");

    const archives = await listPastBatches();
    expect(archives.find((a) => a.key === empty.key)).toBeUndefined();
    const archive = archives.find((a) => a.key === "t-batches");
    expect(archive).toMatchObject({
      earlierLearners: 40,
      href: "/courses/t-batches",
      batches: [
        { key: "2026-06", label: "June 2026", learners: ["Kiran S."] },
        { key: "2026-03", label: "March 2026", learners: expect.arrayContaining(["Asha R.", "Dr Meena I."]) },
      ],
    });
    expect(await listPastBatches("t-batches")).toHaveLength(1);
  });
});

describe("Ebooks & resources", () => {
  it("lists active links and ebooks, and skips bad rows", async () => {
    await db.learningResource.createMany({
      data: [
        { key: "t-guide", sortOrder: 1, title: "T Guide", url: "/media/guide.pdf", resourceType: "pdf", topic: "Diet" },
        { key: "t-hidden", title: "T Hidden", url: "https://example.test", resourceType: "link", topic: "X", active: false },
        { key: "t-bad", title: "T Bad", url: "javascript:alert(1)", resourceType: "link", topic: "X" },
      ],
    });
    await db.ebook.create({ data: { slug: "t-book", title: "T Book", author: "Dr Rao", description: "A book." } });

    const items = await listLearningResources(null);
    expect(items[0]).toMatchObject({ key: "link-t-guide", type: "pdf", external: false, href: "/media/guide.pdf" });
    expect(items.map((i) => i.title)).not.toContain("T Hidden");
    expect(items.map((i) => i.title)).not.toContain("T Bad");
    expect(items).toContainEqual(
      expect.objectContaining({ title: "T Book", type: "ebook", href: "/ebooks/t-book", description: "By Dr Rao" }),
    );
    // The seeded sample links are there too.
    expect(items.some((i) => i.key === "link-ministry-of-ayush" && i.external)).toBe(true);
    await db.ebook.deleteMany({ where: { slug: "t-book" } });
  });

  it("the admin form accepts only http(s) links or site paths", () => {
    const row = { title: "Guide", description: "", url: "https://example.test/a.pdf", resourceType: "pdf", topic: "Diet", sortOrder: "10" };
    expect(homeInputSchemas.resource.safeParse(row).success).toBe(true);
    expect(homeInputSchemas.resource.safeParse({ ...row, url: "javascript:alert(1)" }).success).toBe(false);
    expect(homeInputSchemas.resource.safeParse({ ...row, resourceType: "ebook" }).success).toBe(false);
  });
});

describe("Create a course button", () => {
  it("shows for visitors, doctors and admins, not for buyers", async () => {
    expect(await showCreateCourse(null)).toBe(true);
    expect(await showCreateCourse({ id: await makeUser(db, { type: "doctor" }), role: "user" })).toBe(true);
    expect(await showCreateCourse({ id: await makeUser(db, { type: "customer" }), role: "user" })).toBe(false);
    expect(await showCreateCourse({ id: await makeAdmin(db), role: "admin" })).toBe(true);
  });
});
