import type { Metadata } from "next";
import { DailyRoom } from "@/components/site/quiz/daily-room";
import { quiz as copy } from "@/content/quiz";

export const metadata: Metadata = { title: copy.daily.spin.metaTitle };

/** Spin & Win: the same question and coins as Scratch & Win, behind a spinning wheel. */
export default function SpinPage() {
  return <DailyRoom kind="spin" />;
}
