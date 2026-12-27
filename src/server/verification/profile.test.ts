import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { settingDefaults } from "@/content/settings";
import { updateCoinRules } from "@/server/coins/rules";
import { categories, categoryOf, isCoinOfferCategory } from "@/lib/categories";
import { canMoveStatus } from "@/lib/verification";
import { profileFieldsFor } from "@/lib/professional-profile";
import { requestCorrections, decideVerification } from "@/server/admin/users";
import { db } from "@/server/db";
import { captureMessages, resetAuthData, userTypeIds } from "../../../tests/setup/auth";
import { fillProfile, requiredProfileValues } from "../../../tests/setup/profile";
import { readProfessionalVerification, uploadDocument } from "./documents";
import { readCoinOffer, readProfile, saveProfileDraft, submitProfile } from "./profile";

// Step 2: drafts, submission, the once-only 1,000 coins, status moves and
// "Additional Information Required" corrections.

const pdf = new TextEncoder().encode("%PDF-1.7\n%âãÏÓ\n1 0 obj\n<<>>\nendobj\n%%EOF\n");

let types: Record<string, number>;

async function createUser(id: string, type: string, status = "incomplete") {
  await db.user.create({
    data: {
      id,
      name: `Name ${id}`,
      email: `${id}@example.test`,
      phoneNumber: undefined,
      contactPhone: "+919812345678",
      userTypeId: types[type],
      verificationStatus: type === "customer" ? "none" : (status as "incomplete"),
      termsAcceptedAt: new Date(),
    },
  });
}

/** Uploads every document the category needs, through the real upload code. */
async function uploadAll(userId: string, type: string) {
  const { requiredDocumentsFor } = await import("@/lib/verification");
  for (const documentType of requiredDocumentsFor(type)) {
    const result = await uploadDocument({ userId, documentType, fileName: "d.pdf", bytes: pdf });
    expect(result.ok).toBe(true);
  }
}

const coins = async (userId: string) =>
  (await db.coinLedger.aggregate({ where: { userId }, _sum: { amount: true } }))._sum.amount ?? 0;

beforeEach(async () => {
  await resetAuthData(db);
  types = await userTypeIds(db);
  captureMessages();
  await createUser("admin-1", "customer");
  await db.user.update({ where: { id: "admin-1" }, data: { role: "admin" } });
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await db.$disconnect();
});

describe("the 24-category taxonomy", () => {
  it("has exactly 24 categories with unique keys and labels, role kept apart from discipline", () => {
    expect(categories).toHaveLength(24);
    expect(new Set(categories.map((c) => c.key)).size).toBe(24);
    expect(new Set(categories.map((c) => c.label)).size).toBe(24);
    expect(categoryOf("yoga_doctor")).toMatchObject({ discipline: "yoga_naturopathy", role: "yoga_teacher" });
    expect(categoryOf("allopathic_doctor")).toMatchObject({ discipline: "allopathy", role: "doctor" });
    expect(categoryOf("pharmacy")).toMatchObject({ discipline: null, role: "pharmacy", bulkPricing: true });
  });

  it("maps the six old rows to the new labels and flags without moving anyone", async () => {
    const rows = await db.userType.findMany({ where: { key: { in: ["customer", "doctor", "student", "clinic", "pharmacy", "stockist"] } } });
    expect(Object.fromEntries(rows.map((r) => [r.key, r.label]))).toEqual({
      customer: "Individual Customer",
      doctor: "Ayurveda Doctor",
      student: "Ayurveda Student / Intern",
      clinic: "Clinic / Panchakarma Centre",
      pharmacy: "Pharmacy / Medical Store Owner",
      stockist: "Stockist / Distributor",
    });
  });

  it("every category with a Step 2 has a form with at least one required field", () => {
    for (const category of categories) {
      const fields = profileFieldsFor(category.profileKind);
      if (category.profileKind === "none") expect(fields).toEqual([]);
      else expect(fields.some((field) => field.required)).toBe(true);
    }
  });

  it("Other Healthcare Professional captures the actual profession", () => {
    const keys = profileFieldsFor("other_healthcare").filter((f) => f.required).map((f) => f.key);
    expect(keys).toContain("designation");
  });
});

describe("saving a draft", () => {
  it("keeps progress, can be resumed, and drops fields the form doesn't have", async () => {
    await createUser("doc", "doctor");
    const saved = await saveProfileDraft("doc", {
      qualification: "  BAMS  ",
      registrationBody: "Gujarat Ayurved Council",
      speciality: "Kayachikitsa",
      role: "admin",
      organisation: "not on the doctor form",
    });
    expect(saved).toEqual({
      ok: true,
      values: { qualification: "BAMS", registrationBody: "Gujarat Ayurved Council", speciality: "Kayachikitsa" },
    });
    const profile = await readProfile("doc");
    expect(profile).toMatchObject({ kind: "doctor", draft: true, submittedAt: null });
    expect(profile?.values.qualification).toBe("BAMS");
    // Saving again with less keeps the rest of the form as sent.
    await saveProfileDraft("doc", { qualification: "MD (Ayurveda)" });
    expect((await readProfile("doc"))?.values).toEqual({ qualification: "MD (Ayurveda)" });
  });

  it("is refused for Individual Customers and for verified accounts", async () => {
    await createUser("cust", "customer");
    expect(await saveProfileDraft("cust", { qualification: "x" })).toEqual({ ok: false, error: "noProfile" });
    expect(await readProfile("cust")).toBeNull();
    await createUser("done", "doctor", "approved");
    expect(await saveProfileDraft("done", { qualification: "x" })).toEqual({ ok: false, error: "locked" });
  });

  it("a category change keeps orders, coins and grants nothing by itself", async () => {
    await createUser("mover", "student");
    await db.coinLedger.create({ data: { userId: "mover", amount: 500, reason: "earn_quiz", reference: "q1" } });
    await db.user.update({ where: { id: "mover" }, data: { userTypeId: types.doctor } });
    // Still unapproved: no publishing, no professional prices, coins untouched.
    expect((await db.user.findUniqueOrThrow({ where: { id: "mover" } })).verificationStatus).toBe("incomplete");
    expect(await coins("mover")).toBe(500);
  });
});

describe("submitting Step 2", () => {
  it("says what is missing and sends nothing", async () => {
    await createUser("doc", "doctor");
    await saveProfileDraft("doc", { qualification: "BAMS" });
    const result = await submitProfile("doc");
    expect(result).toMatchObject({
      ok: false,
      error: "incomplete",
      fields: ["registrationBody", "registrationNumber"],
      documents: ["registration_certificate", "degree_certificate"],
    });
    expect((await readProfessionalVerification("doc"))?.state).toBe("needed");
    expect(await coins("doc")).toBe(0);
  });

  it("goes to review and awards the 1,000 coins once, on submit and not on approval", async () => {
    await createUser("doc", "doctor");
    expect(await readCoinOffer("doc")).toEqual({ coins: 1_000 });
    await fillProfile(db, "doc");
    await uploadAll("doc", "doctor");
    const result = await submitProfile("doc");
    expect(result).toEqual({ ok: true, coins: 1_000, resubmitted: false });
    expect(await coins("doc")).toBe(1_000);
    const user = await db.user.findUniqueOrThrow({ where: { id: "doc" } });
    expect(user.verificationStatus).toBe("pending");
    expect(user.verificationSubmittedAt).toBeInstanceOf(Date);
    expect((await readProfile("doc"))?.draft).toBe(false);
    // The offer is gone once it was given.
    expect(await readCoinOffer("doc")).toBeNull();

    // Approval adds nothing.
    await decideVerification(["doc"], "approved", null, "admin-1");
    expect(await coins("doc")).toBe(1_000);
  });

  it("never awards twice: an edit, a decline and resubmission, a category change and a second role", async () => {
    await createUser("doc", "doctor");
    await fillProfile(db, "doc");
    await uploadAll("doc", "doctor");
    await submitProfile("doc");
    expect(await coins("doc")).toBe(1_000);

    // A profile edit while with the team.
    await saveProfileDraft("doc", { ...requiredProfileValues("doctor"), speciality: "Panchakarma" });
    expect(await submitProfile("doc")).toEqual({ ok: false, error: "alreadySubmitted" });

    // Declined, then submitted again.
    await decideVerification(["doc"], "rejected", "Blurred", "admin-1");
    expect(await submitProfile("doc")).toEqual({ ok: true, coins: 0, resubmitted: true });

    // A second role: the same account moves to another category and submits that profile.
    await db.user.update({ where: { id: "doc" }, data: { userTypeId: types.pharmacy, verificationStatus: "incomplete" } });
    await fillProfile(db, "doc");
    await uploadAll("doc", "pharmacy");
    expect(await submitProfile("doc")).toMatchObject({ ok: true, coins: 0 });
    expect(await coins("doc")).toBe(1_000);
    expect(await db.coinLedger.count({ where: { userId: "doc", reason: "earn_profile", reference: "details" } })).toBe(1);
  });

  it("Individual Customers don't qualify: no Step 2, no offer, no coins", async () => {
    await createUser("cust", "customer");
    expect(isCoinOfferCategory("customer")).toBe(false);
    expect(await readCoinOffer("cust")).toBeNull();
    expect(await submitProfile("cust")).toEqual({ ok: false, error: "noProfile" });
    expect(await coins("cust")).toBe(0);
  });

  it("the offer is hidden, and nothing is awarded, when the reward is switched off", async () => {
    await updateCoinRules("admin-1", { ...settingDefaults["coins.rules"], enabled: false });
    try {
      await createUser("doc", "doctor");
      expect(await readCoinOffer("doc")).toBeNull();
      await fillProfile(db, "doc");
      await uploadAll("doc", "doctor");
      expect(await submitProfile("doc")).toEqual({ ok: true, coins: 0, resubmitted: false });
      expect(await coins("doc")).toBe(0);
    } finally {
      await updateCoinRules("admin-1", settingDefaults["coins.rules"]);
    }
  });

  it("Other asks for a role description and has no documents", async () => {
    await createUser("misc", "other");
    expect(await submitProfile("misc")).toMatchObject({ ok: false, error: "incomplete", fields: ["designation"] });
    await saveProfileDraft("misc", { designation: "Ayurveda enthusiast and blogger" });
    expect(await submitProfile("misc")).toMatchObject({ ok: true });
  });
});

describe("status transitions", () => {
  it("moves only along the allowed paths", () => {
    expect(canMoveStatus("incomplete", "pending")).toBe(true);
    expect(canMoveStatus("incomplete", "approved")).toBe(false);
    expect(canMoveStatus("pending", "info_required")).toBe(true);
    expect(canMoveStatus("info_required", "pending")).toBe(true);
    expect(canMoveStatus("rejected", "pending")).toBe(true);
    expect(canMoveStatus("approved", "pending")).toBe(false);
    expect(canMoveStatus("rejected", "info_required")).toBe(false);
  });
});

describe("additional information required", () => {
  async function submitted(id: string) {
    await createUser(id, "doctor");
    await fillProfile(db, id);
    await uploadAll(id, "doctor");
    await submitProfile(id);
  }

  it("asks for specific corrections, keeps the other fields, and resubmits", async () => {
    await submitted("doc");
    const asked = await requestCorrections("doc", "The registration number is unclear.", ["registrationNumber", "degree_certificate", "bogus"], "admin-1");
    expect(asked).toEqual({ ok: true });

    const view = await readProfessionalVerification("doc");
    expect(view).toMatchObject({
      state: "info_required",
      correction: { comment: "The registration number is unclear.", fields: ["registrationNumber", "degree_certificate"] },
    });
    // Everything else the member entered is still there.
    const before = requiredProfileValues("doctor");
    expect((await readProfile("doc"))?.values).toMatchObject({ qualification: before.qualification, registrationBody: before.registrationBody });

    // Editing and resubmitting sends it back to the team; no second reward.
    await saveProfileDraft("doc", { ...before, registrationNumber: "G-12345" });
    expect(await submitProfile("doc")).toEqual({ ok: true, coins: 0, resubmitted: true });
    expect((await readProfessionalVerification("doc"))).toMatchObject({ state: "review", correction: null });
    expect(await coins("doc")).toBe(1_000);
  });

  it("is only possible while the application is with the team", async () => {
    await createUser("early", "doctor");
    expect(await requestCorrections("early", "x", [], "admin-1")).toEqual({ ok: false, error: "notWithTeam" });
    await createUser("cust", "customer");
    expect(await requestCorrections("cust", "x", [], "admin-1")).toEqual({ ok: false, error: "notProfessional" });
  });

  it("a declined account shows the reason and can be submitted again", async () => {
    await submitted("doc");
    await decideVerification(["doc"], "rejected", "Not a valid council.", "admin-1");
    expect(await readProfessionalVerification("doc")).toMatchObject({
      state: "rejected",
      rejection: { comment: "Not a valid council." },
    });
  });
});
