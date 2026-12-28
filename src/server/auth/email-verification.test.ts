import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { Message } from "@/server/notify";
import { db } from "@/server/db";
import { authEnv } from "@/server/env";
import {
  callAuth,
  captureMessages,
  freshIp,
  resetAuthData,
  userTypeIds,
} from "../../../tests/setup/auth";
import { verificationToken } from "../../../tests/setup/verification-token";
import { emailVerifiedPath } from "@/lib/auth-routes";
import { emailVerificationLinkSeconds, rateLimitRules } from "./policy";

// Email verification is a link, never a code: sign-up sends one email with a
// signed, expiring link and signs the member in; nothing waits for the link.
// Opening it verifies the email (and signs in on the device that opened it);
// opening it again changes nothing. Resend is rate-limited and says the same
// whether or not an account needs it.

let sent: Message[];

const email = "new.member@example.com";
const password = "Tulsi-leaf-tea-5";
const secret = authEnv().BETTER_AUTH_SECRET;

const signUpBody = {
  name: "New Member",
  email,
  password,
  termsAccepted: true,
};

beforeEach(async () => {
  await resetAuthData(db);
  sent = captureMessages();
  const types = await userTypeIds(db);
  const reply = await callAuth("/sign-up/email", { ...signUpBody, userTypeId: types.customer });
  expect(reply.status).toBe(200);
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await db.$disconnect();
});

const emails = (to = email) =>
  sent.filter((message) => message.channel === "email" && message.to === to);

/** The link in the latest verification email to `to`. */
function emailedLink(to = email): URL {
  const mail = emails(to).findLast(
    (message) => message.channel === "email" && /verify/i.test(message.subject),
  );
  const link = mail?.channel === "email" ? /https?:\/\/\S+/.exec(mail.text)?.[0] : undefined;
  if (!link) throw new Error(`No verification link was emailed to ${to}`);
  return new URL(link);
}

/** Opens a link the way a browser does: GET, no cookies unless given. */
const open = (url: URL, options: { ip?: string; cookie?: string } = {}) =>
  callAuth(`${url.pathname.replace("/api/auth", "")}${url.search}`, null, {
    method: "GET",
    ...options,
  });

const redirectOf = (reply: { headers: Headers }) => reply.headers.get("location") ?? "";
const verified = async () =>
  (await db.user.findUniqueOrThrow({ where: { email } })).emailVerified;

describe("sign-up", () => {
  it("emails one verification link and signs the member in without waiting", async () => {
    const mails = emails().filter(
      (message) => message.channel === "email" && /verify/i.test(message.subject),
    );
    expect(mails).toHaveLength(1);
    // No code anywhere: the subject and body carry a link only.
    const [mail] = mails;
    expect(mail?.channel === "email" && mail.subject).not.toMatch(/\d{6}/);
    const link = emailedLink();
    expect(link.pathname).toBe("/api/auth/verify-email");
    expect(link.searchParams.get("callbackURL")).toBe("/email-verified");
    expect(await verified()).toBe(false);

    // Right away the password signs in: no 6-digit code, no lock-out.
    sent.length = 0;
    const signIn = await callAuth("/sign-in/email", { email, password });
    expect(signIn.status).toBe(200);
    expect(signIn.sessionCookie).not.toBeNull();
    expect(sent).toHaveLength(0);
    expect(await verified()).toBe(false);
  });

  it("keeps the page the member came from in the link's callback", async () => {
    const other = "second.member@example.com";
    const types = await userTypeIds(db);
    await callAuth("/sign-up/email", {
      ...signUpBody,
      email: other,
      userTypeId: types.customer,
      callbackURL: emailVerifiedPath("/talk?tab=all"),
    });
    expect(emailedLink(other).searchParams.get("callbackURL")).toBe(
      "/email-verified?next=%2Ftalk%3Ftab%3Dall",
    );
  });

  it("refuses a callback that leaves the site", async () => {
    const types = await userTypeIds(db);
    for (const callbackURL of [
      "https://evil.example/x",
      "//evil.example/x",
      "/\\evil.example",
      "javascript:alert(1)",
    ]) {
      const reply = await callAuth("/sign-up/email", {
        ...signUpBody,
        email: "other.person@example.com",
        userTypeId: types.customer,
        callbackURL,
      });
      expect(reply.status, callbackURL).toBe(400);
      expect(reply.body.code).toBe("INVALID_INPUT");
    }
    expect(await db.user.count({ where: { email: "other.person@example.com" } })).toBe(0);
  });

  it("no longer has the email-code routes", async () => {
    for (const path of [
      "/email-otp/verify-email",
      "/email-otp/send-verification-otp",
      "/sign-in/email-otp",
    ]) {
      const reply = await callAuth(path, { email, otp: "123456", type: "sign-in" });
      expect(reply.status, path).toBe(404);
      expect(reply.sessionCookie, path).toBeNull();
    }
  });
});

describe("the link", () => {
  it("verifies the email and signs in on whichever device opens it", async () => {
    const reply = await open(emailedLink());
    expect(reply.status).toBe(302);
    expect(redirectOf(reply)).toBe("/email-verified");
    expect(reply.sessionCookie).not.toBeNull();
    expect(await verified()).toBe(true);

    // The session works.
    const session = await callAuth("/get-session", null, {
      method: "GET",
      cookie: reply.cookies,
    });
    expect(session.body.user.email).toBe(email);
    expect(session.body.user.emailVerified).toBe(true);
  });

  it("grants nothing beyond the verified flag", async () => {
    const before = await db.user.findUniqueOrThrow({ where: { email } });
    await open(emailedLink());
    const after = await db.user.findUniqueOrThrow({ where: { email } });
    expect(after.emailVerified).toBe(true);
    expect({
      role: after.role,
      adminRole: after.adminRole,
      userTypeId: after.userTypeId,
      verificationStatus: after.verificationStatus,
      phoneNumberVerified: after.phoneNumberVerified,
    }).toEqual({
      role: before.role,
      adminRole: before.adminRole,
      userTypeId: before.userTypeId,
      verificationStatus: before.verificationStatus,
      phoneNumberVerified: before.phoneNumberVerified,
    });
  });

  it("works once: opening it again changes nothing and signs nobody in", async () => {
    const link = emailedLink();
    expect((await open(link)).sessionCookie).not.toBeNull();
    const again = await open(link);
    expect(again.status).toBe(302);
    expect(redirectOf(again)).toBe("/email-verified");
    expect(again.sessionCookie).toBeNull();
    expect(await verified()).toBe(true);
  });

  it("says when a link has expired, and verifies nothing", async () => {
    const link = emailedLink();
    link.searchParams.set("token", verificationToken(email, secret, -60));
    const reply = await open(link);
    expect(reply.status).toBe(302);
    expect(redirectOf(reply)).toMatch(/^\/email-verified\?error=TOKEN_EXPIRED/);
    expect(reply.sessionCookie).toBeNull();
    expect(await verified()).toBe(false);
  });

  it("says when a link is forged or damaged", async () => {
    const link = emailedLink();
    const forged = new URL(link);
    forged.searchParams.set("token", verificationToken(email, "not-the-secret-0123456789abcdefghij"));
    const damaged = new URL(link);
    damaged.searchParams.set("token", "not-a-token");
    for (const url of [forged, damaged]) {
      const reply = await open(url);
      expect(redirectOf(reply)).toMatch(/^\/email-verified\?error=INVALID_TOKEN/);
      expect(reply.sessionCookie).toBeNull();
    }
    expect(await verified()).toBe(false);
  });

  it("lasts as long as the policy says", async () => {
    const link = emailedLink();
    const payload = JSON.parse(
      Buffer.from(link.searchParams.get("token")!.split(".")[1]!, "base64url").toString(),
    ) as { iat: number; exp: number };
    expect(payload.exp - payload.iat).toBe(emailVerificationLinkSeconds);
  });

  it("never redirects off the site", async () => {
    const link = emailedLink();
    for (const callbackURL of ["https://evil.example/x", "//evil.example/x"]) {
      const bad = new URL(link);
      bad.searchParams.set("callbackURL", callbackURL);
      const reply = await open(bad);
      expect(reply.status, callbackURL).toBe(400);
      expect(reply.sessionCookie).toBeNull();
    }
    expect(await verified()).toBe(false);
  });

  it("limits how often one IP can open links", async () => {
    const ip = freshIp();
    const bad = new URL(emailedLink());
    bad.searchParams.set("token", "not-a-token");
    let blocked = 0;
    for (let attempt = 0; attempt < rateLimitRules.verifyLinkPerIp.max + 2; attempt++) {
      if ((await open(bad, { ip })).status === 429) blocked++;
    }
    expect(blocked).toBe(2);
  });
});

describe("resend", () => {
  const resend = (to: string, options: { ip?: string; cookie?: string } = {}) =>
    callAuth("/send-verification-email", { email: to }, options);

  it("sends a fresh link to an account that still needs one", async () => {
    sent.length = 0;
    const reply = await resend(email);
    expect(reply.status).toBe(200);
    expect(emails()).toHaveLength(1);
    expect(emailedLink().searchParams.get("callbackURL")).toBe("/email-verified");
  });

  it("replies the same for unknown and already-verified addresses, and sends nothing", async () => {
    const known = await resend(email);
    sent.length = 0;
    await db.user.update({ where: { email }, data: { emailVerified: true } });
    const done = await resend(email);
    const unknown = await resend("nobody.here@example.com");
    expect(done.status).toBe(known.status);
    expect(unknown.status).toBe(known.status);
    expect(done.body).toEqual(known.body);
    expect(unknown.body).toEqual(known.body);
    expect(sent).toHaveLength(0);
  });

  it("sends at most 3 per address per 10 minutes", async () => {
    sent.length = 0;
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 4; attempt++) {
      statuses.push((await resend(email, { ip: freshIp() })).status);
    }
    expect(statuses).toEqual([200, 200, 200, 429]);
    expect(emails()).toHaveLength(3);
  });

  // Better Auth takes at least 500 ms per unknown address (so timing doesn't
  // reveal accounts), which makes this loop slow.
  it("limits one IP across addresses", { timeout: 30_000 }, async () => {
    const ip = freshIp();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < rateLimitRules.messageSendPerIp.max + 1; attempt++) {
      statuses.push((await resend(`person.${attempt}@example.com`, { ip })).status);
    }
    expect(statuses.at(-1)).toBe(429);
    expect(statuses.slice(0, -1).every((status) => status === 200)).toBe(true);
  });

  it("refuses a callback that leaves the site, and unknown keys", async () => {
    const off = await callAuth("/send-verification-email", {
      email,
      callbackURL: "https://evil.example/x",
    });
    expect(off.status).toBe(400);
    const extra = await callAuth("/send-verification-email", { email, role: "admin" });
    expect(extra.status).toBe(400);
  });

  it("works for a signed-in member, and refuses once verified", async () => {
    const signIn = await callAuth("/sign-in/email", { email, password });
    sent.length = 0;
    const reply = await resend(email, { cookie: signIn.cookies });
    expect(reply.status).toBe(200);
    expect(emails()).toHaveLength(1);

    await open(emailedLink());
    const fresh = await callAuth("/sign-in/email", { email, password });
    const done = await resend(email, { cookie: fresh.cookies });
    expect(done.status).toBe(400);
  });
});
