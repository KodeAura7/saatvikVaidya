import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins/email-otp";
import { phoneNumber } from "better-auth/plugins/phone-number";
import { twoFactor } from "better-auth/plugins/two-factor";
import { site } from "@/content/site";
import { cartMergePlugin } from "@/server/cart/merge";
import { authCookiePrefix } from "@/lib/auth-routes";
import { isIndianE164 } from "@/lib/phone";
import { db } from "@/server/db";
import { authEnv } from "@/server/env";
import {
  sendExistingAccountEmail,
  sendOtpEmail,
  sendOtpSms,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendWelcomeEmail,
} from "@/server/notify/auth";
import { placeholderEmailFor } from "./placeholder-email";
import {
  emailVerificationLinkSeconds,
  otpPolicy,
  passwordPolicy,
  passwordResetLinkSeconds,
  rateLimitRules,
} from "./policy";
import { hitRateLimit } from "./rate-limit";
import { policyPlugin } from "./policy-plugin";
import { prepareNewUser, userAdditionalFields } from "./user-fields";

const env = authEnv();

/**
 * The Better Auth server. HTTP routes are at /api/auth/*; server code uses
 * `auth.api.*` or the helpers in ./session.ts. Our extra rules (validation,
 * rate limits, generic errors) are in ./policy-plugin.ts.
 */
export const auth = betterAuth({
  appName: site.name,
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "mysql", transaction: true }),
  telemetry: { enabled: false },
  user: { additionalFields: userAdditionalFields },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: passwordPolicy.minLength,
    maxPasswordLength: passwordPolicy.maxLength,
    // Sign-up never signs in. That way its reply is the same whether or not
    // the email already has an account (the UI signs in next).
    autoSignIn: false,
    // Email + password sign-in needs a verified email. A right password on an
    // unverified account emails a 6-digit code (sendOnSignIn below) and
    // replies EMAIL_NOT_VERIFIED; the code, sent to /email-otp/verify-email,
    // verifies the email and signs in. New sign-ups go through this too.
    requireEmailVerification: true,
    onExistingUserSignUp: ({ user }) => sendExistingAccountEmail(user),
    sendResetPassword: ({ user, url }) => sendPasswordResetEmail(user, url),
    resetPasswordTokenExpiresIn: passwordResetLinkSeconds,
    revokeSessionsOnPasswordReset: true,
  },
  emailVerification: {
    // From a password sign-in: a code (the user is waiting in the sign-in
    // window). From /account ("Verify my email"): a link back to it.
    sendVerificationEmail: ({ user, url }, request) =>
      isSignInRequest(request)
        ? sendSignUpCode(user.email)
        : sendVerificationEmail(user, url),
    expiresIn: emailVerificationLinkSeconds,
    // Only the sign-in sends; sign-up's reply must look the same for new and
    // existing emails, so the UI signs in next and that sends the code.
    sendOnSignUp: false,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
  },
  databaseHooks: {
    user: {
      create: {
        before: (user, ctx) => prepareNewUser(user, ctx?.body),
        // A welcome email (email sign-ups only). A mail problem never
        // breaks sign-up: the sender logs it instead.
        after: async (user) => {
          await sendWelcomeEmail(user).catch((error: unknown) => {
            console.error("sign-up: welcome email not sent.", error);
          });
        },
      },
    },
  },
  plugins: [
    // Email verification codes (see requireEmailVerification). Only
    // /email-otp/verify-email is open; the policy plugin blocks the plugin's
    // other routes, so codes can't sign in or reset a password, and they are
    // only made by sendSignUpCode() after a right password.
    emailOTP({
      otpLength: otpPolicy.length,
      expiresIn: otpPolicy.expiresInSeconds,
      allowedAttempts: otpPolicy.allowedAttempts,
      disableSignUp: true,
      // Stored like phone codes (short-lived, few attempts); the e2e tests
      // read them from the Verification table.
      storeOTP: "plain",
      sendVerificationOTP: ({ email, otp }) => sendOtpEmail(email, otp),
    }),
    // Phone codes: kept working on the server for later, but not offered in
    // the sign-in modal while SMS only reaches the server log.
    phoneNumber({
      otpLength: otpPolicy.length,
      expiresIn: otpPolicy.expiresInSeconds,
      allowedAttempts: otpPolicy.allowedAttempts,
      phoneNumberValidator: isIndianE164,
      sendOTP: ({ phoneNumber, code }) =>
        sendOtpSms(phoneNumber, code, "sign-in"),
      sendPasswordResetOTP: ({ phoneNumber, code }) =>
        sendOtpSms(phoneNumber, code, "password-reset"),
      // A verified OTP for a new number creates the account (the policy
      // plugin makes sure the registration fields are there first).
      signUpOnVerification: {
        getTempEmail: placeholderEmailFor,
        getTempName: (phone) => phone,
      },
    }),
    // Authenticator-app codes (TOTP) with backup codes. Admins must have it
    // (see requireAdmin() in ./session.ts). Email/SMS codes stay off: the
    // second factor must not depend on the same inbox or phone.
    twoFactor({
      issuer: site.name,
      totpOptions: { digits: 6, period: 30 },
      backupCodeOptions: { amount: 8, length: 10 },
    }),
    policyPlugin(),
    // Moves a guest cart into the account at sign-in.
    cartMergePlugin(),
    // Lets server actions set auth cookies. Must stay last.
    nextCookies(),
  ],
  // The limits that matter are in the policy plugin (stored in the
  // database, per phone/email and per IP), so Better Auth's own in-memory
  // limiter is off.
  rateLimit: { enabled: false },
  advanced: {
    cookiePrefix: authCookiePrefix,
    ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
  },
});

export type Auth = typeof auth;

/** True when Better Auth calls us from the email + password sign-in route. */
function isSignInRequest(request: Request | undefined): boolean {
  if (!request) return false;
  try {
    return new URL(request.url).pathname.endsWith("/sign-in/email");
  } catch {
    return false;
  }
}

/**
 * Makes a fresh email-verification code and emails it. At most 3 per address
 * per 10 minutes, like other emails. Over that nothing is sent (Better Auth
 * only logs errors from here, so sign-in still replies EMAIL_NOT_VERIFIED);
 * the last code keeps working until it expires.
 */
async function sendSignUpCode(email: string): Promise<void> {
  const limit = await hitRateLimit(rateLimitRules.emailSendPerAddress, email);
  if (!limit.allowed) {
    console.warn("[auth] sign-up code not sent: too many for this address.");
    return;
  }
  // Stored where and how the email-otp plugin looks for it (storeOTP
  // "plain": "<code>:<wrong tries>"), replacing any older code.
  const otp = randomInt(0, 10 ** otpPolicy.length)
    .toString()
    .padStart(otpPolicy.length, "0");
  const identifier = `email-verification-otp-${email.toLowerCase()}`;
  await db.$transaction([
    db.verification.deleteMany({ where: { identifier } }),
    db.verification.create({
      data: {
        id: randomUUID(),
        identifier,
        value: `${otp}:0`,
        expiresAt: new Date(Date.now() + otpPolicy.expiresInSeconds * 1000),
      },
    }),
  ]);
  await sendOtpEmail(email, otp);
}
