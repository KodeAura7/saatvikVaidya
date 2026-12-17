// Words for Admin > Backup (export and import of categories, courses and Dr. Talk).

export const backup = {
  nav: "Backup",
  keywords: "export import restore backup download upload json categories courses posts comments likes",
  metaTitle: "Backup and restore",
  eyebrow: "Tools",
  title: "Backup and restore",
  description:
    "Download categories, courses and Dr. Talk posts as one file, or load such a file back. Loading adds and updates records; it never deletes anything.",
  exportTitle: "Download a backup",
  exportHelp: "Tick what to include. The file is JSON and keeps every record, including hidden ones.",
  exportButton: "Download backup",
  importTitle: "Load a backup",
  importHelp:
    "Choose a file made here. Records with the same key (categories, courses) or the same number (posts, comments) are updated; the rest are added. Rows that belong to a member who has no account on this site are skipped.",
  importFile: "Backup file (.json)",
  importPick: "Load these parts",
  importButton: "Load backup",
  confirm: "I understand this changes live data",
  sections: {
    categories: {
      title: "Categories",
      body: "Product forms and practice areas, and Dr. Talk categories.",
    },
    courses: {
      title: "Courses",
      body: "Every course with its details, learner feedback and the Ebooks & resources links.",
    },
    posts: {
      title: "Dr. Talk posts",
      body: "Posts with comments and replies, likes, saves, polls and votes, photo records, reports and follows.",
    },
  },
  notes: [
    "Members, orders and payments are not in the file. Likes, comments and feedback are restored only for members who already exist on the site you load the file into.",
    "Photos on posts and course files are not inside the backup. Only their records are kept; copy the uploads folder separately.",
  ],
  tables: {
    productCategories: "Product categories",
    talkCategories: "Dr. Talk categories",
    courses: "Courses",
    courseFeedback: "Course feedback",
    learningResources: "Ebooks & resources links",
    threads: "Posts",
    replies: "Comments and replies",
    likes: "Likes",
    saves: "Saves",
    hides: "Hidden by members",
    pollOptions: "Poll choices",
    pollVotes: "Poll votes",
    images: "Photo records",
    reports: "Post reports",
    replyReports: "Comment reports",
    follows: "Follows",
  } as Record<string, string>,
  resultTitle: "Backup loaded",
  resultRow: (added: number, updated: number, skipped: number) =>
    `${added} added, ${updated} updated${skipped ? `, ${skipped} skipped` : ""}`,
  errors: {
    noFile: "Choose a backup file first.",
    tooBig: "That file is too large (25 MB at most).",
    notJson: "That file isn't a backup: it couldn't be read.",
    notBackup: "That file wasn't made by this backup tool.",
    bad: (where: string) => `The file has a wrong value${where ? ` at ${where}` : ""}. Nothing was loaded.`,
    noSections: "Tick at least one part.",
    nothingInFile: "None of the ticked parts is in this file.",
    confirm: "Tick the box to confirm.",
    failed: "Loading failed and nothing was changed. Please try again.",
  },
} as const;
