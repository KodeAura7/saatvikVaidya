// Strings for content protection and the share buttons. Keep user-facing text
// here so Hindi can be added later.

export const share = {
  button: "Share",
  shareLabel: (title: string) => `Share: ${title}`,
  menuLabel: "Share using",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  facebook: "Facebook",
  email: "Email",
  copyLink: "Copy link",
  linkCopied: "Link copied",
  linkCopyFailed: "Could not copy the link",
  productText: (name: string) => `${name} on Saatvik Vaidya`,
  talkText: (title: string) => `${title} · Dr. Talk on Saatvik Vaidya`,
  /** Used when a post is restricted, held or not found: no post text ever goes in a link. */
  restrictedTitle: "Dr. Talk post",
  restrictedText: "A discussion on Dr. Talk · Saatvik Vaidya",
  /** Link-preview text for a post page (C5). */
  preview: {
    genericTitle: "Dr. Talk | Saatvik Vaidya",
    genericDescription:
      "Discuss cases with AYUSH doctors on Dr. Talk. Sign in or create a free account to read this post.",
    titleFor: (title: string) => `${title} | Dr. Talk`,
    emptyDescription: "A public discussion on Dr. Talk, the Saatvik Vaidya community of AYUSH doctors.",
    gateNote: "Sign in or create a free account to open this post.",
  },
  protected: {
    title: "Content is protected",
    text: "Copying and screenshots are not allowed here. Please use the Share button to share a post or product.",
  },
} as const;
