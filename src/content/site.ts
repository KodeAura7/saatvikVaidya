// Site-wide strings. Keep user-facing text here so Hindi can be added later.

export const site = {
  name: "Saatvik Vaidya",
  nameParts: { first: "Saatvik", second: "Vaidya" },
  description:
    "Authentic Ayurveda medicines, rewards and learning for customers and Ayurveda professionals.",
  /** Link preview (WhatsApp, Facebook, LinkedIn, X...). */
  share: {
    url: "https://saatvikvaidya.in",
    title: "Saatvik Vaidya | Empowering AYUSH Doctors",
    description:
      "Discuss cases on Dr. Talk, take courses, explore medicines, build your brand and manage your practice with Dr. Tool™.",
    image: "/brand/share.jpg",
    imageAlt: "Saatvik Vaidya: Learn. Connect. Practise. The AYUSH practice network",
  },
} as const;

export const placeholderHome = {
  eyebrow: "Coming soon",
  titleLead: "Authentic Ayurveda,",
  titleEmphasis: "made simple.",
  body: "Our new store and platform for customers and Ayurveda professionals is being built. Please check back soon.",
  /** Shown in each section placeholder until A7/A8 build the real ones. */
  sectionNote: "This section arrives with the new homepage.",
} as const;
