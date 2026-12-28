// The email-verification link: the page it lands on and the "Verify your
// email" banner. Keep user-facing text here so Hindi can be added later.

export const emailVerified = {
  banner: {
    label: "Verify your email",
    title: "Verify your email.",
    detail: (email: string) => `We sent a link to ${email}. Open it to confirm your address.`,
    resend: "Resend link",
    sent: (email: string) => `We sent a new link to ${email}. It works for 60 minutes and only once.`,
  },
  resendErrors: {
    tooMany: "Too many requests. Please wait a few minutes and try again.",
    failed: "We couldn't send the link. Please try again in a few minutes.",
    invalidEmail: "Enter a valid email address.",
  },
  page: {
    metaTitle: "Email verification",
    eyebrow: "Email",
    success: {
      title: "Your email is verified",
      lead: "Thank you. Your email address is confirmed.",
      continue: "Continue",
    },
    // A link that was already used (or an address that is already verified),
    // opened where nobody is signed in. It must not say which.
    used: {
      title: "This link has already been used",
      lead: "If you have confirmed your email already, there is nothing more to do. Sign in to continue.",
      signIn: "Sign in",
    },
    expired: {
      title: "This link has expired",
      lead: "Verification links work for 60 minutes. Ask for a new one below.",
    },
    invalid: {
      title: "We couldn't use this link",
      lead: "The link may be incomplete or already replaced by a newer one. Ask for a new one below.",
    },
    pending: {
      title: "Verify your email",
      lead: "Open the link we emailed you, or ask for a new one.",
    },
  },
  // Resend for someone who isn't signed in (the link opened on another device).
  anonymous: {
    emailLabel: "Your email address",
    submit: "Send a new link",
    // Same wording whether or not an account needs it (no account enumeration).
    sent: (email: string) =>
      `If ${email} has an account that still needs verifying, we've sent it a new link. It works for 60 minutes.`,
  },
} as const;
