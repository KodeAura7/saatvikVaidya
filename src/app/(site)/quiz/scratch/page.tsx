import type { Metadata } from "next";
import { DailyRoom } from "@/components/site/quiz/daily-room";
import { quiz as copy } from "@/content/quiz";

export const metadata: Metadata = { title: copy.daily.scratch.metaTitle };

/** Scratch & Win: today's card, one question from a quiz the player has finished. */
export default function ScratchPage() {
  return <DailyRoom kind="scratch" />;
}
