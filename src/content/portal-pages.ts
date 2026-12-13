// Strings for the v2 inner pages built in U.12 and U.13: Courses, Dr. Talk,
// Real Feedback, Why Saatvik and Partner & Grow. Keep user-facing text here
// so Hindi can be added later. Admin-editable content (courses, live
// sessions, feedback, why steps, stats) comes from the database instead.

export type PageHeroCopy = {
  kicker: string;
  title: string;
  description: string;
  sideTitle: string;
  sideText: string;
};

export const portalPages = {
  builtFor: "Built for professionals",
  comingNext: "Coming next",

  courses: {
    metaTitle: "Courses & Saatvik Live",
    hero: {
      kicker: "Courses & Saatvik Live",
      title: "Clinical learning for everyday practice.",
      description:
        "Focused courses, live conversations and practical resources created exclusively for Ayurveda professionals.",
      sideTitle: "Foundation to advanced",
      sideText:
        "Clear learning levels help doctors choose the right starting point and progress confidently.",
    },
    tabsLabel: "Learning sections",
    tabs: {
      courses: "Courses",
      live: "Saatvik Live",
      ebooks: "Ebooks & Resources",
    },
    topicsLabel: "Filter courses by level",
    allTopics: "All topics",
    viewAll: "View all",
    showLess: "Show less",
    scrollPrev: "Scroll courses left",
    scrollNext: "Scroll courses right",
    durationLabel: "Duration",
    instructorLabel: "Instructor",
    viewCourse: "View course",
    enrolSoonTitle: "Enrolment opens soon",
    enrolSoonText:
      "Online enrolment and payment are being set up. Call us to register your interest and we'll keep you posted.",
    call: (phone: string) => `Call ${phone}`,
    emptyCoursesTitle: "New courses are on the way",
    emptyCoursesText:
      "We're preparing the next batch of courses. Check back soon.",
    emptyTopicText: "No courses at this level right now.",
    liveTitle: "Upcoming Saatvik Live",
    liveText: "Practical conversations with experienced professionals.",
    liveSoon: "Booking opens soon",
    emptyLiveTitle: "No live sessions scheduled",
    emptyLiveText: "The next Saatvik Live sessions will be listed here.",
  },

  doctorTalk: {
    metaTitle: "Dr. Talk",
    hero: {
      kicker: "Dr. Talk",
      title: "Discuss. Share. Learn.",
      description:
        "A professional space for Ayurveda doctors to ask questions, discuss de-identified cases and learn through useful clinical conversations.",
      sideTitle: "Led by Verified Doctors",
      sideText:
        "Recognition is based on professional identity and helpful contributions, not follower counts.",
    },
    title: "Professional conversations",
    intro: "Simple, focused and relevant to everyday Ayurveda practice.",
    ask: "Ask a question",
    tabsLabel: "Discussion categories (coming next)",
    tabs: ["Latest", "Questions", "Case discussions", "Expert talks", "Following"],
    feedSoonTitle: "Discussions open soon",
    feedSoonText:
      "Dr. Talk is being prepared for verified Ayurveda doctors. Questions, case discussions and expert talks will appear here.",
    feedSoonAction: "Explore courses meanwhile",
    doctorsTitle: "Verified Doctors",
    doctorsText: "Professional contributors",
    doctorsSoon:
      "A list of verified doctors who post in Dr. Talk is coming soon.",
    standardTitle: "Professional discussion standard",
    standardText:
      "Do not share patient names, photographs or identifying details. Posts represent professional discussion and do not replace independent clinical judgment.",
    talksTitle: "Dr. Talks",
    talksText:
      "Expert videos, live conversations and short practical explainers will appear here.",
  },

  feedback: {
    /** The client's v10 Real Feedback page (UI v3). */
    v3: {
      eyebrow: "Community · Field notes",
      title: "Real Feedback",
      intro: "Read letters from the people who wrote them, in their original language.",
      galleryLabel: "Feedback gallery",
      languageLabel: "Filter by language",
      all: "All",
      english: "English",
      hindi: "हिन्दी",
      previous: "Previous letter",
      next: "Next letter",
      railLabel: "Letters, scroll horizontally",
      readFull: "Read full letter",
      enlarge: (language: string) => `Enlarge letter · ${language}`,
      kicker: (language: string) => `${language} · Original letter`,
      count: (n: number) => `${n} original ${n === 1 ? "letter" : "letters"}`,
    },
    metaTitle: "Saatvik Reels",
    hero: {
      kicker: "Saatvik Reels",
      title: "Real experiences. Original words.",
      description:
        "Doctor videos, original letterheads and product-received feedback shared with consent, without rewriting what the contributor said.",
      sideTitle: "Authenticity first",
      sideText:
        "Every published feedback item shows its original source and consent status.",
    },
    filtersLabel: "Filter feedback",
    filters: {
      all: "All feedback",
      letterheads: "Letterheads",
      videos: "Videos",
      products: "Products received",
    },
    consent: "Shared with consent",
    viewOriginal: "View original",
    modalTitle: "Original feedback",
    modalText:
      "The original is shown without rewriting the contributor's words.",
    videoBadge: "Verified video",
    videoTitle: "Video feedback",
    videoCaption: "Doctor-approved video preview",
    videoCardTitle: "Doctor video feedback",
    videoCardText:
      "Video feedback will play only after consent and identity verification.",
    productsTitle: "Products-received feedback",
    productsText:
      "Photos and notes from doctors who received their orders will appear here.",
    emptyTitle: "Feedback is being collected",
    emptyText: "Original feedback shared with consent will appear here soon.",
  },

  why: {
    /** The client's v10 About Saatvik page (UI v3); text from platform-sections.js. */
    v3: {
      kicker: "About / Member guide",
      title: "About Saatvik",
      intro:
        "A professional space for AYUSH clinicians to learn together, exchange perspectives and source products for their practice.",
      hindi: "हिन्दी",
      hindiSoon: "Hindi is coming soon",
      sectionOver: "Around the platform",
      sectionTitle: "Three ways to use Saatvik",
      cards: [
        { key: "community", over: "01 / Community", title: "Discuss practice", text: "Exchange experiences in Dr. Talk. Read posts in the context of their author and professional role.", cta: "Visit Dr. Talk", href: "/doctor-talk" },
        { key: "education", over: "02 / Education", title: "Learn with peers", text: "Browse programme outlines, course previews and live learning opportunities.", cta: "Explore Courses", href: "/courses" },
        { key: "supply", over: "03 / Clinic supply", title: "Source for your clinic", text: "Compare ready-made packs or explore formulations for your own brand.", cta: "Browse Top Brands", href: "/products" },
      ],
      guideOver: "Member guide",
      guideTitle: "Common questions",
      faqs: [
        { q: "Does a verification badge confirm advice?", a: "No. A badge identifies its holder; it does not independently validate their clinical advice." },
        { q: "Does an enquiry confirm my purchase?", a: "No. Review the seller’s written terms, prices, quantities, artwork if relevant, and delivery details before confirming." },
      ],
      helpOver: "Help desk",
      helpTitle: "Contact Saatvik",
      helpText: "For product, course or partnership questions. Please do not include private patient records.",
    },
    metaTitle: "Why Saatvik",
    purposeKicker: "Our purpose",
    purposeTitle: "Empowering Ayurveda professionals",
    purposeTitleLine2: "at every stage of growth.",
    statsLabel: "Saatvik Vaidya at a glance",
    emptyTitle: "More to share soon",
    emptyText: "We're putting our story into words. Check back soon.",
  },

  partner: {
    /** The client's v10 Partner & Grow page (UI v3); text from partner-v9.js. */
    v3: {
      kicker: "SAATVIK VAIDYA · PARTNERSHIPS",
      title: "Partner & Grow",
      intro: "Choose how you want to work with Saatvik: run a care centre, distribute products or teach.",
      navLabel: "Partnership navigation",
      explore: "Explore partnerships",
      mine: "My enquiries",
      chooseLabel: "Choose a partnership",
      support: "Support you can discuss",
      fees: "Fees & terms",
      nextLabel: "What happens next: ",
      next: "Submit your enquiry. The partnerships team can review your details and discuss a written proposal. No fee is collected here.",
      soonTitle: "Online enquiries open soon",
      soonText: (phone: string) =>
        `You can't send an enquiry from this page yet. To talk to the partnerships team today, call ${phone}.`,
      call: (phone: string) => `Call ${phone}`,
      mineTitle: "My enquiries",
      mineEmpty: "Enquiries sent from this page will be listed here once online enquiries open.",
      tracks: [
        {
          key: "centre",
          tag: "CARE NETWORK",
          title: "Partner Centre",
          desc: "Bring your pharmacy, clinic or hospital into the Sabka Vaidya network.",
          question: "Choose your centre type",
          options: [
            { key: "pharmacy", label: "Multibrand pharmacy", text: "Discuss a pharmacy listing, brand selection, product availability and order support for your location." },
            { key: "clinic", label: "Clinic / day care", text: "Plan your clinic listing, booking hours, follow-up workflow and training for the clinical and front-desk teams." },
            { key: "hospital", label: "Hospital", text: "Map departments, doctors and service hours, then agree a site-specific training and onboarding plan." },
          ],
          benefits: [
            "Centre branding and a patient-facing web listing.",
            "Clinical or operational training suited to your facility.",
            "Digital visibility and support for local discovery; no guaranteed patient numbers.",
          ],
          term: "Paid partnership. Ask for a written fee sheet covering setup, ongoing service and optional costs before you commit.",
          cta: "Enquire about a centre",
        },
        {
          key: "distribution",
          tag: "TRADE NETWORK",
          title: "Product distribution",
          desc: "Supply Sabka Vaidya products to practitioners and retailers in your region.",
          question: "Choose your territory level",
          options: [
            { key: "district", label: "District", text: "Start with a named district, local buyers and a stock replenishment plan." },
            { key: "zone", label: "Zone", text: "List the districts in your proposed zone and how your team will cover them." },
            { key: "state", label: "State", text: "Outline your state-wide stock network, logistics and district-level support." },
          ],
          benefits: [
            "Product and sales-team training.",
            "Samples and digital sales material under agreed terms.",
            "A written opening-stock proposal and distributor trade discounts.",
          ],
          term: "A fixed opening-stock purchase applies by territory. Request quantities, discounts, freight and returns in writing. A territory is not reserved by sending an enquiry.",
          cta: "Check territory availability",
        },
        {
          key: "educator",
          tag: "FACULTY NETWORK",
          title: "Launch a course",
          desc: "Turn an area of expertise into a course for AYUSH doctors or students.",
          question: "Choose a teaching format",
          options: [
            { key: "live", label: "Live cohort", text: "Plan a session schedule, live questions and learner follow-up." },
            { key: "recorded", label: "Recorded course", text: "Plan short lessons, shoot requirements, notes and an assessment." },
            { key: "hybrid", label: "Blended course", text: "Combine recorded modules with live teaching or practical sessions." },
          ],
          benefits: [
            "Course planning, recording assistance and launch support.",
            "A learner classroom for sessions, resources and assessments.",
            "Explore Skill India or university collaboration where suitable; approval is separate and not guaranteed.",
          ],
          term: "Indicative platform fee: 25% of that course’s collected tuition. The fee basis, refunds, taxes, production costs and payout schedule are agreed in writing before launch.",
          cta: "Propose a course",
        },
      ],
    },
    metaTitle: "Partner & Grow",
    hero: {
      kicker: "Partner & grow",
      title: "Grow with Saatvik Vaidya.",
      description:
        "Explore clear partnership pathways for Ayurveda businesses, institutions and professional networks.",
      sideTitle: "Relevant opportunities only",
      sideText:
        "Choose the pathway that matches your work. Our team will review and respond within 24–48 working hours.",
    },
    pathways: [
      {
        key: "distributor",
        title: "Distributor / Stockist",
        text: "Explore product distribution opportunities for an eligible geography and network.",
        link: "Check eligibility",
      },
      {
        key: "pharmacy",
        title: "Pharmacy / Ayurveda Store",
        text: "Access selected professional products, repeat ordering and relevant offers.",
        link: "Request details",
      },
      {
        key: "institutional",
        title: "Institutional Collaboration",
        text: "Discuss courses, professional programmes, hospitals or ecosystem-level partnerships.",
        link: "Start a conversation",
      },
    ],
    formTitle: "Request a callback",
    formText: "Share only the details needed to route your request correctly.",
    responseTime: "24–48 working hours",
    soonNote: (phone: string) =>
      `Online callback requests open soon. To talk to our team today, call ${phone}.`,
    fields: {
      name: "Name",
      namePlaceholder: "Your name",
      mobile: "Mobile number",
      mobilePlaceholder: "10-digit number",
      type: "I am interested in",
      typePlaceholder: "Choose a partnership type",
      city: "City / State",
      cityPlaceholder: "Your working location",
      message: "Short message",
      messagePlaceholder: "Tell us what you are looking for",
    },
    submit: "Request callback",
    call: (phone: string) => `Call ${phone}`,
  },
} as const;
