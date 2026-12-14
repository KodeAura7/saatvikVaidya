// `pnpm db:seed:quizzes`: adds sample quizzes (titles end "(sample)") open for
// 7 days from now, plus two opening soon, one or more per quiz category, so
// /quiz can be checked against the design. Questions are copied from an
// existing quiz that has ten. Safe to re-run: a title is only added once.
import { existsSync } from "node:fs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
const db = new PrismaClient({ adapter: new PrismaMariaDb(url) });

const DAY = 24 * 3600_000;
const samples: { title: string; description: string; category: string; startsInDays: number; glyph?: string }[] = [
  { title: "Ayurveda Foundations (sample)", description: "Ten questions on the basics of Ayurveda.", category: "ayurveda-basics", startsInDays: 0 },
  { title: "Samhita Reading (sample)", description: "Classical texts and how doctors read them.", category: "ayurveda-basics", startsInDays: 0 },
  { title: "Know Your Prakriti (sample)", description: "Vata, pitta and kapha in everyday practice.", category: "dosha-prakriti", startsInDays: 0 },
  { title: "Dosha Imbalance Signs (sample)", description: "Spot the signs of an imbalance.", category: "dosha-prakriti", startsInDays: 0 },
  { title: "Common Herbs (sample)", description: "Herbs from the Indian kitchen and clinic.", category: "herbs-formulations", startsInDays: 0 },
  { title: "Classical Formulations (sample)", description: "Choornas, vatis and asavas.", category: "herbs-formulations", startsInDays: 0 },
  { title: "Ritucharya (sample)", description: "Eating and living with the seasons.", category: "diet-lifestyle", startsInDays: 0 },
  { title: "Dinacharya Basics (sample)", description: "A daily routine, step by step.", category: "diet-lifestyle", startsInDays: 0 },
  { title: "Panchakarma Primer (sample)", description: "The five karmas, opening next week.", category: "ayurveda-basics", startsInDays: 7 },
  { title: "Rasayana Therapy (sample)", description: "Rejuvenation, opening next week.", category: "herbs-formulations", startsInDays: 7 },
];

async function main(): Promise<void> {
  const source = await db.quiz.findFirst({
    where: { questions: { some: {} } },
    orderBy: { id: "asc" },
    include: { questions: { orderBy: { sortOrder: "asc" }, include: { options: { orderBy: { sortOrder: "asc" } } } } },
  });
  if (!source || source.questions.length !== 10) throw new Error("Need an existing quiz with ten questions to copy (run pnpm db:seed:demo).");
  const categories = new Map((await db.quizCategory.findMany()).map((c) => [c.key, c.id]));
  const now = new Date();
  let created = 0;
  for (const [n, sample] of samples.entries()) {
    if (await db.quiz.findFirst({ where: { title: sample.title }, select: { id: true } })) continue;
    const startsAt = new Date(now.getTime() + sample.startsInDays * DAY - 3600_000);
    const ordered = [...source.questions.slice(n % 10), ...source.questions.slice(0, n % 10)];
    await db.quiz.create({
      data: {
        title: sample.title,
        description: sample.description,
        categoryId: categories.get(sample.category) ?? null,
        active: true,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 7 * DAY),
        passPercent: 60,
        questions: {
          create: ordered.map((q, i) => ({
            sortOrder: i,
            prompt: q.prompt,
            points: q.points,
            explanation: q.explanation,
            options: { create: q.options.map((o) => ({ sortOrder: o.sortOrder, text: o.text, isCorrect: o.isCorrect })) },
          })),
        },
      },
    });
    created += 1;
  }
  console.info(`Sample quizzes: ${created} created, ${samples.length - created} already there.`);
}

main().finally(() => db.$disconnect());
