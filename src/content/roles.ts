// More than one role on one account (A9): the My Profile section, the Add
// another role page, the role form and the "Active profile" switcher. Keep
// user-facing text here so Hindi can be added later.

import type { VerificationStatusValue } from "@/lib/verification";

export const roles = {
  section: {
    eyebrow: "Roles",
    title: "My roles",
    intro:
      "You can hold more than one role, for example a Stockist who also practises as a doctor. Our team reviews each role on its own, and a role unlocks its benefits only once it is approved.",
    primary: "Main role",
    add: "Add Another Role",
    manage: "Manage My Roles",
    open: "Open",
    continue: "Continue This Role",
    resubmit: "Resubmit",
    active: "Active profile",
  },
  status: {
    none: "Not started",
    incomplete: "Incomplete",
    pending: "Pending Review",
    info_required: "Additional Information Required",
    approved: "Verified",
    rejected: "Declined",
  } satisfies Record<VerificationStatusValue, string>,
  page: {
    metaTitle: "My roles",
    title: "My roles",
    intro:
      "Your account, orders, coins, posts and saved items stay as they are. A new role is checked by our team before it unlocks anything.",
    back: "Back to My Profile",
    listTitle: "Roles on this account",
    addTitle: "Add another role",
    addHelp:
      "Choose the role you also hold. You will fill in its professional details, just as you did when you signed up.",
    categoryLabel: "I am also a…",
    choose: "Choose a role",
    addSubmit: "Add This Role",
    noneToAdd: "You already hold every role you can add.",
    added: "Role added. Fill in its details and send it for review.",
    errors: {
      unknownCategory: "Please choose a role from the list.",
      alreadyHeld: "You already hold this role.",
      notAllowed: "This role can't be added.",
      failed: "That didn't save. Please check your connection and try again.",
    },
    benefitsNote:
      "Publishing in Dr. Talk, professional prices and restricted clinical cases each follow the role that is approved.",
  },
  role: {
    metaTitle: "Role details",
    title: (label: string) => `${label}: details for review`,
    intro:
      "Our team reviews this role separately. Only an approved role unlocks its own benefits; your main role is not affected.",
    statusTitle: "Review status",
    pending: "This role is with our team. We will let you know once it is checked.",
    approved: "This role is verified. Its benefits are active, and you can choose it as your active profile.",
    correctionTitle: "Please correct these details",
    reasonTitle: "Why it was declined",
    noReason: "No reason was given. Please contact support.",
    noCorrectionText: "Our team asked for a correction.",
    saved: "Progress saved.",
    submitted: "This role is with our team. We'll let you know once it's checked.",
    resubmitted: "Resubmitted. Our team will look at it again.",
    errors: {
      notFound: "We couldn't find this role.",
      locked: "This role is verified, so it can't be changed here.",
      alreadySubmitted: "This role is already with our team.",
      incomplete: "Please fill in the highlighted fields.",
    },
  },
  switcher: {
    label: "Active profile",
    help: "Your posts and comments show this role.",
    submit: "Switch",
    changed: "Active profile changed.",
    postingAs: (label: string) => `Posting as ${label}`,
    pendingNote: (label: string) =>
      `Your ${label} role is still with our team. You can comment, but you can't start a post under it until it is approved.`,
    failed: "That didn't change. Please try again.",
  },
} as const;

/** The badge colour of each status (a design token variant, not text). */
export const roleStatusBadge = {
  none: "brand",
  incomplete: "orange",
  pending: "orange",
  info_required: "orange",
  approved: "brand",
  rejected: "orange",
} as const;
