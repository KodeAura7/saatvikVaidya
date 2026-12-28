import { expect, test, type Page } from "@playwright/test";
import { account } from "../../src/content/account";
import { emailVerified } from "../../src/content/email-verified";
import { authErrors } from "../../src/content/auth";
import { shell } from "../../src/content/shell";
import { signIn } from "../../src/content/sign-in";
import { profile as profileCopy } from "../../src/content/profile";
import { threads } from "../../src/content/threads";
import { categories, categoryGroups } from "../../src/lib/categories";
import { verification } from "../../src/content/verification";
import {
  createEmailAccount,
  exhaustEmailSends,
  freshEmail,
  freshPhone,
  resetTokenFor,
  useFreshIp,
  verificationUrl,
} from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// The sign-in / register modal, the signed-in header, /account and
// the reset-password page, on phone and desktop, against the real API.

/**
 * Console errors other than the browser's own "Failed to load resource"
 * note for 4xx replies, which these tests cause on purpose (a wrong
 * password, a common password).
 */
const unexpected = (errors: string[]) =>
  errors.filter(
    (error) =>
      !/^Failed to load resource: the server responded with a status of 4\d\d/.test(
        error,
      ),
  );

const header = (page: Page) => page.getByRole("banner");
const dialog = (page: Page) => page.getByRole("dialog", { name: signIn.title });
const profileButton = (page: Page) =>
  header(page).getByRole("button", { name: shell.header.profileTitle });
const accountMenu = (page: Page, name: string) =>
  header(page).getByRole("button", { name: signIn.menu.trigger(name) });
/** The email field of the sign-in form, focused when the modal opens. */
const emailField = (page: Page) =>
  dialog(page).getByRole("textbox", { name: signIn.email.email });
/** The bell shows only when signed in, on every width. */
const bell = (page: Page) => page.getByTestId("notification-bell");
const youTab = (page: Page) =>
  page
    .getByRole("navigation", { name: shell.dock.label })
    .getByRole("link", { name: shell.dock.you });

/**
 * Under 560 px the header has no profile button or account menu: sign-in,
 * the account and signing out live on the dock's "You" tab (/account).
 */
// UI v3: the header "You" button is shown at every width, so phones sign in the same way.
const onPhone = (page: Page) => (void page, false);

async function openSignIn(page: Page) {
  if (onPhone(page)) {
    await youTab(page).click();
    await expect(page).toHaveURL(/\/account$/);
    await page
      .getByRole("main")
      .getByRole("button", { name: account.guest.signIn })
      .click();
  } else {
    await profileButton(page).click();
  }
  await expect(dialog(page)).toBeVisible();
  await expect(emailField(page)).toBeFocused();
  // The header button opens on sign-up; the flows below start from sign-in.
  const toSignIn = dialog(page).getByRole("button", {
    name: signIn.email.toSignInLink,
    exact: true,
  });
  if (await toSignIn.isVisible()) await toSignIn.click();
}

test("the header profile button opens on the sign-up form", async ({ page }) => {
  test.skip(onPhone(page), "The phone has no header profile button.");
  await page.goto("/");
  await profileButton(page).click();
  await expect(dialog(page)).toBeVisible();
  await expect(
    dialog(page).getByRole("heading", { name: signIn.email.registerHeading }),
  ).toBeVisible();
});

/**
 * Fills "Create your account" and submits it. The member is signed in at once;
 * the verification link is emailed separately and nothing waits for it.
 */
async function register(
  page: Page,
  details: { name: string; email: string; password: string; userType: string },
) {
  await dialog(page)
    .getByRole("button", { name: signIn.email.toRegisterLink })
    .click();
  const nameField = dialog(page).getByRole("textbox", {
    name: signIn.register.firstName,
  });
  await expect(nameField).toBeFocused();
  const [first, ...rest] = details.name.split(" ");
  await nameField.fill(first ?? details.name);
  await dialog(page)
    .getByRole("textbox", { name: signIn.register.lastName })
    .fill(rest.join(" ") || "Tester");
  await dialog(page)
    .getByRole("textbox", { name: signIn.register.mobile })
    .fill(freshPhone());
  await emailField(page).fill(details.email);
  await dialog(page)
    .getByLabel(signIn.email.newPassword, { exact: true })
    .fill(details.password);
  await chooseCategory(page, details.userType);
  await dialog(page)
    .getByRole("checkbox", { name: /I agree to the/ })
    .check();
  await dialog(page)
    .getByRole("button", { name: signIn.email.registerSubmit })
    .click();
}

/** The two-step "I am a…" picker: the group first, then the option. */
async function chooseCategory(page: Page, label: string) {
  const category = categories.find((item) => item.label === label);
  if (!category) throw new Error(`No category called ${label}`);
  const group = categoryGroups.find((item) => item.key === category.group)!;
  await dialog(page).getByRole("radio", { name: group.label, exact: true }).click();
  await dialog(page).getByRole("radio", { name: label, exact: true }).click();
}

/** Signs in with email and password from the open modal. */
async function signInWithPassword(page: Page, email: string, password: string) {
  await emailField(page).fill(email);
  await dialog(page)
    .getByLabel(signIn.email.password, { exact: true })
    .fill(password);
  await dialog(page).getByRole("button", { name: signIn.email.submit }).click();
}

async function expectSignedIn(page: Page, name: string) {
  await expect(dialog(page)).toBeHidden();
  await expect(
    page.getByRole("status").filter({ hasText: signIn.welcome(name) }),
  ).toBeVisible();
  await expect(bell(page)).toBeVisible();
  if (onPhone(page)) return;
  await expect(accountMenu(page, name)).toBeVisible();
  await expect(profileButton(page)).toHaveCount(0);
}

async function expectSignedOut(page: Page) {
  await expect(bell(page)).toHaveCount(0);
  if (onPhone(page)) await expect(youTab(page)).toBeVisible();
  else await expect(profileButton(page)).toBeVisible();
}

/** Signs out from the account menu, or from /account's button on phones. */
async function signOutFromMenu(page: Page, name: string) {
  if (onPhone(page)) {
    if (!/\/account$/.test(page.url())) await youTab(page).click();
    await page
      .getByRole("main")
      .getByRole("button", { name: account.signOut })
      .click();
  } else {
    await accountMenu(page, name).click();
    await page.getByRole("menuitem", { name: signIn.menu.signOut }).click();
  }
  await expect(
    page.getByRole("status").filter({ hasText: signIn.menu.signedOut }),
  ).toBeVisible();
  await expectSignedOut(page);
  if (!onPhone(page)) await expect(profileButton(page)).toBeFocused();
}

test.beforeEach(async ({ page }) => {
  await useFreshIp(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("sign up as a doctor: the emailed code confirms the email and signs in", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const email = freshEmail();
  const password = "Shatavari-root-2026";
  const name = "Dr Asha Verma";

  await page.goto("/");
  await openSignIn(page);
  // Phone sign-in and sign-up are hidden for now: no Mobile tab.
  await expect(
    dialog(page).getByRole("tab", { name: signIn.tabs.mobile }),
  ).toHaveCount(0);
  await dialog(page)
    .getByRole("button", { name: signIn.email.toRegisterLink })
    .click();
  const nameField = dialog(page).getByRole("textbox", {
    name: signIn.register.firstName,
  });
  await expect(nameField).toBeFocused();
  // The spec's order: First Name, Last Name, Mobile / WhatsApp Number, Email
  // Address, Create Password, I am a…; no Full Name field.
  await expect(
    dialog(page).getByRole("textbox", { name: "Full name" }),
  ).toHaveCount(0);

  // Nothing filled in: every required field says what's missing.
  const submit = dialog(page).getByRole("button", {
    name: signIn.email.registerSubmit,
  });
  await submit.click();
  await expect(nameField).toBeFocused();
  await expect(nameField).toHaveAccessibleDescription(
    signIn.register.firstNameError,
  );
  await expect(dialog(page)).toContainText(signIn.register.lastNameError);
  await expect(dialog(page)).toContainText(signIn.register.mobileError);
  await expect(dialog(page)).toContainText(signIn.register.userTypeError);
  await expect(dialog(page)).toContainText(signIn.register.termsError);

  // The bold "Already have an account? Sign In" line, and an unchecked,
  // optional promotional box apart from the required terms.
  await expect(dialog(page).getByText(signIn.email.toSignIn)).toBeVisible();
  await expect(
    dialog(page).getByRole("checkbox", { name: signIn.register.marketing }),
  ).not.toBeChecked();

  // Step one of "I am a…": the 10 groups, from the spec.
  const groups = dialog(page)
    .getByRole("radiogroup", { name: signIn.register.userTypeGroup })
    .getByRole("radio");
  await expect(groups).toHaveText(categoryGroups.map((item) => item.label));
  // Step two: that group's options only.
  await dialog(page).getByRole("radio", { name: "Trade", exact: true }).click();
  await expect(
    dialog(page)
      .getByRole("radiogroup", { name: signIn.register.userTypeOptions("Trade") })
      .getByRole("radio"),
  ).toHaveText([
    "Pharmacy / Medical Store Owner",
    "Stockist / Distributor",
    "Manufacturer / Brand Owner",
  ]);
  // The search finds an option in any group.
  await dialog(page)
    .getByRole("searchbox", { name: signIn.register.userTypeSearch })
    .fill("unani");
  await expect(
    dialog(page).getByRole("radiogroup", { name: signIn.register.userTypeSearch }).getByRole("radio"),
  ).toHaveText(["Unani Doctor", "Unani Student / Intern"]);
  await dialog(page).getByRole("button", { name: signIn.email.toSignInLink }).click();

  await register(page, { name, email, password, userType: "Ayurveda Doctor" });
  // A new professional is offered Step 2 on the page they were on; "Do It
  // Later" simply closes it.
  const offer = page.getByRole("dialog", {
    name: profileCopy.offer.heading("1,000"),
  });
  await expect(offer).toBeVisible();
  await expect(offer).toContainText(profileCopy.offer.text);
  await expect(
    offer.getByRole("button", { name: profileCopy.offer.complete }),
  ).toBeVisible();
  await offer.getByRole("button", { name: profileCopy.offer.later }).click();
  await expect(offer).toBeHidden();
  await expectSignedIn(page, name);
  if (!onPhone(page)) {
    await accountMenu(page, name).click();
    await page.getByRole("menuitem", { name: signIn.menu.account }).click();
  }
  await expect(page).toHaveURL(/\/account$/);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(account.band.title);
  await expect(main.getByRole("heading", { level: 2, name })).toBeVisible();
  await expect(main).toContainText(email);
  await expect(main).toContainText("Ayurveda Doctor");
  // A new doctor is asked for their documents (P1.2).
  await expect(main).toContainText(verification.state.needed.badge);
  await expect(main).toContainText(verification.state.needed.text);
  await expect(
    main.getByRole("listitem", {
      name: verification.documentTypes.registration_certificate.label,
    }),
  ).toContainText(verification.missing);
  expect(await axeViolations(page)).toEqual([]);
  expect(await horizontalOverflow(page)).toBe(0);

  await signOutFromMenu(page, name);
  await expect(page).toHaveURL(/\/$/);

  // Confirmed now: email and password sign straight in, no code.
  await openSignIn(page);
  await signInWithPassword(page, email, password);
  await expectSignedIn(page, name);
  expect(unexpected(errors)).toEqual([]);
});

test("register by email as a customer, then sign in and sign out", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const email = freshEmail();
  const password = "Neem-leaf-tonic-2026";
  const name = "Ravi Kumar";

  await page.goto("/");
  await openSignIn(page);
  await dialog(page)
    .getByRole("button", { name: signIn.email.toRegisterLink })
    .click();
  const nameField = dialog(page).getByRole("textbox", {
    name: signIn.register.firstName,
  });
  await expect(nameField).toBeFocused();

  await nameField.fill("Ravi");
  await dialog(page)
    .getByRole("textbox", { name: signIn.register.lastName })
    .fill("Kumar");
  await dialog(page)
    .getByRole("textbox", { name: signIn.register.mobile })
    .fill(freshPhone());
  await dialog(page)
    .getByRole("textbox", { name: signIn.email.email })
    .fill(email);
  const passwordField = dialog(page).getByLabel(signIn.email.newPassword, {
    exact: true,
  });
  // A common password is refused by the server, shown on the field.
  await passwordField.fill("password123");
  await chooseCategory(page, "Individual Customer");
  await expect(dialog(page)).not.toContainText(
    signIn.register.professionalNote,
  );
  await dialog(page)
    .getByRole("checkbox", { name: /I agree to the/ })
    .check();
  await dialog(page)
    .getByRole("checkbox", { name: signIn.register.marketing })
    .check();
  const submit = dialog(page).getByRole("button", {
    name: signIn.email.registerSubmit,
  });
  await submit.click();
  await expect(passwordField).toHaveAccessibleDescription(
    new RegExp(authErrors.PASSWORD_TOO_COMMON),
  );
  await expect(passwordField).toBeFocused();
  // The button is translucent while loading; check once it's back.
  await expect(submit).toBeEnabled();
  expect(await axeViolations(page)).toEqual([]);

  await passwordField.fill(password);
  await submit.click();
  // Signed in at once: the email is confirmed later, from the emailed link.
  await expectSignedIn(page, name);

  await signOutFromMenu(page, name);

  // Sign in with the same email and password.
  await openSignIn(page);
  await dialog(page)
    .getByRole("textbox", { name: signIn.email.email })
    .fill(email);
  await dialog(page)
    .getByLabel(signIn.email.password, { exact: true })
    .fill("wrong-password-1");
  await dialog(page).getByRole("button", { name: signIn.email.submit }).click();
  await expect(dialog(page).getByRole("alert")).toHaveText(
    authErrors.INVALID_EMAIL_OR_PASSWORD,
  );
  await dialog(page)
    .getByLabel(signIn.email.password, { exact: true })
    .fill(password);
  await dialog(page).getByRole("button", { name: signIn.email.submit }).click();
  await expectSignedIn(page, name);

  // The account page shows the email account; sign out from there.
  await page.goto("/account");
  const main = page.getByRole("main");
  await expect(main).toContainText(email);
  await expect(main).toContainText("Individual Customer");
  await expect(main).toContainText(account.status.none.badge);
  await expect(main).toContainText(account.notAdded);
  // No mobile number, so no "Mobile verification pending".
  await expect(main).not.toContainText(account.summary.mobileNotVerified);
  await main.getByRole("button", { name: account.signOut }).click();
  await expect(page).toHaveURL(/\/$/);
  await expectSignedOut(page);
  expect(unexpected(errors)).toEqual([]);
});

test("sign-up signs in at once; a banner offers resend; the emailed link verifies on another device", async ({
  page,
  browser,
  baseURL,
}) => {
  const email = freshEmail();
  const password = "Giloy-stem-tonic-7";
  const name = "Link Tester";
  await useFreshIp(page);
  await page.goto("/");
  await openSignIn(page);
  await register(page, { name, email, password, userType: "Individual Customer" });

  // Nothing waited for a code: signed in, with a reminder that blocks nothing.
  await expectSignedIn(page, name);
  const banner = page.getByRole("region", { name: emailVerified.banner.label });
  await expect(banner).toContainText(emailVerified.banner.title);
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);

  // Resend link.
  await banner.getByRole("button", { name: emailVerified.banner.resend }).click();
  await expect(banner).toContainText(emailVerified.banner.sent(email));

  // The link, opened on another device (a fresh browser with no session).
  const other = await browser.newContext({ baseURL });
  const otherPage = await other.newPage();
  await useFreshIp(otherPage);
  await otherPage.goto(verificationUrl(email));
  await expect(otherPage).toHaveURL(/\/email-verified$/);
  await expect(otherPage.getByRole("heading", { level: 1 })).toHaveText(
    emailVerified.page.success.title,
  );
  expect(await axeViolations(otherPage)).toEqual([]);
  // It signed that device in, so "Continue" goes to the account.
  await otherPage.getByRole("link", { name: emailVerified.page.success.continue }).click();
  await expect(otherPage).toHaveURL(/\/account$/);
  await expect(otherPage.getByRole("region", { name: emailVerified.banner.label })).toHaveCount(0);

  // The same link again: nobody is signed in by it and it says it was used.
  const third = await browser.newContext({ baseURL });
  const thirdPage = await third.newPage();
  await useFreshIp(thirdPage);
  await thirdPage.goto(verificationUrl(email));
  await expect(thirdPage.getByRole("heading", { level: 1 })).toHaveText(
    emailVerified.page.used.title,
  );
  await expect(
    thirdPage.getByRole("link", { name: emailVerified.page.used.signIn }),
  ).toBeVisible();
  await other.close();
  await third.close();

  // The first device is still signed in; its banner goes once it reloads.
  await page.reload();
  await expect(page.getByRole("region", { name: emailVerified.banner.label })).toHaveCount(0);
  // Signing in later needs no code.
  await signOutFromMenu(page, name);
  await openSignIn(page);
  await signInWithPassword(page, email, password);
  await expectSignedIn(page, name);
});

test("an expired or damaged link says so and offers a new one; resend is limited", async ({
  page,
  baseURL,
}) => {
  const email = freshEmail();
  const password = "Giloy-stem-tonic-8";
  await createEmailAccount(
    page.request,
    baseURL!,
    { name: "Late Opener", email, password, userType: "customer" },
    { verified: false },
  );
  await useFreshIp(page);

  // Signed out (the link opened on another device): asks for the address and
  // answers the same way whether or not it needs a link.
  await page.goto(verificationUrl(email, { expiresInSeconds: -60 }));
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText(emailVerified.page.expired.title);
  expect(await axeViolations(page)).toEqual([]);
  expect(await horizontalOverflow(page)).toBe(0);
  await page.getByLabel(emailVerified.anonymous.emailLabel).fill(email);
  await page.getByRole("button", { name: emailVerified.anonymous.submit }).click();
  await expect(page.getByRole("status")).toContainText(emailVerified.anonymous.sent(email));

  // A damaged link is told apart from an expired one.
  await page.goto(verificationUrl(email, { secret: "not-the-real-secret-0123456789abcdef" }));
  await expect(title).toHaveText(emailVerified.page.invalid.title);

  // Too many resends for one address.
  await exhaustEmailSends(email);
  await page.getByLabel(emailVerified.anonymous.emailLabel).fill(email);
  await page.getByRole("button", { name: emailVerified.anonymous.submit }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: emailVerified.resendErrors.tooMany }),
  ).toBeVisible();
});

test("an existing unverified account can still sign in, with no code, and sees the banner", async ({
  page,
  request,
  baseURL,
}) => {
  const email = freshEmail();
  const password = "Giloy-stem-tonic-9";
  await createEmailAccount(
    request,
    baseURL!,
    { name: "Older Member", email, password, userType: "customer" },
    { verified: false },
  );
  await useFreshIp(page);
  await page.goto("/");
  await openSignIn(page);
  await signInWithPassword(page, email, password);
  await expectSignedIn(page, "Older Member");
  await expect(
    page.getByRole("region", { name: emailVerified.banner.label }),
  ).toContainText(emailVerified.banner.title);
});

test("a signed-in page sends a signed-out visitor to sign-in, then back", async ({
  page,
  request,
  baseURL,
}) => {
  const email = freshEmail();
  const password = "Tulsi-and-ginger-77";
  const name = "Meera Shah";
  await createEmailAccount(request, baseURL!, {
    name,
    email,
    password,
    userType: "clinic",
  });

  // Bare /account is open: a signed-out visitor gets a sign-in prompt there
  // (the dock's "You" tab), with nothing from any account.
  await page.goto("/account");
  await expect(page).toHaveURL(/\/account$/);
  await expect(
    page.getByRole("main").getByRole("heading", { level: 1 }),
  ).toHaveText(account.guest.title);

  // Pages under it still need a session.
  await page.goto("/account/addresses");
  const url = new URL(page.url());
  expect(url.pathname).toBe("/");
  expect(url.searchParams.get("auth")).toBe("sign-in");
  expect(url.searchParams.get("next")).toBe("/account/addresses");
  await expect(dialog(page)).toBeVisible();

  await dialog(page)
    .getByRole("textbox", { name: signIn.email.email })
    .fill(email);
  await dialog(page)
    .getByLabel(signIn.email.password, { exact: true })
    .fill(password);
  await dialog(page).getByRole("button", { name: signIn.email.submit }).click();

  await expect(page).toHaveURL(/\/account\/addresses$/);
  await expect(
    page.getByRole("main").getByRole("heading", { level: 1 }),
  ).toContainText(account.addresses.title);
  await expect(bell(page)).toBeVisible();
});

test("signing in from the header updates the page underneath, no reload needed", async ({
  page,
  request,
  baseURL,
}) => {
  // Phones sign in from /account (the dock), not over another page.
  test.skip(onPhone(page), "The header profile button is desktop-only.");
  const email = freshEmail();
  const password = "Tulsi-ginger-tea-26";
  const name = "Meera Joshi";
  await createEmailAccount(request, baseURL!, {
    name,
    email,
    password,
    userType: "customer",
  });

  await page.goto("/doctor-talk");
  const main = page.getByRole("main");
  // Signed out: a sign-in card when there are no threads yet, or the newest
  // thread above a sign-in gate once other tests have posted some.
  const signedOut = main
    .getByRole("heading", { name: threads.signedOutTitle })
    .or(main.getByText(threads.v3.gateTitle));
  await expect(signedOut).toBeVisible();

  await openSignIn(page);
  await dialog(page)
    .getByRole("textbox", { name: signIn.email.email })
    .fill(email);
  await dialog(page)
    .getByLabel(signIn.email.password, { exact: true })
    .fill(password);
  await dialog(page).getByRole("button", { name: signIn.email.submit }).click();
  await expectSignedIn(page, name);

  // Still on Dr. Talk, now showing the signed-in feed.
  await expect(page).toHaveURL(/\/doctor-talk$/);
  await expect(signedOut).toHaveCount(0);
  // A customer cannot start posts (Dr. Talk spec): no composer, a way to complete the profile.
  await expect(
    main.getByRole("link", { name: threads.completeProfile.cta }),
  ).toBeVisible();
});

test("forgot password: the emailed link sets a new password", async ({
  page,
  request,
  baseURL,
}) => {
  const email = freshEmail();
  const name = "Kiran Rao";
  await createEmailAccount(request, baseURL!, {
    name,
    email,
    password: "Old-ashwagandha-11",
    userType: "customer",
  });

  await page.goto("/");
  await openSignIn(page);
  await dialog(page).getByRole("button", { name: signIn.email.forgot }).click();
  const emailField = dialog(page).getByRole("textbox", {
    name: signIn.email.email,
  });
  await expect(emailField).toBeFocused();
  await emailField.fill(email);
  await dialog(page)
    .getByRole("button", { name: signIn.email.forgotSubmit })
    .click();
  await expect(dialog(page).getByRole("status")).toHaveText(
    signIn.email.forgotSent(email),
  );
  await page.keyboard.press("Escape");

  // The link from the (logged) email.
  const token = await resetTokenFor(email);
  await page.goto(
    `/api/auth/reset-password/${token}?callbackURL=${encodeURIComponent("/reset-password")}`,
  );
  await expect(page).toHaveURL(/\/reset-password\?token=/);
  await expect(
    page.getByRole("heading", { name: signIn.resetPage.title }),
  ).toBeVisible();
  const newPassword = "New-brahmi-leaf-22";
  await page
    .getByLabel(signIn.email.newPassword, { exact: true })
    .fill(newPassword);
  await page.getByRole("button", { name: signIn.resetPage.submit }).click();
  await expect(page.getByRole("status")).toContainText(signIn.resetPage.done);
  expect(await axeViolations(page)).toEqual([]);

  // Sign in with the new password.
  await page
    .getByRole("button", { name: signIn.resetPage.signIn, exact: true })
    .click();
  await dialog(page)
    .getByRole("textbox", { name: signIn.email.email })
    .fill(email);
  await dialog(page)
    .getByLabel(signIn.email.password, { exact: true })
    .fill(newPassword);
  await dialog(page).getByRole("button", { name: signIn.email.submit }).click();
  await expectSignedIn(page, name);

  // The same link doesn't work twice.
  await page.goto(
    `/api/auth/reset-password/${token}?callbackURL=${encodeURIComponent("/reset-password")}`,
  );
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    signIn.resetPage.invalid,
  );
});
