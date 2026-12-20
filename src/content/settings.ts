// Defaults for settings the admin will edit later. getSetting()
// (src/server/content/settings.ts) falls back to these; A4 seeds them into the
// Setting table.

export type SettingValues = {
  /** Shown as "+91 92203 58400"; the tel: link is derived from it. */
  "contact.phone": string;
  /** The "Need assistance?" note in the footer. */
  "contact.supportNote": string;
  /** Suggestions in the header search popover. */
  "search.popular": readonly string[];
  /** One line under the logo in the footer. */
  "footer.tagline": string;
  /**
   * The sections every course page shows: their headings and the text used
   * when a course has none of its own. Editable in /admin/settings.
   */
  "courses.sections": {
    audience: { title: string; text: string };
    explore: { title: string; items: readonly string[] };
    takeaway: { title: string; text: string };
    status: { title: string; text: string };
    watch: { title: string; note: string };
    documents: { title: string; note: string; button: string };
  };
  /**
   * Delivery charge added at checkout, in paise (prices include GST), and
   * the order value from which delivery is free (null: never free).
   */
  "checkout.shipping": { feePaise: number; freeFromPaise: number | null };
  /**
   * The seller printed on GST invoices and credit notes (P1.6). `stateCode`
   * is the ISO code from src/lib/india.ts; it decides CGST + SGST (same
   * state as the delivery address) or IGST. The GSTIN's first two digits
   * must be that state's GST code.
   */
  "invoice.seller": {
    legalName: string;
    addressLines: readonly string[];
    city: string;
    stateCode: string;
    pincode: string;
    gstin: string;
  };
  /**
   * Super Coins rules (P1.7). Editable in /admin/coins.
   * - `earnPerThousandRupees`: coins earned per ₹1,000 of items (after
   *   coins used, without delivery).
   * - `minOrderRupees`: an order earns coins only when its items total
   *   (before coins used, without delivery) is at least this much; 0 for
   *   every order.
   * - `earnAfterDelivery`: earn when delivered; otherwise when paid.
   * - `interestsReward` / `detailsReward`: profile-completion rewards.
   * - `quizReward`: coins for a qualifying Quiz & Win score (P2.3), once
   *   per attempt. The pass mark is set on each quiz.
   * - `coinsPerRupee`: how many coins are worth ₹1.
   * - `maxRedeemPercent` / `maxRedeemCoins`: most of an order's items total
   *   (and most coins) that can be paid with coins.
   * - `expiryDays`: how many days earned coins last, 1 to 60.
   * - `redeemCooldownDays`: after an order uses coins on products, how many
   *   days before the next order can (0: no wait). Courses have no caps and
   *   no wait: their price can be paid fully with coins.
   */
  "coins.rules": {
    enabled: boolean;
    earnPerThousandRupees: number;
    minOrderRupees: number;
    earnAfterDelivery: boolean;
    interestsReward: number;
    detailsReward: number;
    quizReward: number;
    coinsPerRupee: number;
    maxRedeemPercent: number;
    maxRedeemCoins: number;
    expiryDays: number;
    redeemCooldownDays: number;
  };
  /**
   * The site-wide ebook download switch (P1.8). Each book has its own switch
   * too; either off pauses that book's downloads.
   */
  "ebooks.downloads": { enabled: boolean };
  /**
   * The slim bar above the header (P1.9). `href` is a site path or modal
   * target (src/server/content/home-schema.ts), or null for plain text.
   */
  "site.announcement": { enabled: boolean; text: string; href: string | null };
  /**
   * Site-wide discount taken off every price (retail, professional and bulk).
   * Whole percent, 0 to 90; 0 turns it off. Editable in /admin/settings.
   */
  "pricing.discount": { percent: number };
  /**
   * Build Your Brand batch savings: from each quantity, this percent off the
   * product's branded price. Used for every product that has no batch prices
   * of its own. Quantities rise and so do the percents. Editable in
   * /admin/settings; an empty list means no batch savings.
   */
  "brand.batchDiscounts": {
    steps: readonly { minQuantity: number; percent: number }[];
  };
  /**
   * Where customers pay when PAYMENT_PROVIDER=manual: they place the order,
   * then pay by UPI QR code or bank transfer, and an admin marks it paid.
   * `upiId` makes the QR code (amount and order number filled in); empty
   * fields are left out of the payment screen.
   */
  "payment.manual": {
    payeeName: string;
    upiId: string;
    bankName: string;
    accountNumber: string;
    ifsc: string;
    note: string;
  };
  /** Checkout switch (P1.9): off stops new orders; carts still work. */
  "checkout.enabled": { enabled: boolean };
  /**
   * Maintenance mode (P1.9): visitors see a branded page; signed-in admins
   * see the site as usual.
   */
  "site.maintenance": { enabled: boolean; message: string };
};

export type SettingKey = keyof SettingValues;

export const settingDefaults: SettingValues = {
  "contact.phone": "+91 92203 58400",
  "contact.supportNote":
    "Our support team will call you within 24–48 working hours after an order request.",
  "search.popular": [
    "Punarnava Mandoor",
    "Kidney Care Course",
    "Build Your Brand",
  ],
  "footer.tagline":
    "The professional home for AYUSH practice.",
  "courses.sections": {
    audience: {
      title: "Who it is for",
      text: "Ayurveda doctors, clinic teams and students who want a practical, structured programme.",
    },
    explore: {
      title: "What you will explore",
      items: [
        "The core ideas of the programme, step by step.",
        "How to apply them in your own clinic or practice.",
        "A worked scenario you can practise and adapt.",
      ],
    },
    takeaway: {
      title: "What you take away",
      text: "Clear notes, a checklist you can use in practice and a certificate where the course offers one.",
    },
    status: {
      title: "Programme status",
      text: "Faculty, format, fees and dates are confirmed by the Saatvik team. Call us to check availability before you plan.",
    },
    watch: {
      title: "Watch overview",
      note: "A short overview of the programme. It is not a recording of a class.",
    },
    documents: {
      title: "Course documents",
      note: "The outline or prospectus for this programme.",
      button: "Download outline",
    },
  },
  // Placeholder amounts until the client confirms them (₹80, free from ₹999).
  "checkout.shipping": { feePaise: 8_000, freeFromPaise: 99_900 },
  // Placeholders until the client sends the firm's registered details
  // (P1.9 makes them editable in /admin/settings).
  "invoice.seller": {
    legalName: "Saatvik Vaidya (placeholder legal name)",
    addressLines: ["Registered address to be confirmed"],
    city: "Mumbai",
    stateCode: "MH",
    pincode: "400001",
    gstin: "27AAAAA0000A1Z5",
  },
  // From the mockup: 1,000 coins on a ₹10,000 order, 10 coins = ₹1, 250 +
  // 1,000 for completing the profile (verified details: 1,000 once per account, client, 1 December 2026). Coins last 60 days (client, 1 December
  // 2026; was 60 months). Orders under ₹10,000 earn no coins (client, 1 November 2026). At most
  // 500 coins on an order's products, then a 7-day wait before coins can be
  // used on products again; courses have no limit (client, 1 December 2026).
  "coins.rules": {
    enabled: true,
    earnPerThousandRupees: 100,
    minOrderRupees: 10_000,
    earnAfterDelivery: true,
    interestsReward: 250,
    detailsReward: 1_000,
    quizReward: 100,
    coinsPerRupee: 10,
    maxRedeemPercent: 20,
    maxRedeemCoins: 500,
    expiryDays: 60,
    redeemCooldownDays: 7,
  },
  "ebooks.downloads": { enabled: true },
  "site.announcement": { enabled: false, text: "", href: null },
  "pricing.discount": { percent: 20 },
  "brand.batchDiscounts": {
    steps: [
      { minQuantity: 100, percent: 2 },
      { minQuantity: 250, percent: 4 },
      { minQuantity: 500, percent: 6 },
      { minQuantity: 1000, percent: 8 },
    ],
  },
  // Placeholders until the client sends the firm's UPI and bank details.
  "payment.manual": {
    payeeName: "Saatvik Vaidya",
    upiId: "",
    bankName: "",
    accountNumber: "",
    ifsc: "",
    note: "",
  },
  "checkout.enabled": { enabled: true },
  "site.maintenance": {
    enabled: false,
    message:
      "We're making the site better and will be back shortly. Thank you for your patience.",
  },
};
