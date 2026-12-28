import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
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
} from "./policy";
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
    // Sign-in never waits for the email: a member signs in and browses, and
    // the verification link (below) is confirmed whenever they open it. The
    // verified flag is only a flag; it grants no role, price or privilege.
    requireEmailVerification: false,
    onExistingUserSignUp: ({ user }) => sendExistingAccountEmail(user),
    sendResetPassword: ({ user, url }) => sendPasswordResetEmail(user, url),
    resetPasswordTokenExpiresIn: passwordResetLinkSeconds,
    revokeSessionsOnPasswordReset: true,
  },
  emailVerification: {
    // One email with a single link, sent when an email account is created
    // and again on "Resend link" (rate-limited in the policy plugin). The
    // link is a signed token that expires; opening it marks the email
    // verified and signs the member in, also on another device. A second
    // click changes nothing and signs nobody in. A mail problem never breaks
    // sign-up: the sender logs it and the member can resend.
    sendVerificationEmail: async ({ user, url }) => {
      await sendVerificationEmail(user, url).catch((error: unknown) => {
        console.error("verification email not sent.", error);
      });
    },
    expiresIn: emailVerificationLinkSeconds,
    sendOnSignUp: true,
    sendOnSignIn: false,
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
