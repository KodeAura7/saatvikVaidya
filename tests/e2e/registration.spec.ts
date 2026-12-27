import { expect, test, type Page } from "@playwright/test";
import { account } from "../../src/content/account";
import { fieldCopy, profile as profileCopy } from "../../src/content/profile";
import { shell } from "../../src/content/shell";
import { signIn } from "../../src/content/sign-in";
import { verification } from "../../src/content/verification";
import { categories, categoryGroups } from "../../src/lib/categories";
import {
  createEmailAccount,
  e2eDb,
  freshEmail,
  freshPhone,
  latestEmailOtp,
  useFreshIp,
} from "./auth-helpers";
import { axeViolations, horizontalOverflow } from "./helpers";

// Registration (Step 1), the "already registered" prompt and the Step 2
// professional profile with its once-only coins, on phone and desktop.

const dialog = (page: Page) => page.getByRole("dialog", { name: signIn.title });

/** Opens the sign-up form from the header's profile button (it opens on sign-up). */
async function openSignUp(page: Page) {
  await page.goto("/");
  await page
    .getByRole("banner")
    .getByRole("button", { name: shell.header.profileTitle })
    .click();
  await expect(dialog(page)).toBeVisible();
  const toRegister = dialog(page).getByRole("button", { name: signIn.email.toRegisterLink });
  if (await toRegister.isVisible()) await toRegister.click();
}

async function chooseCategory(page: Page, label: string) {
  const category = categories.find((item) => item.label === label)!;
  const group = categoryGroups.find((item) => item.key === category.group)!;
  await dialog(page).getByRole("radio", { name: group.label, exact: true }).click();
  await dialog(page).getByRole("radio", { name: label, exact: true }).click();
}

async function fillStep1(
  page: Page,
  details: { first: string; last: string; email: string; password: string; category: string },
) {
  await dialog(page).getByRole("textbox", { name: signIn.register.firstName }).fill(details.first);
  await dialog(page).getByRole("textbox", { name: signIn.register.lastName }).fill(details.last);
  await dialog(page).getByRole("textbox", { name: signIn.register.mobile }).fill(freshPhone());
  await dialog(page).getByRole("textbox", { name: signIn.email.registerEmail }).fill(details.email);
  await dialog(page).getByLabel(signIn.email.newPassword, { exact: true }).fill(details.password);
  await chooseCategory(page, details.category);
  await dialog(page).getByRole("checkbox", { name: /I agree to the/ }).check();
}

async function submitAndConfirm(page: Page, email: string) {
  await dialog(page).getByRole("button", { name: signIn.email.registerSubmit }).click();
  await expect(
    dialog(page).getByRole("heading", { name: signIn.verifyEmail.heading }),
  ).toBeVisible();
  const code = await latestEmailOtp(email);
  await dialog(page).getByRole("textbox", { name: "Digit 1 of 6" }).click();
  await page.keyboard.type(code);
}

const offerDialog = (page: Page) =>
  page.getByRole("dialog", { name: profileCopy.offer.heading("1,000") });

test("a new student signs up, saves a Step 2 draft, then submits it and earns the coins once", async ({
  page,
  baseURL,
}) => {
  test.slow();
  await useFreshIp(page);
  const email = freshEmail();
  const category = "Unani Student / Intern";
  await openSignUp(page);
  await fillStep1(page, { first: "Farah", last: "Khan", email, password: "Kalmegh-leaf-tea-81", category });
  expect(await horizontalOverflow(page)).toBe(0);
  await submitAndConfirm(page, email);

  // Step 2 is offered where they were; "Complete My Profile" opens the form.
  await expect(offerDialog(page)).toBeVisible();
  await expect(offerDialog(page)).toContainText(profileCopy.offer.text);
  await offerDialog(page).getByRole("button", { name: profileCopy.offer.complete }).click();
  await expect(page).toHaveURL(/\/account\/professional\?start=1/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(profileCopy.page.title);

  // Details from sign-up are shown, not asked again.
  await expect(page.getByText("Farah Khan").first()).toBeVisible();
  await expect(page.getByText(category).first()).toBeVisible();

  // Save progress (a draft), leave and come back: it is still there.
  const course = page.getByLabel(fieldCopy("student", "qualification").label, { exact: true });
  await course.fill("BUMS");
  await page.getByRole("button", { name: profileCopy.page.save }).click();
  await expect(page.getByRole("status").filter({ hasText: profileCopy.page.saved })).toBeVisible();
  await page.goto("/account");
  await expect(page.getByRole("main")).toContainText(verification.state.needed.badge);
  await page.getByRole("link", { name: profileCopy.account.continue }).click();
  await expect(page.getByLabel(fieldCopy("student", "qualification").label, { exact: true })).toHaveValue("BUMS");

  // Required fields and documents are enforced on submit.
  await page.getByRole("button", { name: profileCopy.page.submit }).click();
  await expect(page.getByRole("alert").filter({ hasText: profileCopy.page.errors.incomplete })).toBeVisible();
  await page.getByLabel(fieldCopy("student", "organisation").label, { exact: true }).fill("Test Unani College");
  await page.getByLabel(fieldCopy("student", "designation").label, { exact: true }).selectOption({ index: 1 });
  await page.getByRole("button", { name: profileCopy.page.submit }).click();
  await expect(page.getByRole("alert").filter({ hasText: profileCopy.page.errors.documents })).toBeVisible();

  const label = verification.documentTypes.college_id_card.label;
  const card = page.getByRole("listitem", { name: label });
  await card.getByLabel(verification.fileFor(verification.choose, label)).setInputFiles({
    name: "id.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF"),
  });
  await card.getByRole("button", { name: verification.uploadNamed(label) }).click();
  await expect(card.getByRole("link", { name: verification.viewNamed(label) })).toBeVisible();

  await page.getByRole("button", { name: profileCopy.page.submit }).click();
  await expect(
    page.getByRole("status").filter({ hasText: profileCopy.page.submittedCoins("1,000") }),
  ).toBeVisible();
  // Scrolled down, the sticky header can sit over a field; axe counts that as a small target.
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(await axeViolations(page)).toEqual([]);
  expect(await horizontalOverflow(page)).toBe(0);

  // With the team: pending review, 1,000 coins once.
  await page.goto("/account");
  await expect(page.getByRole("main")).toContainText(verification.state.review.badge);
  const db = e2eDb();
  const user = await db.user.findUniqueOrThrow({ where: { email }, select: { id: true, firstName: true, lastName: true, name: true } });
  expect(user).toMatchObject({ firstName: "Farah", lastName: "Khan", name: "Farah Khan" });
  expect(await db.coinLedger.count({ where: { userId: user.id, reason: "earn_profile", reference: "details" } })).toBe(1);

  // Submitting again changes nothing (and an edit never pays twice).
  await page.goto("/account/professional");
  await expect(page.getByRole("button", { name: profileCopy.page.submit })).toBeVisible();
  await page.getByRole("button", { name: profileCopy.page.submit }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: profileCopy.page.errors.alreadySubmitted }),
  ).toBeVisible();
  expect(await db.coinLedger.count({ where: { userId: user.id, reason: "earn_profile" } })).toBe(1);
  expect(baseURL).toBeTruthy();
});

test("an Individual Customer has no Step 2: no offer, no coins, no profile page", async ({ page }) => {
  await useFreshIp(page);
  const email = freshEmail();
  await openSignUp(page);
  await fillStep1(page, {
    first: "Meena",
    last: "Rao",
    email,
    password: "Tulsi-leaf-tea-93",
    category: "Individual Customer",
  });
  await submitAndConfirm(page, email);
  await expect(page.getByRole("status").filter({ hasText: signIn.welcome("Meena Rao") })).toBeVisible();
  await expect(offerDialog(page)).toHaveCount(0);
  await page.goto("/account/professional");
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("main")).not.toContainText(profileCopy.account.continue);
  const user = await e2eDb().user.findUniqueOrThrow({ where: { email } });
  expect(await e2eDb().coinLedger.count({ where: { userId: user.id } })).toBe(0);
  expect(account.band.title).toBeTruthy();
});

test("a registered email or mobile is named, with Sign In and Forgot Password", async ({
  page,
  request,
  baseURL,
}) => {
  await useFreshIp(page);
  const email = freshEmail();
  await createEmailAccount(request, baseURL!, {
    name: "Already Here",
    email,
    password: "Neem-leaf-tonic-2026",
    userType: "customer",
  });
  await openSignUp(page);
  await fillStep1(page, {
    first: "Second",
    last: "Try",
    email,
    password: "Kalmegh-leaf-tea-81",
    category: "Individual Customer",
  });
  await dialog(page).getByRole("button", { name: signIn.email.registerSubmit }).click();
  const alert = dialog(page).getByRole("alert");
  await expect(alert).toContainText(signIn.register.alreadyRegistered.email);
  await expect(alert.getByRole("button", { name: signIn.register.alreadyRegistered.signIn })).toBeVisible();
  await alert.getByRole("button", { name: signIn.register.alreadyRegistered.forgot }).click();
  await expect(dialog(page).getByRole("heading", { name: signIn.email.forgotHeading })).toBeVisible();
  // No second account was made.
  expect(await e2eDb().user.count({ where: { email } })).toBe(1);
});
