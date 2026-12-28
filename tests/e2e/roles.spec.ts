import { randomBytes } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { admin as adminCopy } from "../../src/content/admin";
import { fieldCopy } from "../../src/content/profile";
import { roles as copy } from "../../src/content/roles";
import { threads } from "../../src/content/threads";
import { profileKindOf } from "../../src/lib/categories";
import { profileFieldsFor } from "../../src/lib/professional-profile";
import { e2eDb, freshEmail, signInAs } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// Several roles on one account (A9) and the per-role admin review (A10), on
// phone and desktop. Accounts are e2e-marked and removed by cleanup.ts.

const token = () => randomBytes(4).toString("hex");
const main = (page: Page) => page.locator("#admin-main");

async function expectClean(page: Page, errors: string[]) {
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);
  expect(errors).toEqual([]);
}

test.describe("add another role", () => {
  test("a stockist adds a doctor role: pending cannot publish, approved publishes under the doctor identity", async ({
    page,
    baseURL,
  }, testInfo) => {
    const errors = collectErrors(page);
    const name = `E2E Distributor ${token()}`;
    const member = await signInAs(page, baseURL!, {
      role: "user",
      userType: "stockist",
      verificationStatus: "approved",
      name,
    });

    // My Profile offers the section.
    await page.goto("/account");
    await expect(page.getByRole("heading", { name: copy.section.title })).toBeVisible();
    await page.getByRole("link", { name: copy.section.add }).click();
    await expect(page).toHaveURL(/\/account\/roles$/);
    await expect(page.getByRole("heading", { name: copy.page.title, level: 1 })).toBeVisible();
    await expect(page.getByTestId("role-row")).toHaveCount(1);
    await page.screenshot({ path: `test-results/roles-list-${testInfo.project.name}.png`, fullPage: true });

    // Choose the role, then fill its Step 2 form.
    await page.getByLabel(copy.page.categoryLabel).selectOption("doctor");
    await page.getByRole("button", { name: copy.page.addSubmit }).click();
    await expect(page).toHaveURL(/\/account\/roles\/\d+/);
    await expect(page.getByText(copy.page.added)).toBeVisible();
    const kind = profileKindOf("doctor");
    for (const field of profileFieldsFor(kind).filter((item) => item.required)) {
      const control = page.getByLabel(fieldCopy(kind, field.key).label, { exact: true });
      if (field.type === "select") await control.selectOption({ index: 1 });
      else if (field.type === "email") await control.fill("office@example.test");
      else if (field.type === "number") await control.fill("2020");
      else await control.fill(`E2E ${field.key}`);
    }
    await page.getByRole("button", { name: "Submit for Review" }).click();
    await expect(page.getByRole("status").filter({ hasText: copy.role.submitted })).toBeVisible();
    await page.screenshot({ path: `test-results/roles-form-${testInfo.project.name}.png`, fullPage: true });
    await expectClean(page, errors);

    const db = e2eDb();
    const role = await db.accountRole.findFirstOrThrow({
      where: { userId: member.id, isPrimary: false },
      include: { userType: true },
    });
    expect(role).toMatchObject({ status: "pending", draft: false });
    expect(role.userType.key).toBe("doctor");
    // The main category and its status are untouched, and nothing was rewarded.
    const user = await db.user.findUniqueOrThrow({ where: { id: member.id } });
    expect(user.verificationStatus).toBe("approved");
    expect(await db.coinLedger.count({ where: { userId: member.id, reason: "earn_profile" } })).toBe(0);

    // Pending: switching to the doctor role gives no composer.
    await page.goto("/doctor-talk");
    await page.getByRole("combobox", { name: copy.switcher.label }).selectOption({ label: "Ayurveda Doctor" });
    await page.getByRole("button", { name: copy.switcher.submit }).click();
    await expect(page.getByText(copy.switcher.changed)).toBeVisible();
    await page.goto("/doctor-talk");
    await expect(page.getByTestId("posting-as")).toHaveText(copy.switcher.postingAs("Ayurveda Doctor"));
    await expect(page.getByText(threads.composer.label, { exact: true })).toHaveCount(0);

    // Approved by our team (the admin review is tested below): the composer opens.
    await db.accountRole.update({ where: { id: role.id }, data: { status: "approved" } });
    await page.goto("/doctor-talk");
    await expect(page.getByText(threads.composer.label, { exact: true })).toBeVisible();
    await page.screenshot({ path: `test-results/roles-talk-${testInfo.project.name}.png` });
    await expectClean(page, errors);

    // Back to the main role: the composer goes, the doctor role stays approved.
    await page.getByRole("combobox", { name: copy.switcher.label }).selectOption({ label: "Stockist / Distributor" });
    await page.getByRole("button", { name: copy.switcher.submit }).click();
    await expect(page.getByText(copy.switcher.changed)).toBeVisible();
    await page.goto("/doctor-talk");
    await expect(page.getByText(threads.composer.label, { exact: true })).toHaveCount(0);
  });
});

test.describe("admin reviews each role", () => {
  test("filters by group and status, asks for corrections, then approves one role only", async ({
    page,
    baseURL,
  }, testInfo) => {
    const errors = collectErrors(page);
    const db = e2eDb();
    const name = `E2E Roles ${token()}`;
    const type = await db.userType.findUniqueOrThrow({ where: { key: "stockist" } });
    const doctor = await db.userType.findUniqueOrThrow({ where: { key: "doctor" } });
    const userId = randomBytes(24).toString("base64url");
    await db.user.create({
      data: {
        id: userId,
        name,
        email: freshEmail(),
        userTypeId: type.id,
        verificationStatus: "approved",
        termsAcceptedAt: new Date(),
      },
    });
    const role = await db.accountRole.create({
      data: {
        userId,
        userTypeId: doctor.id,
        status: "pending",
        profileKind: "doctor",
        draft: false,
        submittedAt: new Date(),
        qualification: "BAMS",
        registrationNumber: "E2E-123",
      },
    });
    await signInAs(page, baseURL!, { role: "admin", adminRole: "approvals" });

    // Pending by default, with the role beside the member's other role.
    await page.goto("/admin/approvals?scope=additional&group=ayurveda");
    const link = main(page).getByRole("link", { name: adminCopy.approvals.viewNamed(`${name} (Ayurveda Doctor)`) });
    await expect(link).toBeVisible();
    await expect(main(page).getByRole("row").filter({ hasText: name })).toContainText(adminCopy.approvals.additional);
    await page.screenshot({ path: `test-results/approvals-${testInfo.project.name}.png`, fullPage: true });
    await expectClean(page, errors);
    // A different group hides it.
    await page.goto("/admin/approvals?scope=additional&group=trade");
    await expect(link).toHaveCount(0);

    // Review page: ask for a correction.
    await page.goto(`/admin/approvals/role/${role.id}`);
    await expect(page.getByText("E2E-123")).toBeVisible();
    await page.getByLabel(adminCopy.review.corrections.noteLabel).fill("Please confirm your council");
    await page.getByLabel(fieldCopy("doctor", "registrationNumber").label, { exact: true }).check();
    await page.getByRole("button", { name: adminCopy.review.corrections.submit }).click();
    await expect(page.getByText(adminCopy.review.corrections.sent)).toBeVisible();
    expect((await db.accountRole.findUniqueOrThrow({ where: { id: role.id } })).status).toBe("info_required");

    // The member resubmits (simulated), the admin approves the role.
    await db.accountRole.update({ where: { id: role.id }, data: { status: "pending" } });
    await page.goto(`/admin/approvals/role/${role.id}`);
    await page.getByRole("button", { name: adminCopy.approvals.approveNamed(`${name} (Ayurveda Doctor)`) }).click();
    // The form goes once the role is decided; the status badge and history show it.
    await expect(main(page).getByText(adminCopy.users.status.approved).first()).toBeVisible();
    await page.screenshot({ path: `test-results/approvals-role-${testInfo.project.name}.png`, fullPage: true });
    await expectClean(page, errors);

    const done = await db.accountRole.findUniqueOrThrow({ where: { id: role.id } });
    expect(done).toMatchObject({ status: "approved" });
    expect(done.reviewedById).not.toBeNull();
    expect(done.reviewedAt).not.toBeNull();
    const main_ = await db.user.findUniqueOrThrow({ where: { id: userId } });
    expect(main_.verificationStatus).toBe("approved");
    expect(await db.adminLog.count({ where: { action: "role.approve", resourceId: String(role.id) } })).toBe(1);

    // Approved list shows who reviewed it and when.
    await page.goto("/admin/approvals?status=approved&scope=additional&group=ayurveda");
    await expect(main(page).getByRole("row").filter({ hasText: name })).toContainText("E2E Admin");
  });

  test("users filters by role and promotional messages, and the message list leaves opted-out members out", async ({
    page,
    baseURL,
  }) => {
    const db = e2eDb();
    const tag = token();
    const type = await db.userType.findUniqueOrThrow({ where: { key: "pharmacy" } });
    const make = async (label: string, marketingOptIn: boolean) => {
      const id = randomBytes(24).toString("base64url");
      await db.user.create({
        data: {
          id,
          name: `E2E ${label} ${tag}`,
          email: freshEmail(),
          userTypeId: type.id,
          verificationStatus: "approved",
          marketingOptIn,
          termsAcceptedAt: new Date(),
        },
      });
    };
    await make("Opted In", true);
    await make("Opted Out", false);
    await signInAs(page, baseURL!, { role: "admin" });

    await page.goto(`/admin/users?q=${tag}&roleKey=pharmacy`);
    await expect(main(page).getByText(`E2E Opted In ${tag}`)).toBeVisible();
    await expect(main(page).getByText(`E2E Opted Out ${tag}`)).toBeVisible();
    await page.goto(`/admin/users?q=${tag}&roleKey=pharmacy&promo=allowed`);
    await expect(main(page).getByText(`E2E Opted In ${tag}`)).toBeVisible();
    await expect(main(page).getByText(`E2E Opted Out ${tag}`)).toHaveCount(0);

    const response = await page.request.get(`/admin/users/message-list?q=${tag}`);
    expect(response.status()).toBe(200);
    const csv = await response.text();
    expect(csv).toContain(`E2E Opted In ${tag}`);
    expect(csv).not.toContain(`E2E Opted Out ${tag}`);
  });
});
