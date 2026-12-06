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
  protected: {
    title: "Content is protected",
    text: "Copying and screenshots are not allowed here. Please use the Share button to share a post or product.",
  },
} as const;
