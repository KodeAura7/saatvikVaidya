// The Community Guidelines page (linked from the Dr. Talk composer). A short,
// plain starting text; the firm can replace the wording later.

export const communityGuidelines = {
  metaTitle: "Community Guidelines",
  eyebrow: "Dr. Talk",
  title: "Community Guidelines",
  lead: "Share knowledge. Respect your peers. Protect patient privacy.",
  sections: [
    {
      heading: "Share knowledge",
      points: [
        "Post what helps colleagues learn: questions, lessons from practice, books, research and news.",
        "Say where an idea comes from. Keep your own observations apart from references and opinions.",
        "Choose the topic that fits your post, and add up to three tags so others can find it.",
      ],
    },
    {
      heading: "Respect your peers",
      points: [
        "Disagree with the idea, not the person. No abuse, harassment, hate or personal attacks.",
        "Do not use Dr. Talk to advertise or to repeat the same post.",
        "Write as yourself. Do not claim a qualification or role you do not hold.",
      ],
    },
    {
      heading: "Protect patient privacy",
      points: [
        "Never share a patient's name, face, phone number, address or any detail that could identify them.",
        "Hide identifying details in photographs and reports before you post them.",
        "Clinical cases may be held for review before they are published.",
      ],
    },
    {
      heading: "If a post is reviewed",
      points: [
        "A post may be held for review. Only you and our reviewers can read it until it is checked.",
        "You will be told the result and the reason. You can edit the post, or appeal once if it is not published.",
      ],
    },
  ],
  back: "Back to Dr. Talk",
  backHref: "/doctor-talk",
} as const;
