// Step 2, the professional profile (docs/SPEC_REGISTRATION_DR_TALK.md): the
// offer, the page at /account/professional and every form field. Keep
// user-facing text here so Hindi can be added later.

import type { ProfileKind } from "@/lib/categories";

type FieldCopy = { label: string; help?: string };

export const profile = {
  offer: {
    heading: (coins: string) => `Complete Your Profile & Earn ${coins} Saatvik Coins!`,
    headingNoCoins: "Complete Your Profile",
    text: "Get verified to unlock professional benefits, personalised recommendations and exclusive pricing.",
    complete: "Complete My Profile",
    later: "Do It Later",
  },

  page: {
    metaTitle: "Professional profile",
    eyebrow: "Step 2",
    title: "Your professional profile",
    intro:
      "Only the details that apply to you. Your progress is saved, so you can finish later from My Profile.",
    back: "Back to My Profile",
    reuseTitle: "From your sign-up",
    reuseNote: "These are already saved. You don't need to enter them again.",
    name: "Name",
    mobile: "Mobile / WhatsApp Number",
    email: "Email Address",
    category: "I am a…",
    detailsTitle: "Details for review",
    optionalTitle: "Additional details (optional)",
    save: "Save Progress",
    saving: "Saving…",
    saved: "Progress saved.",
    submit: "Submit for Review",
    resubmit: "Resubmit",
    submitting: "Submitting…",
    submitted: "Your profile is with our team. We'll let you know once it's checked.",
    submittedCoins: (coins: string) =>
      `Your profile is with our team. ${coins} Saatvik Coins were added to your account.`,
    resubmitted: "Resubmitted. Our team will look at it again.",
    optional: "Optional",
    correct: "Please correct this",
    fixTitle: "Items to correct",
    locked: "Your profile is verified, so it can't be edited here. Call us if anything changes.",
    withTeam: "Your profile is with our team. You can still add or fix details; they will see the latest.",
    declinedTitle: "Your profile was declined",
    support: "Contact support",
    continueDraft: "Continue My Profile",
    errors: {
      incomplete: "Please fill in the highlighted fields.",
      documents: "Please upload the documents listed below.",
      phone: "Please add a phone number below.",
      locked: "Your profile is verified, so it can't be changed.",
      noProfile: "Your account type doesn't have a professional profile.",
      alreadySubmitted: "Your profile is already with our team.",
      signedOut: "Your session has ended. Please sign in again.",
      failed: "That didn't save. Please check your connection and try again.",
    },
    documentsTitle: "Supporting documents",
    status: "Status",
  },

  /** Wording used on /account for the Step 2 shortcut. */
  account: {
    cardTitle: "Professional profile",
    open: "Open my profile",
    continue: "Continue My Profile",
    resubmit: "Resubmit",
    view: "View my profile",
    offer: (coins: string) => `Earn ${coins} Saatvik Coins by completing it.`,
  },

  fields: {
    qualification: { label: "Qualification", help: "For example BAMS, MD (Ayurveda) or BNYS." },
    registrationBody: { label: "Council or board", help: "The council or state board you are registered with." },
    registrationNumber: { label: "Registration number" },
    organisation: { label: "Organisation or college" },
    designation: { label: "Designation" },
    field: { label: "Field" },
    contactName: { label: "Authorised contact" },
    speciality: { label: "Speciality" },
    college: { label: "College" },
    graduationYear: { label: "Graduation year" },
    experienceYears: { label: "Years of experience" },
    clinic: { label: "Clinic or hospital" },
    practiceType: { label: "Type of practice" },
    expectedGraduationYear: { label: "Expected graduation year" },
    interests: { label: "Areas of interest" },
    centre: { label: "Associated centre" },
    workplace: { label: "Workplace" },
    territory: { label: "Territory" },
    productCategories: { label: "Product categories" },
    centreType: { label: "Type of centre" },
    doctorsCount: { label: "Number of doctors" },
    bedsCount: { label: "Number of beds" },
    gstNumber: { label: "GST number, if applicable" },
    officialEmail: { label: "Official email" },
    coursesOffered: { label: "Courses offered" },
    campusAddress: { label: "Campus address" },
    address: { label: "Complete Address", help: "House or building number and street." },
    addressPin: { label: "PIN Code" },
    addressLocality: { label: "Locality / Area / Village" },
    addressCity: { label: "City / Town" },
    addressDistrict: { label: "District" },
    addressState: { label: "State" },
    brandsHandled: { label: "Brands handled" },
    licenceNumber: { label: "Licence number, if applicable" },
    relevantDetails: { label: "Anything else we should know" },
  } satisfies Record<string, FieldCopy>,

  /** Wording that differs by kind for the same field. */
  overrides: {
    student: {
      qualification: { label: "Course", help: "For example BAMS, BNYS, BUMS or BHMS." },
      organisation: { label: "College" },
      designation: { label: "Study year or internship status" },
    },
    yoga: {
      designation: { label: "Actual designation", help: "Confirm exactly what you are, for example yoga teacher or naturopathy doctor." },
      field: { label: "Field" },
    },
    other_healthcare: {
      designation: {
        label: "Your profession",
        help: "For example dentist, physiotherapist, psychologist or dietitian.",
      },
      field: { label: "Area of work" },
    },
    therapist: {
      designation: { label: "Exact role" },
      field: { label: "Area of work" },
    },
    medical_rep: {
      organisation: { label: "Employer" },
      designation: { label: "Your role" },
    },
    clinic_hospital: {
      organisation: { label: "Name of the clinic, centre or hospital" },
      field: { label: "System of medicine" },
    },
    college: {
      organisation: { label: "Name of the college, university or institute" },
      contactName: { label: "Representative" },
      designation: { label: "Representative's designation" },
      field: { label: "Systems of medicine" },
    },
    trade: {
      organisation: { label: "Business name" },
      contactName: { label: "Representative" },
    },
    other: {
      designation: {
        label: "Describe your role",
        help: "Our team reviews this. It gives no extra access by default.",
      },
    },
  } satisfies Partial<Record<ProfileKind, Record<string, FieldCopy>>>,
} as const;

/** The label and help for a field of a form, with any per-kind wording. */
export function fieldCopy(kind: ProfileKind, key: string): FieldCopy {
  const own = (profile.overrides as Partial<Record<string, Record<string, FieldCopy>>>)[kind]?.[key];
  if (own) return own;
  return (profile.fields as Record<string, FieldCopy>)[key] ?? { label: key };
}
