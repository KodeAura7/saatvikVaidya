import { test, expect, type Page } from "@playwright/test";
import { threads as copy } from "../../src/content/threads";
import { e2eDb, freshIp, signInAs, useFreshIp } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// Dr. Talk profiles and follows: a doctor's name opens their profile, a member
// follows them (counts and lists update), and the doctor's next thread
// reaches the member's notifications and the feed's "Following" pill.

async function signInAgain(page: Page, baseURL: string, email: string, password: string) {
  await page.context().clearCookies();
  const response = await page.request.post("/api/auth/sign-in/email", {
    headers: { origin: baseURL, "x-forwarded-for": freshIp() },
    data: { email, password },
  });
  expect(response.status()).toBe(200);
}

test("a member opens a doctor's profile, follows them and gets their new threads", async ({
  page,
  baseURL,
}) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  const stamp = Date.now();
  const doctorName = `Dr E2E Follow ${stamp}`;
  const doctor = await signInAs(page, baseURL!, {
    role: "user",
    userType: "doctor",
    verificationStatus: "approved",
    name: doctorName,
  });
  const category = await e2eDb().threadCategory.findFirstOrThrow({ where: { active: true } });
  const first = await e2eDb().thread.create({
    data: { authorId: doctor.id, categoryId: category.id, title: `E2E profile thread ${stamp}`, body: "Before the follow." },
  });

  await page.context().clearCookies();
  const member = await signInAs(page, baseURL!, { role: "user", name: `E2E Follower ${stamp}` });

  // The author's name on a thread opens their profile.
  await page.goto(`/doctor-talk/${first.id}`);
  await page.getByRole("article").getByRole("link", { name: doctorName }).click();
  await expect(page).toHaveURL(new RegExp(`/doctor-talk/people/${doctor.id}$`));
  await expect(page.getByRole("heading", { level: 1, name: doctorName })).toBeVisible();
  await expect(page.getByRole("link", { name: `${copy.people.tabPosts} (1)` })).toBeVisible();
  await expect(page.getByRole("link", { name: `E2E profile thread ${stamp}` })).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);

  // Follow: the button turns to "Following" and the count goes up.
  await page.getByRole("button", { name: copy.people.followAction(doctorName) }).first().click();
  await expect(
    page.getByRole("button", { name: copy.people.unfollowAction(doctorName) }).first(),
  ).toBeVisible();
  await page.getByRole("link", { name: `${copy.people.tabFollowers} (1)` }).click();
  await expect(page.getByRole("list", { name: copy.people.followersOf(doctorName) })).toContainText(
    member.name,
  );
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);

  // The doctor posts a new thread...
  await signInAgain(page, baseURL!, doctor.email, doctor.password);
  const title = `E2E followed update ${stamp}`;
  await page.goto("/doctor-talk");
  await page.getByRole("button", { name: copy.composer.prompt }).click();
  await page.getByLabel(copy.form.category, { exact: true }).selectOption({ label: category.name });
  await page.getByLabel(copy.form.title).fill(title);
  await page.getByLabel(copy.form.body).fill("A new thread for my followers.");
  await page.getByRole("button", { name: copy.form.submit }).click();
  await expect(page).toHaveURL(/\/doctor-talk\/\d+$/);

  // ...and the member hears about it and sees it under "Following".
  await signInAgain(page, baseURL!, member.email, member.password);
  await page.goto("/notifications");
  await expect(page.getByText(copy.people.notifyPostTitle(doctorName))).toBeVisible();
  await page.goto("/doctor-talk?feed=following");
  await expect(page.getByRole("link", { name: copy.following, exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: title })).toBeVisible();

  // Unfollow from the profile.
  await page.goto(`/doctor-talk/people/${doctor.id}`);
  await page.getByRole("button", { name: copy.people.unfollowAction(doctorName) }).first().click();
  await expect(page.getByRole("link", { name: `${copy.people.tabFollowers} (0)` })).toBeVisible();
  expect(errors).toEqual([]);
});

test("customers have no profile page, and signed-out visitors are asked to sign in", async ({
  page,
  baseURL,
}) => {
  await useFreshIp(page);
  const customer = await signInAs(page, baseURL!, { role: "user" });
  const response = await page.goto(`/doctor-talk/people/${customer.id}`);
  expect(response?.status()).toBe(404);
  await page.context().clearCookies();
  await page.goto(`/doctor-talk/people/${customer.id}`);
  await expect(page).toHaveURL(/auth=sign-in/);
});
