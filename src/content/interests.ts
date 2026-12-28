// Wording of Step 3, the optional interests picker (docs/SPEC_REGISTRATION_DR_TALK.md).

import type { InterestKey } from "@/lib/interests";

export const interests = {
  metaTitle: "What interests you?",
  eyebrow: "Step 3 · Optional",
  title: "What interests you?",
  intro: "Choose anything that applies. We use this to suggest what is relevant to you. You can change it any time under My Profile.",
  legend: "Your interests",
  save: "Save My Preferences",
  skip: "Skip for Now",
  back: "Back to My Profile",
  saved: "Your preferences are saved.",
  savedCoins: (coins: string) => `Your preferences are saved. You earned ${coins} Saatvik Coins.`,
  errors: {
    failed: "We couldn't save your preferences. Please try again.",
  },
  account: {
    title: "Your interests",
    intro: "Tell us what you would like to see. You can change this whenever you like.",
    step: "Step 3 of your profile (optional)",
    open: "Choose my interests",
  },
  options: {
    courses: "Courses",
    live_sessions_cme: "Live sessions and CME",
    clinical_discussions_research: "Clinical discussions and research",
    books: "Books",
    building_a_brand: "Building a brand",
    buying_medicines: "Buying medicines",
    growing_a_practice: "Growing a practice",
    clinic_hospital_management: "Clinic or hospital management",
    panchakarma_therapies: "Panchakarma and therapies",
    distribution: "Distribution",
    opening_a_centre: "Opening a centre",
    teaching_collaboration: "Teaching and collaboration",
    quizzes_rewards: "Quizzes and rewards",
    personal_wellness: "Personal wellness",
  } satisfies Record<InterestKey, string>,
} as const;
