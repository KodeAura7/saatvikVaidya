import { test, expect, type Locator, type Page } from "@playwright/test";
import { account } from "../../src/content/account";
import { addressLookup as copy } from "../../src/content/address";
import { checkout } from "../../src/content/checkout";
import { e2eDb, signInAs } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";

// The shared address form with PIN code lookup (spec "PIN code lookup and
// manual address entry"), on /account/addresses, phone and desktop. The
// lookup route is mocked in the browser, so nothing reaches India Post.

const fields = checkout.address.fields;

type Place = { locality: string; city: string; district: string; state: string };
const pune: Place = { locality: "Shivajinagar", city: "Pune City", district: "Pune", state: "MH" };
const deccan: Place = { locality: "Deccan Gymkhana", city: "Pune City", district: "Pune", state: "MH" };
const delhi: Place = { locality: "Connaught Place", city: "New Delhi", district: "Central Delhi", state: "DL" };
const bengaluru: Place = { locality: "Bengaluru GPO", city: "Bengaluru", district: "Bengaluru Urban", state: "KA" };

type Reply = { delay?: number; body: unknown };
const found = (...places: Place[]): Reply => ({ body: { status: "found", places } });
const unavailable: Reply = { body: { status: "unavailable" } };

/** Answers /api/pin-lookup from `replies` (by PIN) and records every request. */
async function mockPins(page: Page, replies: Record<string, Reply>): Promise<string[]> {
  const requested: string[] = [];
  await page.route(/\/api\/pin-lookup\?/, async (route) => {
    const pin = new URL(route.request().url()).searchParams.get("pin") ?? "";
    requested.push(pin);
    const reply = replies[pin] ?? unavailable;
    if (reply.delay) await new Promise((resolve) => setTimeout(resolve, reply.delay));
    await route.fulfill({ json: reply.body });
  });
  return requested;
}

async function openNewForm(page: Page): Promise<Locator> {
  await page.goto("/account/addresses");
  await page.getByRole("button", { name: account.addresses.add }).click();
  return page.getByRole("form", { name: checkout.address.formTitleNew });
}

async function fillContact(form: Locator, address = "Flat 4, Shanti Apartments") {
  await form.getByLabel(fields.name).fill("Asha Rao");
  await form.getByLabel(fields.phone).fill("9876543210");
  await form.getByLabel(copy.fields.completeAddress).fill(address);
}

const location = (form: Locator) => ({
  pin: form.getByLabel(copy.fields.pincode),
  locality: form.getByLabel(copy.fields.locality),
  city: form.getByLabel(copy.fields.city),
  district: form.getByLabel(copy.fields.district),
  state: form.getByLabel(copy.fields.state),
  address: form.getByLabel(copy.fields.completeAddress),
});

test("the form has the six fields, the note and the manual button, and checks the PIN format", async ({
  page,
  baseURL,
}) => {
  const errors = collectErrors(page);
  await signInAs(page, baseURL!, { role: "user" });
  const requested = await mockPins(page, { "411001": found(pune) });
  const form = await openNewForm(page);
  const f = location(form);

  for (const field of [f.pin, f.locality, f.city, f.district, f.state, f.address]) await expect(field).toBeVisible();
  await expect(form.getByText(copy.pinNote)).toBeVisible();
  const manual = form.getByRole("button", { name: copy.manual });
  await expect(manual).toBeVisible();

  // A short PIN starts no lookup and shows the format message.
  await f.pin.fill("41100");
  await f.pin.blur();
  await expect(form.getByText(copy.pinError)).toBeVisible();
  await page.waitForTimeout(400);
  expect(requested).toEqual([]);
  // A non-digit shows it at once.
  await f.pin.fill("41100a");
  await expect(form.getByText(copy.pinError)).toBeVisible();

  // The button stays visible during and after a lookup.
  await f.pin.fill("411001");
  await expect(f.city).toHaveValue(pune.city);
  await expect(manual).toBeVisible();
  expect(requested).toEqual(["411001"]);

  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await axeViolations(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("one match fills the untouched fields; a corrected city is kept and saved; reopening never looks up again", async ({
  page,
  baseURL,
}) => {
  const user = await signInAs(page, baseURL!, { role: "user" });
  const requested = await mockPins(page, { "411001": found(pune) });
  const form = await openNewForm(page);
  const f = location(form);
  await fillContact(form);

  await f.pin.fill("411001");
  await expect(f.locality).toHaveValue("Shivajinagar");
  await expect(f.city).toHaveValue("Pune City");
  await expect(f.district).toHaveValue("Pune");
  await expect(f.state).toHaveValue("MH");

  // Correct the city: the suggestion was only a suggestion.
  await f.city.fill("Pune");
  await form.getByRole("button", { name: checkout.address.save }).click();
  await expect(page.getByText(account.addresses.saved)).toBeVisible();
  expect(await e2eDb().address.findFirstOrThrow({ where: { userId: user.id } })).toMatchObject({
    locality: "Shivajinagar",
    city: "Pune",
    district: "Pune",
    state: "MH",
    pincode: "411001",
    line1: "Flat 4, Shanti Apartments",
  });

  // Reopen: the saved, corrected address shows, with no lookup run.
  await page.getByRole("button", { name: account.addresses.editLabel("Asha Rao") }).click();
  const edit = page.getByRole("form", { name: checkout.address.formTitleEdit });
  const e = location(edit);
  await expect(e.city).toHaveValue("Pune");
  await expect(e.locality).toHaveValue("Shivajinagar");
  await expect(e.pin).toHaveValue("411001");
  await page.waitForTimeout(800);
  expect(requested).toEqual(["411001"]);
  await expect(edit.getByText(copy.replace.title)).toHaveCount(0);
});

test("several localities offer a list, and an unlisted village can be typed", async ({ page, baseURL }) => {
  const user = await signInAs(page, baseURL!, { role: "user" });
  await mockPins(page, { "411001": found(pune, deccan) });
  const form = await openNewForm(page);
  const f = location(form);
  await fillContact(form);

  await f.pin.fill("411001");
  await expect(f.city).toHaveValue("Pune City");
  // The locality is left for the user; both areas are offered.
  await expect(f.locality).toHaveValue("");
  await expect(form.getByText(copy.chooseLocality)).toBeVisible();
  await expect(form.locator("datalist option")).toHaveCount(2);

  await f.locality.fill("Kharadi Gaon");
  await expect(f.locality).toHaveValue("Kharadi Gaon");
  await form.getByRole("button", { name: checkout.address.save }).click();
  await expect(page.getByText(account.addresses.saved)).toBeVisible();
  expect(await e2eDb().address.findFirstOrThrow({ where: { userId: user.id } })).toMatchObject({
    locality: "Kharadi Gaon",
    city: "Pune City",
  });
});

test("a failed lookup keeps what was typed and a valid PIN still saves", async ({ page, baseURL }) => {
  const user = await signInAs(page, baseURL!, { role: "user" });
  await mockPins(page, {});
  const form = await openNewForm(page);
  const f = location(form);
  await fillContact(form, "12 Palace Road");

  await f.city.fill("Mysuru");
  await f.locality.fill("Vijayanagar");
  await f.state.selectOption({ label: "Karnataka" });
  await f.pin.fill("570001");
  await expect(form.getByText(copy.notFound)).toBeVisible();
  await expect(f.city).toHaveValue("Mysuru");
  await expect(f.locality).toHaveValue("Vijayanagar");
  await expect(f.state).toHaveValue("KA");
  await expect(form.getByRole("button", { name: copy.manual })).toBeVisible();

  await form.getByRole("button", { name: checkout.address.save }).click();
  await expect(page.getByText(account.addresses.saved)).toBeVisible();
  expect(await e2eDb().address.findFirstOrThrow({ where: { userId: user.id } })).toMatchObject({
    city: "Mysuru",
    locality: "Vijayanagar",
    pincode: "570001",
  });
});

test("a lookup that never answers ends in manual entry", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "user" });
  await mockPins(page, { "560001": { delay: 8000, body: found(bengaluru).body } });
  const form = await openNewForm(page);
  const f = location(form);
  await f.pin.fill("560001");
  await expect(form.getByText(copy.looking)).toBeVisible();
  await expect(form.getByText(copy.notFound)).toBeVisible({ timeout: 15_000 });
  await expect(f.city).toHaveValue("");
});

test("a changed PIN after edits asks before replacing, and keeps the complete address", async ({
  page,
  baseURL,
}) => {
  await signInAs(page, baseURL!, { role: "user" });
  await mockPins(page, {
    "411001": found(pune),
    "110001": found(delhi),
    "560001": found(bengaluru),
  });
  const form = await openNewForm(page);
  const f = location(form);
  await fillContact(form, "Flat 4, Shanti Apartments");

  await f.pin.fill("411001");
  await expect(f.city).toHaveValue("Pune City");
  await f.city.fill("Pune");

  // New PIN: ask first.
  await f.pin.fill("110001");
  const prompt = form.getByRole("group", { name: copy.replace.title });
  await expect(prompt).toBeVisible();
  await expect(f.city).toHaveValue("Pune");
  await prompt.getByRole("button", { name: copy.replace.keep }).click();
  await expect(prompt).toHaveCount(0);
  await expect(f.city).toHaveValue("Pune");
  await expect(f.address).toHaveValue("Flat 4, Shanti Apartments");

  // Another PIN: this time take the suggestion.
  await f.pin.fill("560001");
  await expect(prompt).toBeVisible();
  await prompt.getByRole("button", { name: copy.replace.use }).click();
  await expect(prompt).toHaveCount(0);
  await expect(f.city).toHaveValue("Bengaluru");
  await expect(f.state).toHaveValue("KA");
  await expect(f.district).toHaveValue("Bengaluru Urban");
  // The street address is never part of a lookup.
  await expect(f.address).toHaveValue("Flat 4, Shanti Apartments");
  // Scrolled down, the sticky header can sit over a button; axe counts that as a small target.
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(await axeViolations(page)).toEqual([]);
});

test("a late answer for an earlier PIN is ignored, and never overwrites an edit made while waiting", async ({
  page,
  baseURL,
}) => {
  await signInAs(page, baseURL!, { role: "user" });
  await mockPins(page, {
    "411001": { delay: 1500, body: found(pune).body },
    "110001": found(delhi),
  });
  const form = await openNewForm(page);
  const f = location(form);

  // The first PIN is still waiting when the second is typed and answered.
  await f.pin.fill("411001");
  await f.pin.fill("110001");
  await expect(f.city).toHaveValue("New Delhi");
  await page.waitForTimeout(2000);
  await expect(f.city).toHaveValue("New Delhi");
  await expect(f.locality).toHaveValue("Connaught Place");
  await expect(f.state).toHaveValue("DL");
  await expect(form.getByText(copy.replace.title)).toHaveCount(0);
});

test("an edit made while the lookup is running is kept", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "user" });
  await mockPins(page, { "411001": { delay: 1200, body: found(pune).body } });
  const form = await openNewForm(page);
  const f = location(form);

  await f.pin.fill("411001");
  await f.city.fill("My Own Town");
  await expect(f.district).toHaveValue("Pune");
  await expect(f.city).toHaveValue("My Own Town");
  await expect(f.locality).toHaveValue("Shivajinagar");
});

test("Enter Address Manually stops lookups from filling fields", async ({ page, baseURL }) => {
  await signInAs(page, baseURL!, { role: "user" });
  const requested = await mockPins(page, { "411001": found(pune) });
  const form = await openNewForm(page);
  const f = location(form);

  await form.getByRole("button", { name: copy.manual }).click();
  await expect(f.locality).toBeFocused();
  await f.pin.fill("411001");
  await page.waitForTimeout(600);
  await expect(f.city).toHaveValue("");
  await expect(f.locality).toHaveValue("");
  // The button is still there, and the user's own entry is accepted.
  await expect(form.getByRole("button", { name: copy.manual })).toBeVisible();
  await f.city.fill("Pune");
  await expect(f.city).toHaveValue("Pune");
  expect(requested.length).toBeLessThanOrEqual(1);
});
