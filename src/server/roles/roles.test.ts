import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canOpenRestrictedWithRoles, pricingFromRoles } from "@/lib/roles";
import { messageListCsv } from "@/server/admin/export";
import {
  approvalFiltersSchema,
  decideRole,
  listApprovals,
  readRoleReview,
  requestRoleCorrections,
} from "@/server/admin/approvals";
import { decideVerification, listUsers, userFiltersSchema } from "@/server/admin/users";
import { db } from "@/server/db";
import { pricingViewerForUserId } from "@/server/pricing";
import { canOpenRestricted } from "@/server/threads/access";
import { getCapabilitiesFor, toAuthor } from "@/server/threads/threads";
import { uploadDocument } from "@/server/verification/documents";
import { fillProfile, requiredProfileValues } from "../../../tests/setup/profile";
import { captureMessages, resetAuthData, userTypeIds } from "../../../tests/setup/auth";
import { requiredDocumentsFor } from "@/lib/verification";
import { submitProfile } from "@/server/verification/profile";
import { addRole, readRoleProfile, readRoles, saveRoleDraft, setActiveRole, submitRole, syncPrimaryRole } from "./roles";

// A9: several roles on one account, reviewed separately. A10: the per-role
// approvals list and the member filters.

let types: Record<string, number>;
const pdf = new TextEncoder().encode("%PDF-1.7\n%âãÏÓ\n1 0 obj\n<<>>\nendobj\n%%EOF\n");

async function makeMember(
  id: string,
  type: string,
  status: "none" | "incomplete" | "pending" | "approved" | "rejected" = "approved",
  extra: { marketingOptIn?: boolean; name?: string } = {},
) {
  await db.user.create({
    data: {
      id,
      name: extra.name ?? `Name ${id}`,
      email: `${id}@example.test`,
      contactPhone: "+919812345678",
      userTypeId: types[type],
      verificationStatus: status,
      marketingOptIn: extra.marketingOptIn ?? false,
      termsAcceptedAt: new Date(),
    },
  });
  await syncPrimaryRole(id);
}

/** Adds a role and fills its form; `status` is set directly for the rules tests. */
async function giveRole(userId: string, type: string, status: "pending" | "approved" | "rejected" | "incomplete") {
  const added = await addRole(userId, type);
  if (!added.ok) throw new Error(`role not added: ${added.error}`);
  await db.accountRole.update({ where: { id: added.roleId }, data: { status } });
  return added.roleId;
}

const coins = async (userId: string) =>
  (await db.coinLedger.aggregate({ where: { userId }, _sum: { amount: true } }))._sum.amount ?? 0;

beforeEach(async () => {
  await resetAuthData(db);
  types = await userTypeIds(db);
  captureMessages();
  await makeMember("admin-1", "customer", "none");
  await db.user.update({ where: { id: "admin-1" }, data: { role: "admin" } });
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await db.$disconnect();
});

describe("the pure rules", () => {
  it("restricted cases need an approved professional role, whichever is active", () => {
    expect(canOpenRestrictedWithRoles([{ userTypeKey: "doctor", status: "approved" }])).toBe(true);
    expect(canOpenRestrictedWithRoles([{ userTypeKey: "doctor", status: "pending" }])).toBe(false);
    expect(canOpenRestrictedWithRoles([{ userTypeKey: "stockist", status: "approved" }])).toBe(false);
    expect(
      canOpenRestrictedWithRoles([
        { userTypeKey: "stockist", status: "approved" },
        { userTypeKey: "doctor", status: "approved" },
      ]),
    ).toBe(true);
    expect(canOpenRestrictedWithRoles([], true)).toBe(true);
  });

  it("professional prices come only from approved trade, professional or institutional roles", () => {
    expect(pricingFromRoles([{ userTypeKey: "stockist", status: "approved" }])).toEqual({ professional: true, bulk: true });
    expect(pricingFromRoles([{ userTypeKey: "doctor", status: "approved" }])).toEqual({ professional: true, bulk: false });
    expect(pricingFromRoles([{ userTypeKey: "doctor", status: "pending" }])).toEqual({ professional: false, bulk: false });
    expect(pricingFromRoles([{ userTypeKey: "customer", status: "approved" }])).toEqual({ professional: false, bulk: false });
    expect(pricingFromRoles([{ userTypeKey: "other", status: "approved" }])).toEqual({ professional: false, bulk: false });
  });
});

describe("the migration backfill", () => {
  it("writes one primary row per existing account from its category, status and last decision", async () => {
    await makeMember("m-doc", "doctor", "approved");
    await makeMember("m-pharm", "pharmacy", "pending");
    await db.verificationComment.create({
      data: { userId: "m-doc", authorId: "admin-1", decision: "approved", comment: "ok" },
    });
    await db.accountRole.deleteMany({});
    const sql = readFileSync(
      "prisma/migrations/20261227232434_account_roles/migration.sql",
      "utf8",
    ).split("-- A9 backfill")[1];
    await db.$executeRawUnsafe(sql.slice(sql.indexOf("INSERT INTO")));
    const rows = await db.accountRole.findMany({ orderBy: { userId: "asc" } });
    const doc = rows.find((row) => row.userId === "m-doc");
    expect(rows.filter((row) => row.isPrimary)).toHaveLength(rows.length);
    expect(rows).toHaveLength(3); // admin-1, m-doc, m-pharm: one each
    expect(doc).toMatchObject({ userTypeId: types.doctor, status: "approved", reviewedById: "admin-1" });
    expect(doc?.reviewedAt).not.toBeNull();
    expect(rows.find((row) => row.userId === "m-pharm")).toMatchObject({ status: "pending", reviewedById: null });
  });
});

describe("adding a role", () => {
  it("adds an incomplete role, once per category, never the main one, only categories with a review", async () => {
    await makeMember("m1", "stockist", "approved");
    const added = await addRole("m1", "doctor");
    expect(added.ok).toBe(true);
    expect(await addRole("m1", "doctor")).toEqual({ ok: false, error: "alreadyHeld" });
    expect(await addRole("m1", "stockist")).toEqual({ ok: false, error: "alreadyHeld" });
    expect(await addRole("m1", "customer")).toEqual({ ok: false, error: "notAllowed" });
    expect(await addRole("m1", "nonsense")).toEqual({ ok: false, error: "unknownCategory" });
    const set = await readRoles("m1");
    expect(set?.roles.map((role) => [role.userTypeKey, role.status])).toEqual([
      ["stockist", "approved"],
      ["doctor", "incomplete"],
    ]);
    // The main category and status are untouched.
    const user = await db.user.findUniqueOrThrow({ where: { id: "m1" } });
    expect(user).toMatchObject({ userTypeId: types.stockist, verificationStatus: "approved" });
  });

  it("keeps the account, coins, and creates no second coin reward", async () => {
    await makeMember("m2", "student", "incomplete");
    await fillProfile(db, "m2");
    for (const documentType of requiredDocumentsFor("student")) {
      await uploadDocument({ userId: "m2", documentType, fileName: "d.pdf", bytes: pdf });
    }
    const first = await submitProfile("m2");
    expect(first.ok && first.coins).toBeGreaterThan(0);
    const before = await coins("m2");
    expect(before).toBeGreaterThan(0);

    const added = await addRole("m2", "doctor");
    if (!added.ok) throw new Error("not added");
    expect((await saveRoleDraft("m2", added.roleId, requiredProfileValues("doctor"))).ok).toBe(true);
    const submitted = await submitRole("m2", added.roleId);
    expect(submitted).toEqual({ ok: true, resubmitted: false });
    expect(await decideRole(added.roleId, "approved", null, "admin-1")).toEqual({ ok: true });
    expect(await coins("m2")).toBe(before);
    expect(await db.coinLedger.count({ where: { userId: "m2", reason: "earn_profile" } })).toBe(1);
    expect(await db.user.findUnique({ where: { id: "m2" } })).not.toBeNull();
  });

  it("cannot read, edit or submit someone else's role", async () => {
    await makeMember("m3", "stockist", "approved");
    await makeMember("m4", "stockist", "approved");
    const added = await addRole("m3", "doctor");
    if (!added.ok) throw new Error("not added");
    expect(await readRoleProfile("m4", added.roleId)).toBeNull();
    expect(await saveRoleDraft("m4", added.roleId, {})).toEqual({ ok: false, error: "notFound" });
    expect(await submitRole("m4", added.roleId)).toEqual({ ok: false, error: "notFound" });
    expect(await setActiveRole("m4", added.roleId)).toEqual({ ok: false });
  });

  it("needs the required fields to submit, and a submitted role waits for review", async () => {
    await makeMember("m5", "stockist", "approved");
    const added = await addRole("m5", "doctor");
    if (!added.ok) throw new Error("not added");
    const incomplete = await submitRole("m5", added.roleId);
    expect(incomplete.ok).toBe(false);
    await saveRoleDraft("m5", added.roleId, requiredProfileValues("doctor"));
    expect(await submitRole("m5", added.roleId)).toEqual({ ok: true, resubmitted: false });
    expect(await submitRole("m5", added.roleId)).toEqual({ ok: false, error: "alreadySubmitted" });
    expect((await readRoles("m5"))?.roles[1].status).toBe("pending");
  });
});

describe("publishing follows the active role", () => {
  it("a distributor with a pending doctor role cannot publish; approval enables the composer under the doctor role only", async () => {
    await makeMember("d1", "stockist", "approved");
    const roleId = await giveRole("d1", "doctor", "pending");
    // Main role active: a stockist comments only.
    expect(await getCapabilitiesFor("d1")).toEqual({ comment: true, text: false, media: false, poll: false });
    // The doctor role is active but pending: still comment only.
    await setActiveRole("d1", roleId);
    expect(await getCapabilitiesFor("d1")).toEqual({ comment: true, text: false, media: false, poll: false });
    // Approved and active: the composer opens.
    await db.accountRole.update({ where: { id: roleId }, data: { status: "approved" } });
    expect(await getCapabilitiesFor("d1")).toEqual({ comment: true, text: true, media: true, poll: true });
    // Back on the main role: nothing to publish under the stockist identity.
    await setActiveRole("d1", null);
    expect(await getCapabilitiesFor("d1")).toEqual({ comment: true, text: false, media: false, poll: false });
  });

  it("a declined role publishes nothing and the main role keeps its own rights", async () => {
    await makeMember("d2", "doctor", "approved");
    const roleId = await giveRole("d2", "student", "rejected");
    await setActiveRole("d2", roleId);
    expect((await getCapabilitiesFor("d2")).text).toBe(false);
    await setActiveRole("d2", null);
    expect((await getCapabilitiesFor("d2")).text).toBe(true);
  });

  it("identity on posts shows the active role", async () => {
    await makeMember("d3", "stockist", "approved");
    const roleId = await giveRole("d3", "doctor", "approved");
    await setActiveRole("d3", roleId);
    const row = await db.user.findUniqueOrThrow({
      where: { id: "d3" },
      select: {
        id: true,
        name: true,
        verificationStatus: true,
        role: true,
        userType: { select: { key: true } },
        professionalProfile: { select: { designation: true, draft: true } },
        activeRole: { select: { status: true, designation: true, draft: true, userType: { select: { key: true } } } },
      },
    });
    const author = toAuthor(row);
    expect(author.categoryLabel).toBe("Ayurveda Doctor");
    expect(author.verified).toBe(true);
    await setActiveRole("d3", null);
    const main = toAuthor({ ...row, activeRole: null });
    expect(main.categoryLabel).toBe("Stockist / Distributor");
  });
});

describe("prices and restricted cases per role", () => {
  it("professional prices only from an approved role", async () => {
    await makeMember("p1", "customer", "none");
    expect(await pricingViewerForUserId("p1")).toMatchObject({ professional: false });
    const roleId = await giveRole("p1", "pharmacy", "pending");
    expect(await pricingViewerForUserId("p1")).toMatchObject({ professional: false, bulk: false });
    await db.accountRole.update({ where: { id: roleId }, data: { status: "approved" } });
    expect(await pricingViewerForUserId("p1")).toMatchObject({ kind: "professional", professional: true, bulk: true });
    await db.accountRole.update({ where: { id: roleId }, data: { status: "rejected" } });
    expect(await pricingViewerForUserId("p1")).toMatchObject({ professional: false });
  });

  it("restricted clinical cases only from an approved professional role", async () => {
    await makeMember("r1", "stockist", "approved");
    expect(await canOpenRestricted("r1")).toBe(false);
    const roleId = await giveRole("r1", "doctor", "pending");
    expect(await canOpenRestricted("r1")).toBe(false);
    await db.accountRole.update({ where: { id: roleId }, data: { status: "approved" } });
    // Not only the active role: the main (trade) role is active here.
    expect(await canOpenRestricted("r1")).toBe(true);
    const trade = await giveRole("r1", "manufacturer", "approved");
    await db.accountRole.update({ where: { id: roleId }, data: { status: "rejected" } });
    expect(trade).toBeGreaterThan(0);
    expect(await canOpenRestricted("r1")).toBe(false);
  });
});

describe("admin review per role (A10)", () => {
  it("approves, declines with a reason and asks for corrections, recording reviewer and time", async () => {
    await makeMember("a1", "stockist", "approved", { name: "Anita" });
    const roleId = await giveRole("a1", "doctor", "pending");

    const asked = await requestRoleCorrections(roleId, "Add your council", ["registrationNumber", "bogus"], "admin-1");
    expect(asked).toEqual({ ok: true });
    let view = await readRoleProfile("a1", roleId);
    expect(view).toMatchObject({ status: "info_required" });
    expect(view?.correction).toEqual({ comment: "Add your council", fields: ["registrationNumber"] });
    // The main category was not touched by the review of the role.
    expect((await db.user.findUniqueOrThrow({ where: { id: "a1" } })).verificationStatus).toBe("approved");

    await db.accountRole.update({ where: { id: roleId }, data: { status: "pending" } });
    expect(await decideRole(roleId, "rejected", "Not clear", "admin-1")).toEqual({ ok: true });
    view = await readRoleProfile("a1", roleId);
    expect(view?.rejection).toEqual({ comment: "Not clear" });
    // Declined is not final: a resubmission can be approved.
    await db.accountRole.update({ where: { id: roleId }, data: { status: "pending" } });
    expect(await decideRole(roleId, "approved", null, "admin-1")).toEqual({ ok: true });

    const review = await readRoleReview(roleId);
    expect(review).toMatchObject({ status: "approved", reviewedByName: "Name admin-1", primaryLabel: "Stockist / Distributor" });
    expect(review?.reviewedAt).not.toBeNull();
    expect(review?.history.map((item) => item.decision)).toEqual(["approved", "rejected", "info_required"]);
    // Approved is final; an incomplete role cannot be decided.
    expect(await decideRole(roleId, "rejected", null, "admin-1")).toEqual({ ok: false, error: "notWithTeam" });
    const other = await giveRole("a1", "student", "incomplete");
    expect(await decideRole(other, "approved", null, "admin-1")).toEqual({ ok: false, error: "notWithTeam" });
    expect(await decideRole(99999, "approved", null, "admin-1")).toEqual({ ok: false, error: "notFound" });
    expect(await db.adminLog.count({ where: { action: { in: ["role.approve", "role.reject", "role.request_corrections"] } } })).toBe(3);
  });

  it("lists main categories and additional roles by group, status and scope", async () => {
    await makeMember("l1", "stockist", "pending");
    await makeMember("l2", "doctor", "approved");
    await makeMember("l3", "unani_doctor", "rejected");
    const r1 = await giveRole("l2", "pharmacy", "pending");
    await giveRole("l1", "homoeopathy_doctor", "approved");

    const parse = (query: Record<string, string>) => approvalFiltersSchema.parse(query);
    const pending = await listApprovals(parse({}));
    expect(pending.map((item) => item.key).sort()).toEqual([`r:${r1}`, "u:l1"].sort());
    expect(pending.find((item) => item.roleId === r1)).toMatchObject({ name: "Name l2", groupKey: "trade" });

    const all = await listApprovals(parse({ status: "all" }));
    expect(all).toHaveLength(5);
    expect((await listApprovals(parse({ status: "all", group: "trade" }))).map((item) => item.key).sort()).toEqual([`r:${r1}`, "u:l1"].sort());
    expect((await listApprovals(parse({ status: "approved", scope: "additional" }))).map((item) => item.userTypeKey)).toEqual(["homoeopathy_doctor"]);
    expect((await listApprovals(parse({ status: "rejected" }))).map((item) => item.userId)).toEqual(["l3"]);
    expect((await listApprovals(parse({ status: "all", scope: "primary", group: "unani" }))).map((item) => item.userId)).toEqual(["l3"]);
    // A bad value falls back instead of failing the page.
    expect(parse({ status: "nope", group: "nope" })).toMatchObject({ status: "pending" });
  });

  it("the main category review also records reviewer and time (decision history)", async () => {
    await makeMember("l4", "doctor", "pending");
    await decideVerification(["l4"], "approved", null, "admin-1");
    const items = await listApprovals(approvalFiltersSchema.parse({ status: "approved" }));
    const row = items.find((item) => item.userId === "l4");
    expect(row?.reviewedByName).toBe("Name admin-1");
    expect(row?.reviewedAt).not.toBeNull();
    // The mirror row follows.
    expect((await db.accountRole.findFirstOrThrow({ where: { userId: "l4", isPrimary: true } })).status).toBe("approved");
  });
});

describe("member filters and the promotional list (A10)", () => {
  const list = async (query: Record<string, string>) =>
    (await listUsers(userFiltersSchema.parse(query))).rows.map((row) => row.id).sort();

  async function order(userId: string, status: "paid" | "cancelled" | "pending_payment", totalPaise: number, n: number) {
    await db.order.create({
      data: {
        id: `ord-${userId}-${n}`,
        number: `T-${userId}-${n}`,
        userId,
        checkoutKey: `key-${userId}-${n}`,
        status,
        shipName: "A",
        shipPhone: "+919812345678",
        shipLine1: "1 Road",
        shipCity: "Pune",
        shipState: "MH",
        shipPincode: "411001",
        subtotalPaise: totalPaise,
        taxPaise: 0,
        shippingPaise: 0,
        totalPaise,
      },
    });
  }

  beforeEach(async () => {
    await makeMember("f-doc", "doctor", "approved", { marketingOptIn: true });
    await makeMember("f-stk", "stockist", "approved", { marketingOptIn: false });
    await makeMember("f-uni", "unani_doctor", "pending", { marketingOptIn: true });
    await makeMember("f-cus", "customer", "none", { marketingOptIn: true });
    await db.professionalProfile.create({
      data: { userId: "f-doc", profileKind: "doctor", qualification: "BAMS, MD", draft: false, details: { addressState: "MH", addressCity: "Nashik" } },
    });
    await db.address.create({
      data: { userId: "f-stk", name: "S", phone: "+919812345678", line1: "1", city: "Jaipur", state: "RJ", pincode: "302001" },
    });
    await db.userInterest.create({ data: { userId: "f-doc", interest: "courses" } });
    await db.userInterest.create({ data: { userId: "f-cus", interest: "books" } });
    await order("f-cus", "paid", 150_000, 1);
    await order("f-cus", "cancelled", 900_000, 2);
    await order("f-doc", "paid", 20_000, 1);
    await order("f-uni", "pending_payment", 500_000, 1);
  });

  it("filters by professional role, discipline and category (main or additional role)", async () => {
    expect(await list({ roleKey: "doctor" })).toEqual(["f-doc", "f-uni"].sort());
    expect(await list({ discipline: "unani" })).toEqual(["f-uni"]);
    expect(await list({ discipline: "ayurveda" })).toEqual(["f-doc"]);
    // An additional role counts: the stockist also practises as an Ayurveda doctor.
    await giveRole("f-stk", "doctor", "approved");
    expect(await list({ roleKey: "doctor", discipline: "ayurveda" })).toEqual(["f-doc", "f-stk"].sort());
    expect(await list({ type: "stockist" })).toEqual(["f-stk"]);
  });

  it("filters by verification status, including additional roles", async () => {
    expect(await list({ status: "pending" })).toEqual(["f-uni"]);
    await giveRole("f-cus", "doctor", "pending");
    expect(await list({ status: "pending" })).toEqual(["f-cus", "f-uni"].sort());
  });

  it("filters by location from addresses and from the professional profile", async () => {
    expect(await list({ state: "RJ" })).toEqual(["f-stk"]);
    expect(await list({ state: "MH" })).toEqual(["f-doc"]);
    expect(await list({ city: "nashik" })).toEqual(["f-doc"]);
    expect(await list({ city: "Jaipur" })).toEqual(["f-stk"]);
    expect(await list({ state: "RJ", city: "Nashik" })).toEqual([]);
  });

  it("filters by qualification and interests", async () => {
    expect(await list({ qualification: "BAMS" })).toEqual(["f-doc"]);
    expect(await list({ qualification: "MBBS" })).toEqual([]);
    expect(await list({ interest: "courses" })).toEqual(["f-doc"]);
    expect(await list({ interest: "books" })).toEqual(["f-cus"]);
  });

  it("filters by purchase history: has ordered, none, minimum amount (paid orders only)", async () => {
    expect(await list({ purchase: "ordered" })).toEqual(["f-cus", "f-doc"].sort());
    expect(await list({ purchase: "none" })).toEqual(["admin-1", "f-stk", "f-uni"].sort());
    expect(await list({ minSpend: "1000" })).toEqual(["f-cus"]);
    expect(await list({ minSpend: "100" })).toEqual(["f-cus", "f-doc"].sort());
    expect(await list({ minSpend: "5000" })).toEqual([]);
  });

  it("'Promotional messages allowed' leaves out members who opted out", async () => {
    expect(await list({ promo: "allowed" })).toEqual(["f-cus", "f-doc", "f-uni"].sort());
    expect(await list({ promo: "allowed", roleKey: "stockist" })).toEqual([]);
  });

  it("the message list never includes opted-out members, whatever the filters", async () => {
    const all = await messageListCsv(userFiltersSchema.parse({}));
    expect(all.csv).toContain("f-doc@example.test");
    expect(all.csv).toContain("f-uni@example.test");
    expect(all.csv).not.toContain("f-stk@example.test");
    expect(all.csv).not.toContain("admin-1@example.test");
    // Asking for the opted-out member's category still excludes them.
    const stockists = await messageListCsv(userFiltersSchema.parse({ type: "stockist", state: "RJ" }));
    expect(stockists.rows).toBe(0);
    expect(stockists.csv).not.toContain("f-stk@example.test");
    // Filters narrow the list.
    const doctors = await messageListCsv(userFiltersSchema.parse({ roleKey: "doctor" }));
    expect(doctors.csv).toContain("f-doc@example.test");
    expect(doctors.csv).not.toContain("f-cus@example.test");
  });
});
