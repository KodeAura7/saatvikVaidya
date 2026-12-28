// Auth policy numbers from docs/PLAN.md and docs/CHUNKS.md (A5), in one
// place. No "server-only" here: `pnpm admin:create` uses these too.

export const otpPolicy = {
  length: 6,
  expiresInSeconds: 5 * 60,
  /** Wrong codes allowed per OTP before it is thrown away. */
  allowedAttempts: 5,
} as const;

export const passwordPolicy = {
  minLength: 8,
  maxLength: 128,
  /** The admin account needs a longer password. */
  adminMinLength: 12,
} as const;

/** How long an email-verification link works. */
export const emailVerificationLinkSeconds = 60 * 60;

/** How long an email password-reset link works. */
export const passwordResetLinkSeconds = 60 * 60;

export interface RateLimitRule {
  /** Prefix of the counter key, e.g. "otp-send:phone". */
  name: string;
  windowSeconds: number;
  max: number;
}

export const rateLimitRules = {
  /** OTP (and reset) messages to one phone number: 3 per 10 minutes. */
  otpSendPerPhone: { name: "otp-send:phone", windowSeconds: 10 * 60, max: 3 },
  /** Reset emails to one address: 3 per 10 minutes, like phones. */
  emailSendPerAddress: {
    name: "email-send:address",
    windowSeconds: 10 * 60,
    max: 3,
  },
  /** SMS and email sends from one IP: 10 per hour. */
  messageSendPerIp: { name: "send:ip", windowSeconds: 60 * 60, max: 10 },
  /**
   * Sign-in and other credential checks (sign-up, OTP verify, password
   * reset) from one IP: 10 per 15 minutes.
   */
  signInPerIp: { name: "sign-in:ip", windowSeconds: 15 * 60, max: 10 },
  /** Opening email-verification links from one IP: 20 per 15 minutes (own bucket, so it never uses up sign-in tries). */
  verifyLinkPerIp: { name: "verify-link:ip", windowSeconds: 15 * 60, max: 20 },
  /** Professional document uploads by one account: 20 per hour. */
  documentUploadPerUser: {
    name: "document-upload:user",
    windowSeconds: 60 * 60,
    max: 20,
  },
  /** New guest carts (each sets a cookie and a database row) from one IP: 30 per hour. */
  guestCartPerIp: { name: "guest-cart:ip", windowSeconds: 60 * 60, max: 30 },
  /** Orders placed by one account: 20 per hour. */
  orderPlacePerUser: { name: "order-place:user", windowSeconds: 60 * 60, max: 20 },
  /** Track Order lookups from one IP: 10 per 15 minutes. */
  trackOrderPerIp: { name: "track-order:ip", windowSeconds: 15 * 60, max: 10 },
  /**
   * Lookups of one order number, from anywhere: 10 per hour, so nobody can
   * guess the phone or email for a known number.
   */
  trackOrderPerNumber: { name: "track-order:number", windowSeconds: 60 * 60, max: 10 },
  /** Wrong-password guesses on "change password": 5 per 15 minutes per account. */
  passwordChangePerUser: { name: "password-change:user", windowSeconds: 15 * 60, max: 5 },
  /** "Send test email" button: 5 per 15 minutes per account. */
  testEmailPerUser: { name: "test-email:user", windowSeconds: 15 * 60, max: 5 },
  /** Build Your Brand logo uploads by one account: 20 per hour (P2.1). */
  brandLogoUploadPerUser: { name: "brand-logo-upload:user", windowSeconds: 60 * 60, max: 20 },
  /** Label proof uploads by one admin: 60 per hour (P2.2). */
  brandProofUploadPerAdmin: { name: "brand-proof-upload:user", windowSeconds: 60 * 60, max: 60 },
  /** Other Dr. Talk writes (pins, hiding, deleting) by one account: 60 per hour. */
  threadWritePerUser: { name: "thread-write:user", windowSeconds: 60 * 60, max: 60 },
  /** New Dr. Talk threads (with their image uploads) by one account: 20 per hour. */
  threadCreatePerUser: { name: "thread-create:user", windowSeconds: 60 * 60, max: 20 },
  /** Tag searches and suggestions while writing a post, by one account: 300 per 10 minutes. */
  tagSearchPerUser: { name: "tag-search:user", windowSeconds: 10 * 60, max: 300 },
  /** PIN code lookups for the address form, by one IP: 60 per 10 minutes. */
  pinLookupPerIp: { name: "pin-lookup:ip", windowSeconds: 10 * 60, max: 60 },
  /** Dr. Talk replies by one account: 40 per hour. */
  threadReplyPerUser: { name: "thread-reply:user", windowSeconds: 60 * 60, max: 40 },
  /** Reports of threads or replies by one account: 20 per hour. */
  threadReportPerUser: { name: "thread-report:user", windowSeconds: 60 * 60, max: 20 },
  /** Likes, saves and poll votes by one account: 120 per hour. */
  threadReactPerUser: { name: "thread-react:user", windowSeconds: 60 * 60, max: 120 },
  /** Follows and unfollows by one account (each new follow notifies a doctor): 30 per hour. */
  threadFollowPerUser: { name: "thread-follow:user", windowSeconds: 60 * 60, max: 30 },
  /**
   * Link-preview fetches (the server visits a member's link) by one account:
   * 10 per hour. Past it a link is still posted, just without a preview.
   */
  linkPreviewPerUser: { name: "link-preview:user", windowSeconds: 60 * 60, max: 10 },
  /** Ebook downloads by one account: 20 per hour. */
  ebookDownloadPerUser: { name: "ebook-download:user", windowSeconds: 60 * 60, max: 20 },
  /** Browser error reports from one IP: 30 per 10 minutes (Phase 4). */
  errorReportPerIp: { name: "error-report:ip", windowSeconds: 10 * 60, max: 30 },
  /** Browser error reports from one signed-in account: 60 per hour. */
  errorReportPerUser: { name: "error-report:user", windowSeconds: 60 * 60, max: 60 },
  /** Brand-new error groups from the browser endpoint, all visitors: 200 per hour. */
  errorNewGroupsPerHour: { name: "error-report:new-groups", windowSeconds: 60 * 60, max: 200 },
  /** "New error" emails to admins, all errors together: 10 per hour. */
  errorEmailsPerHour: { name: "error-email:all", windowSeconds: 60 * 60, max: 10 },
  /** "Report a problem" from one IP: 5 per hour. */
  bugReportPerIp: { name: "bug-report:ip", windowSeconds: 60 * 60, max: 5 },
  /** "Report a problem" from one signed-in account: 10 per day. */
  bugReportPerUser: { name: "bug-report:user", windowSeconds: 24 * 60 * 60, max: 10 },
  /** Guest reports from everyone together: 60 per hour, so a flood can't bury real ones. */
  bugReportGuestsPerHour: { name: "bug-report:guests", windowSeconds: 60 * 60, max: 60 },
  /** Confirmation codes for one order prepared by staff: 3 per 10 minutes, like sign-in codes. */
  assistedCodePerOrder: { name: "assisted-code:order", windowSeconds: 10 * 60, max: 3 },
  /** Link messages for one order prepared by staff: 5 per hour. */
  assistedLinkPerOrder: { name: "assisted-link:order", windowSeconds: 60 * 60, max: 5 },
} as const satisfies Record<string, RateLimitRule>;
