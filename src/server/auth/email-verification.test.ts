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
import {
  callAuth,
  captureMessages,
  emailedCode,
  freshIp,
  markEmailVerified,
  resetAuthData,
  userTypeIds,
  wrongCode,
} from "../../../tests/setup/auth";
import { otpPolicy } from "./policy";

// Email sign-up is confirmed with a 6-digit code: email + password sign-in
// needs a verified email, a right password on an unverified account emails a
// code, and /email-otp/verify-email with that code verifies and signs in.

let types: Record<string, number>;
let sent: Message[];

const email = "new.member@example.com";
const password = "Tulsi-leaf-tea-5";
const identifier = `email-verification-otp-${email}`;

beforeEach(async () => {
  await resetAuthData(db);
  types = await userTypeIds(db);
  sent = captureMessages();
  await callAuth("/sign-up/email", {
    name: "New Member",
    email,
    password,
    userTypeId: types.customer,
    termsAccepted: true,
  });
  // Sign-up sends only the welcome email, never a code.
  expect(() => emailedCode(sent, email)).toThrow();
  sent.length = 0;
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await db.$disconnect();
});

const signIn = (pw = password, ip?: string) =>
  callAuth("/sign-in/email", { email, password: pw }, { ip });
const verify = (otp: string) =>
  callAuth("/email-otp/verify-email", { email, otp });

/** Signs in with the right password and returns the code it emailed. */
async function requestCode(): Promise<string> {
  const reply = await signIn();
  expect(reply.status).toBe(403);
  expect(reply.body.code).toBe("EMAIL_NOT_VERIFIED");
  return emailedCode(sent, email);
}

describe("sign-up email code", () => {
  it("is only sent after the right password, then verifies and signs in", async () => {
    const wrong = await signIn("Not-the-password-1");
    expect(wrong.status).toBe(401);
    expect(sent).toHaveLength(0);

    const before = Date.now();
    const code = await requestCode();
    expect(code).toMatch(/^\d{6}$/);
    const mail = sent.at(-1);
    expect(mail?.channel === "email" && mail.text).toContain(code);
    const row = await db.verification.findFirstOrThrow({ where: { identifier } });
    const lifetime = row.expiresAt.getTime() - before;
    expect(lifetime).toBeGreaterThan(otpPolicy.expiresInSeconds * 1000 - 5000);
    expect(lifetime).toBeLessThanOrEqual(otpPolicy.expiresInSeconds * 1000 + 1000);

    const reply = await verify(code);
    expect(reply.status).toBe(200);
    expect(reply.body.user.name).toBe("New Member");
    expect(reply.sessionCookie).not.toBeNull();
    expect((await db.user.findUniqueOrThrow({ where: { email } })).emailVerified).toBe(true);

    // From now on the password alone signs in, and no more codes are sent.
    sent.length = 0;
    const again = await signIn();
    expect(again.status).toBe(200);
    expect(again.sessionCookie).not.toBeNull();
    expect(sent).toHaveLength(0);
  });

  it("refuses a wrong code, and after 5 wrong tries even the right one", async () => {
    const code = await requestCode();
    for (let attempt = 1; attempt <= otpPolicy.allowedAttempts; attempt++) {
      const reply = await verify(wrongCode(code));
      expect(reply.status, `attempt ${attempt}`).toBe(400);
      expect(reply.body.code).toBe("INVALID_OTP");
      expect(reply.sessionCookie).toBeNull();
    }
    const locked = await verify(code);
    expect(locked.status).toBe(403);
    expect(locked.body.code).toBe("TOO_MANY_ATTEMPTS");
    expect((await db.user.findUniqueOrThrow({ where: { email } })).emailVerified).toBe(false);

    // Signing in again sends a new code that works.
    const fresh = await requestCode();
    expect((await verify(fresh)).status).toBe(200);
  });

  it("refuses an expired code", async () => {
    const code = await requestCode();
    await db.verification.updateMany({
      where: { identifier },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const reply = await verify(code);
    expect(reply.status).toBe(400);
    expect(reply.body.code).toBe("OTP_EXPIRED");
    expect(reply.sessionCookie).toBeNull();
  });

  it("only the latest code works after a resend", async () => {
    const first = await requestCode();
    let second = await requestCode();
    while (second === first) second = await requestCode();
    expect((await verify(first)).status).toBe(400);
    expect((await verify(second)).status).toBe(200);
  });

  it("sends at most 3 codes per address per 10 minutes", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (let send = 0; send < 3; send++) await requestCode();
    const last = emailedCode(sent, email);
    const reply = await signIn(password, freshIp());
    expect(reply.status).toBe(403);
    expect(sent).toHaveLength(3);
    // The last code sent still works.
    expect((await verify(last)).status).toBe(200);
  });

  it("refuses badly formed codes and unknown keys", async () => {
    await requestCode();
    for (const otp of ["12345", "1234567", "abcdef", ""]) {
      const reply = await verify(otp);
      expect(reply.status).toBe(400);
      expect(reply.body.code).toBe("INVALID_INPUT");
    }
    const extra = await callAuth("/email-otp/verify-email", {
      email,
      otp: "123456",
      role: "admin",
    });
    expect(extra.status).toBe(400);
    expect(extra.body.code).toBe("INVALID_INPUT");
  });

  it("refuses a code for an admin account", async () => {
    await db.user.update({
      where: { email },
      data: { role: "admin", adminRole: "super" },
    });
    const code = await requestCode();
    const reply = await verify(code);
    expect(reply.status).toBe(400);
    expect(reply.body.code).toBe("INVALID_OTP");
    expect(reply.sessionCookie).toBeNull();
  });
});

describe("email codes can't be used any other way", () => {
  it("blocks the plugin's other routes", async () => {
    await markEmailVerified(db, email);
    for (const [path, body] of [
      ["/email-otp/send-verification-otp", { email, type: "sign-in" }],
      ["/email-otp/send-verification-otp", { email, type: "email-verification" }],
      ["/sign-in/email-otp", { email, otp: "123456" }],
      ["/email-otp/check-verification-otp", { email, type: "sign-in", otp: "123456" }],
      ["/email-otp/request-password-reset", { email }],
      ["/forget-password/email-otp", { email }],
      ["/email-otp/reset-password", { email, otp: "123456", password: "New-pass-word-9" }],
      ["/email-otp/request-email-change", { newEmail: "other@example.com" }],
      ["/email-otp/change-email", { newEmail: "other@example.com", otp: "123456" }],
    ] as const) {
      const reply = await callAuth(path, body);
      expect(reply.status, path).toBe(404);
      expect(reply.sessionCookie, path).toBeNull();
    }
    expect(sent).toHaveLength(0);
  });
});
