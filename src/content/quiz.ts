// Strings for Quiz & Win (P2.3): /quiz, /quiz/leaderboard and the homepage
// section. Keep user-facing text here so Hindi can be added later.

const count = (n: number) => new Intl.NumberFormat("en-IN").format(n);

export const quiz = {
  metaTitle: "Quiz & Win",
  carousel: {
    label: "Quiz & Win highlights",
    play: {
      kicker: "Quiz & Win",
      title: "Learn Ayurveda.",
      emphasis: "Earn rewards.",
      cta: "Choose a quiz",
      ctaNone: "See when the next quiz opens",
    },
    board: {
      kicker: "Leaderboard",
      title: "Top the leaderboard.",
      emphasis: "Earn Saatvik Coins.",
      cta: "View the rankings",
    },
  },
  challenge: "Weekly challenge",
  /** The v10 league page (/quiz). */
  v3: {
    eyebrow: "Learning arena / Quiz & Win",
    lozenge: "Clinical learning league",
    title: "Saatvik Quiz & Win",
    lead: "Choose a quiz, read each question carefully and test your Ayurveda knowledge. Score well to earn Saatvik Coins.",
    explore: "Explore quizzes ↓",
    boardCta: "See the full leaderboard",
    statsOpen: (n: number) => `${n === 1 ? "quiz" : "quizzes"} open or coming up`,
    statsPlayed: "quizzes you have played",
    statsRule: "a new quiz opens every week",
    statsRuleValue: "Weekly",
    standingEyebrow: "LEAGUE STANDINGS",
    standingTitle: "Leaderboard",
    standingLead: "Public finishes are ranked by marks, then by the time taken.",
    chooseTitle: "Choose a quiz",
    chooseLead: "Every quiz has its own week. Open one to read the rules and play.",
    allGroups: "All quizzes",
    open: "Open quiz →",
    done: "Played",
    inProgress: "In progress",
    sigil: "✦",
    cardLabel: (n: number) => `${n} questions`,
    columns: { rank: "Rank", player: "Player", marks: "Marks", time: "Time" },
  },
  /** The /quiz boxes, grouped by category. */
  grid: {
    title: "Choose a quiz",
    more: "Participate and win",
    viewAll: "View all",
    /** Accessible name of a row's View all link. */
    viewAllLabel: (group: string) => `View all quizzes in ${group}`,
    /** Back from one group's full list to the rows. */
    backToRows: "All quizzes",
    /** Shown on a box when neither the quiz nor its category has a mark. */
    glyph: "प्र",
    until: (date: string) => `Open till ${date}`,
    opens: (date: string) => `Opens ${date}`,
    played: "Played",
    playing: "In progress",
  },
  back: "All quizzes",
  upcoming: {
    title: "This quiz hasn't opened yet",
    opens: (when: string) => `It opens ${when}. Come back then to play.`,
  },
  closed: {
    title: "This quiz has closed",
    body: "Its week is over. Pick one of the open quizzes instead.",
    cta: "See open quizzes",
  },
  board: {
    eyebrow: "Leaderboard",
    title: "Top scores this week",
    titleMonth: "Top scores this month",
    note: "Ranked by score first, then by time taken. Only first names and a last initial are shown.",
    full: "See full leaderboard",
  },
  title: "How strong is your Ayurveda knowledge?",
  facts: (questions: number, minutes: number) => `${questions} questions • ${minutes} minutes • One attempt`,
  endsOn: (when: string) => `Open until ${when}`,
  rules: [
    "The timer starts when you press Start and keeps running if you leave or refresh.",
    "Your answers are saved as you choose them. Answers after the time is up are not counted.",
    "You can play each weekly quiz once.",
  ],
  coinsLine: (coins: number, percent: number) =>
    coins > 0 ? `Score ${percent}% or more to earn ${count(coins)} Saatvik Coins.` : null,
  signIn: "Sign in to play",
  signInNote: "You need an account to play and to appear on the leaderboard.",
  start: "Start quiz",
  starting: "Starting…",
  none: {
    title: "No quiz is open right now",
    description: "A new quiz opens every week.",
    next: (when: string) => `Next quiz starts ${when}.`,
    noneScheduled: "The next quiz hasn't been scheduled yet. Check back soon.",
  },
  play: {
    timeLeft: "Time left",
    timerLabel: (time: string) => `Time left: ${time}`,
    question: (n: number, total: number) => `Question ${n} of ${total}`,
    points: (n: number) => `${n} ${n === 1 ? "point" : "points"}`,
    answered: (done: number, total: number) => `${done} of ${total} answered`,
    submit: "Submit answers",
    submitting: "Submitting…",
    unanswered: (n: number) => `${n} ${n === 1 ? "question is" : "questions are"} not answered yet.`,
    saveError: "That answer could not be saved. Check your connection and choose it again.",
    timeUp: "Time is up. Your answers are being scored.",
  },
  result: {
    title: "Your result",
    score: (score: number, max: number) => `${count(score)} / ${count(max)} points`,
    correct: (n: number, total: number) => `${n} of ${total} correct`,
    time: (time: string) => `Time taken ${time}`,
    earned: (coins: number) => `You earned ${count(coins)} Saatvik Coins.`,
    notEarned: (percent: number) => `Score ${percent}% or more to earn coins. Better luck next week.`,
    review: "Answers and explanations",
    yourAnswer: "Your answer",
    correctAnswer: "Correct answer",
    noAnswer: "You didn't answer this question.",
    right: "Correct",
    wrong: "Not correct",
    leaderboard: "See the leaderboard",
    coins: "My Saatvik Coins",
  },
  leaderboard: {
    metaTitle: "Quiz leaderboard",
    eyebrow: "QUIZ & WIN",
    title: "Leaderboard",
    description: "Ranked by points, then by the time taken. Only first names and a last initial are shown.",
    periodsLabel: "Period",
    periods: { week: "This week", month: "This month" },
    columns: {
      rank: "Sr. no.",
      photo: "Photo",
      name: "Name",
      score: "Marks",
      time: "Duration",
      attempted: "Attempt time",
    },
    /** Accessible name of a leaderboard name link. */
    viewProfile: (name: string) => `View ${name}'s quiz profile`,
    you: "You",
    empty: "No one has finished a quiz in this period yet.",
    yourRank: (rank: number) => `Your rank: ${count(rank)}`,
    notRanked: "You haven't finished a quiz in this period.",
    play: "Choose a quiz",
    back: "Back to Quiz & Win",
  },
  /** /quiz/players/[id]: a player's public quiz profile, opened from the leaderboard. */
  player: {
    metaTitle: "Quiz player",
    back: "Back to the leaderboard",
    memberSince: (date: string) => `Member since ${date}`,
    doctorTalk: "See their Dr. Talk profile",
    statsLabel: "Quiz totals",
    stats: {
      played: "Quizzes played",
      points: "Total marks",
      best: "Best score",
      time: "Total time",
    },
    recentTitle: "Recent quizzes",
    columns: { quiz: "Quiz", score: "Marks", time: "Duration", attempted: "Attempt time" },
    privacy: "Only the first name and last initial are shown. Contact details stay private.",
  },
  home: {
    open: "Play now",
    live: "This week's quiz",
    endsOn: (when: string) => `Open until ${when}`,
    next: (when: string) => `Next quiz starts ${when}`,
    noneScheduled: "The next quiz will be announced soon.",
    leaderboard: "Leaderboard",
  },
} as const;

/** "4:05" for 245 seconds. */
export function clock(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}
