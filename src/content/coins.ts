// Strings for Saatvik Coins: /coins, the checkout option and the order lines.
// Keep user-facing text here so Hindi can be added later.

import type { CoinReason } from "@/generated/prisma/client";

const count = (n: number) => n.toLocaleString("en-IN");

export const coins = {
  /** The client's v10 Coins page (UI v3). */
  v3: {
    eyebrow: "Practice desk / 01",
    intro:
      "Plan how to earn and use your rewards. Coins are promotional credits, separate from clinic sale proceeds.",
    estimator: {
      eyebrow: "01 / Estimator",
      title: "What would my order earn?",
      help: (coinsPerRupee: number, percent: number, capRupees: number) =>
        `Try an amount. On products: ${count(coinsPerRupee * 10)} Coins = ₹10. Use up to ${count(percent)}%, capped at ₹${count(capRupees)}. This does not place an order.`,
      type: "Purchase type",
      products: "Products",
      course: "Course",
      total: "Eligible total (₹)",
      balance: "Available Coins to try",
      recent: "Used Coins on products in the last 7 days",
      earn: "Earn after delivery",
      coins: "Coins",
      usable: "Maximum usable now",
      after: "After redemption",
    },
    wallet: {
      eyebrow: "02 / Your wallet",
      title: "Balance & history",
      signedOut: "Sign in to see your balance, earned, used, returned and expired entries.",
      signedIn: "Your account shows earned, used, returned and expired entries. They are listed below.",
      note: "Coins are credited after delivery and can be used at checkout.",
    },
    rulesTitle: "The rules at a glance",
    rules: {
      earn: "Earn on delivery",
      activities: "Activities",
      use: "Use on products",
      courses: "Courses & validity",
    },
    coursesLine: (days: number) =>
      `A course can be paid fully with available Coins; product caps do not apply. ${days > 0 ? `Each Coin entry expires ${count(days)} days from its earning date.` : "Coins never expire."}`,
  },
  metaTitle: "Saatvik Coins",
  eyebrow: "Saatvik Coins",
  title: "Growth should feel rewarding.",
  /** The v10 page title. */
  title2: "Saatvik Coins",
  hero: {
    description:
      "Earn Saatvik Coins through eligible orders, learning activities and verified profile completion. Use them on upcoming orders.",
    status: "Built for professionals",
    noteTitle: "Simple and transparent",
    noteText: (coinsPerRupee: number, days: number) =>
      `${count(coinsPerRupee)} Coins = ₹1 · ${days > 0 ? `Coins remain valid for ${count(days)} days from the date they are earned.` : "Coins never expire."}`,
  },
  wallet: {
    eyebrow: "Your Saatvik wallet",
    signedOutTitle: "Sign in to view balance",
    signedInLine: "Your available, used and expiring Coins in one place.",
    formulaOrder: "Eligible order",
    formulaCoins: (n: number) => `${count(n)} Coins`,
    formulaWorth: (rupees: string) => `Worth ${rupees}`,
    signIn: "Continue with Mobile OTP",
  },
  rules: {
    earnIcon: "+S",
    useIcon: "₹",
    validityTitle: "Validity",
    validity: (days: number) =>
      days > 0 ? `Each Coin entry remains valid for ${count(days)} days from its earning date.` : "Coins never expire.",
    historyIcon: "↺",
    historyTitle: "Clear history",
    historyText: "See earned, used, returned and expired entries after signing in.",
    historyTextSignedIn: "Every entry you earn, use, get back or lose to expiry is listed below.",
  },
  signedOutLine: "Sign in to see your coins, earn them on orders and use them at checkout.",
  signIn: "Sign in",
  paused: "Saatvik Coins are paused right now. Your balance is safe and will be here when they return.",

  balance: {
    label: "Your balance",
    coins: (n: number) => `${count(n)} coins`,
    worth: (rupees: string) => `Worth ${rupees}`,
    expiry: (n: number, date: string) => `${count(n)} coins expire on ${date}`,
  },

  earn: {
    title: "How to earn",
    order: (per: number, rupees: string, minOrder: string | null, afterDelivery: boolean) =>
      `${count(per)} coins for every ${rupees} of products${minOrder ? ` on orders of ${minOrder} or more` : ""}${afterDelivery ? ", added once your order is delivered" : ", added when your order is paid"}.`,
    interests: (n: number) => `${count(n)} coins for adding your practice interests.`,
    quiz: (n: number) => `${count(n)} coins for a qualifying score in the weekly Quiz & Win.`,
    details: (n: number) => `${count(n)} coins once your professional details are approved.`,
    /** Short form for the rule card: "Also 100 for the weekly quiz, 250 for practice interests." */
    extras: (quiz: number, interests: number, details: number) => {
      const parts = [
        quiz > 0 ? `${count(quiz)} for the weekly quiz` : null,
        interests > 0 ? `${count(interests)} for practice interests` : null,
        details > 0 ? `${count(details)} for approved professional details` : null,
      ].filter(Boolean);
      return parts.length ? `Also ${parts.join(", ")}.` : null;
    },
    expiry: (days: number) =>
      days > 0 ? `Coins are valid for ${count(days)} days.` : "Coins never expire.",
  },

  use: {
    title: "How to use",
    line: (coinsPerRupee: number, percent: number) =>
      `${count(coinsPerRupee)} coins = ₹1. At checkout, coins can pay up to ${count(percent)}% of the products total.`,
    /** "At most 500 coins per order, then 7 days before you can use coins on products again." */
    limits: (maxCoins: number, cooldownDays: number) =>
      `Up to ${count(maxCoins)} coins per order on products${cooldownDays > 0 ? `, then ${cooldownDays === 1 ? "1 day" : `${count(cooldownDays)} days`} before you can use coins on products again` : ""}. Courses have no limit: pay for a course fully with coins.`,
    shop: "Shop products",
  },

  history: {
    title: "Coin history",
    signInRequired: "Sign in required",
    entries: (n: number) => `${count(n)} ${n === 1 ? "entry" : "entries"}`,
    kinds: [
      { title: "Eligible order reward", text: "Visible after order delivery", amount: "+ Coins", note: "Order reward" },
      { title: "Quiz & Win reward", text: "Once per qualifying weekly quiz", amount: "+ Coins", note: "Activity reward" },
      { title: "Coins used on order", text: "Shown with order reference", amount: "− Coins", note: "Order benefit" },
    ],
    noExpiry: "No expiry",
    empty: "No coin activity yet. Your first order will show here.",
    columns: { when: "Date", what: "What", coins: "Coins" },
    expiresOn: (date: string) => `Expires ${date}`,
    reason: {
      earn_order: (number: string | null) => (number ? `Earned on order ${number}` : "Earned on an order"),
      earn_reversal: (number: string | null) =>
        number ? `Taken back: order ${number} was cancelled` : "Taken back: order cancelled",
      earn_profile: (kind: string | null) =>
        kind === "interests" ? "Profile reward: practice interests" : "Profile reward: professional details",
      redeem: (number: string | null) => (number ? `Used on order ${number}` : "Used on an order"),
      redeem_return: (number: string | null) =>
        number ? `Returned: order ${number}` : "Returned from an order",
      earn_quiz: () => "Quiz & Win reward",
      earn_scratch: () => "Scratch & Win or Spin & Win reward",
      admin_adjust: (note: string | null) => (note ? `Adjustment: ${note}` : "Adjustment by Saatvik Vaidya"),
    } satisfies Record<CoinReason, (detail: string | null) => string>,
    pageOf: (page: number, pages: number) => `Page ${count(page)} of ${count(pages)}`,
    prev: "Newer",
    next: "Older",
  },

  checkout: {
    title: "Saatvik Coins",
    label: (coinsUsed: number, rupees: string) => `Use ${count(coinsUsed)} coins (save ${rupees})`,
    help: (balance: number) => `You have ${count(balance)} coins. Some stay in your balance if the limit is lower.`,
    none: (balance: number) => `You have ${count(balance)} coins, but this order can't use them.`,
    /** Build Your Brand: coins only go on orders from the smallest order that earns coins. */
    brandMinimum: (balance: number, minOrder: string) =>
      `You have ${count(balance)} coins. Build Your Brand orders of ${minOrder} or more can use them. Add more items to use your coins.`,
    /** In the waiting period after the last order that used coins on products. */
    waiting: (date: string) =>
      `You used coins on a recent order. You can use them on products again from ${date}. Courses can still use coins.`,
    courseNoLimit: "Courses have no coin limit.",
    saved: (rupees: string) => `Saatvik Coins (${rupees} off)`,
  },

  /** Under the order summary in the cart and at checkout. */
  earnNote: {
    label: "Saatvik Coins",
    earn: (n: number, afterDelivery: boolean) =>
      `You'll earn ${count(n)} Saatvik Coins on this order${afterDelivery ? " once it is delivered" : ""}.`,
    toEarn: (more: string, n: number, minOrder: string) =>
      `Add more items and get the benefits of Saatvik Coins: orders of ${minOrder} or more earn ${count(n)} coins. Add ${more} more to earn them.`,
  },

  order: {
    row: "Saatvik Coins used",
    used: (n: number) => `${count(n)} coins`,
  },
} as const;
