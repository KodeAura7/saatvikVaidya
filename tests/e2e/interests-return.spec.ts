import { test, expect, type Page } from "@playwright/test";
import { interests as copy } from "../../src/content/interests";
import { signIn } from "../../src/content/sign-in";
import { threads } from "../../src/content/threads";
import { signInPath } from "../../src/lib/auth-routes";
import { interestKeys } from "../../src/lib/interests";
import { createEmailAccount, e2eDb, freshEmail, signInAs, useFreshIp } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";
import { fillPost, openComposer, postDialog, publish } from "./talk-helpers";

// Step 3 interests, and returning to the original page (with unsent drafts
// kept) after signing in. Phone and desktop.

test("Step 3 saves a multi-select, can be skipped, and is editable under My Profile", async ({
  page,
  baseURL,
}) => {
  const errors = collectErrors(page);
  const user = await signInAs(page, baseURL!, { role: "user" });
  const db = e2eDb();

  await page.goto("/account/interests");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.title);
  const boxes = page.getByRole("checkbox");
  await expect(boxes).toHaveCount(interestKeys.length);
  expect(interestKeys).toHaveLength(14);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);

  // Skip for Now saves nothing and goes on.
  await page.getByRole("link", { name: copy.skip }).click();
  await expect(page).toHaveURL(/\/account$/);
  expect(await db.userInterest.count({ where: { userId: user.id } })).toBe(0);

  // Save My Preferences stores the choice, then returns to My Profile.
  await page.goto("/account/interests");
  await page.getByLabel(copy.options.courses).check();
  await page.getByLabel(copy.options.books).check();
  await page.getByRole("button", { name: copy.save }).click();
  await expect(page).toHaveURL(/\/account$/);
  const saved = await db.userInterest.findMany({ where: { userId: user.id }, select: { interest: true } });
  expect(saved.map((row) => row.interest).sort()).toEqual(["books", "courses"]);

  // Editable under My Profile.
  const section = page.getByRole("region", { name: copy.account.title });
  await expect(section.getByLabel(copy.options.courses)).toBeChecked();
  await expect(section.getByLabel(copy.options.books)).toBeChecked();
  await expect(section.getByLabel(copy.options.distribution)).not.toBeChecked();
  await section.getByLabel(copy.options.courses).uncheck();
  await section.getByLabel(copy.options.distribution).check();
  await section.getByRole("button", { name: copy.save }).click();
  await expect(section.getByText(/Your preferences are saved/)).toBeVisible();
  const edited = await db.userInterest.findMany({ where: { userId: user.id }, select: { interest: true } });
  expect(edited.map((row) => row.interest).sort()).toEqual(["books", "distribution"]);
  expect(errors).toEqual([]);
});

test("Step 3's next link only ever goes to a page on this site", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "user" });
  await page.goto("/account/interests?next=//evil.example/steal");
  await expect(page.getByRole("link", { name: copy.skip })).toHaveAttribute("href", "/account");
  await page.goto("/account/interests?next=/doctor-talk");
  await expect(page.getByRole("link", { name: copy.skip })).toHaveAttribute("href", "/doctor-talk");
  await page.getByLabel(copy.options.books).check();
  await page.getByRole("button", { name: copy.save }).click();
  await expect(page).toHaveURL(/\/doctor-talk$/);
});

test("Step 2 leads on to Step 3", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "user", userType: "doctor", verificationStatus: "incomplete" });
  await page.goto("/account/professional?start=1");
  await page.getByRole("link", { name: copy.account.open }).click();
  await expect(page).toHaveURL(/\/account\/interests\?next=/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.title);
});

async function signInInModal(page: Page, email: string, password: string) {
  const dialog = page.getByRole("dialog", { name: signIn.title });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("textbox", { name: signIn.email.email }).fill(email);
  await dialog.getByLabel(signIn.email.password, { exact: true }).fill(password);
  await dialog.getByRole("button", { name: signIn.email.submit }).click();
  await expect(dialog).toBeHidden();
}

test("signing in returns to the same page or post and keeps unsent drafts", async ({
  page,
  request,
  baseURL,
}) => {
  await useFreshIp(page);
  const email = freshEmail();
  const password = "Tulsi-and-ginger-77";
  await createEmailAccount(request, baseURL!, { name: "Dr E2E Return", email, password, userType: "doctor" });
  await e2eDb().user.update({ where: { email: email.toLowerCase() }, data: { verificationStatus: "approved" } });

  // Back to the page the visitor came from.
  await page.goto(signInPath("/doctor-talk"));
  await signInInModal(page, email, password);
  await expect(page).toHaveURL(/\/doctor-talk$/);
  expect(new URL(page.url()).search).toBe("");

  // An unsent post is kept as it is written ...
  const title = `E2E return ${Date.now()}-${test.info().project.name}`;
  const body = "Which anupana do you use with Triphala churna for evening dosing in practice?";
  let dialog = await openComposer(page);
  await dialog.locator('input[name="title"]').fill(title);
  await dialog.getByLabel(threads.composer.prompt).fill(body);
  await expect
    .poll(() => page.evaluate(() => window.sessionStorage.getItem("sv:draft:v1:talk-new")))
    .toContain(title);

  // ... through an expired session and a new sign-in.
  await page.context().clearCookies();
  await page.goto(signInPath("/doctor-talk"));
  await signInInModal(page, email, password);
  await expect(page).toHaveURL(/\/doctor-talk$/);
  dialog = await openComposer(page);
  await expect(dialog.locator('input[name="title"]')).toHaveValue(title);
  await expect(dialog.getByLabel(threads.composer.prompt)).toHaveValue(body);

  // Posting clears the draft.
  await fillPost(page, { title, body });
  const id = await publish(page, title);
  await expect(postDialog(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.sessionStorage.getItem("sv:draft:v1:talk-new"))).toBeNull();

  // A reply draft, and the way back to the post itself.
  await page.goto(`/doctor-talk/${id}`);
  const reply = page.getByRole("textbox", { name: threads.reply.label });
  await reply.fill("Warm water at night works well in my clinic.");
  await expect
    .poll(() => page.evaluate(() => Object.keys(window.sessionStorage).filter((key) => key.includes("talk-reply"))))
    .toHaveLength(1);
  await page.context().clearCookies();
  await page.goto(signInPath(`/doctor-talk/${id}`));
  await signInInModal(page, email, password);
  await expect(page).toHaveURL(new RegExp(`/doctor-talk/${id}$`));
  await expect(page.getByRole("textbox", { name: threads.reply.label })).toHaveValue(
    "Warm water at night works well in my clinic.",
  );
});
