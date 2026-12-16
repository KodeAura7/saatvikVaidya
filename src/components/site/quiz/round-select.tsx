"use client";

import { useRef } from "react";
import { quiz as copy } from "@/content/quiz";

const text = copy.v3;

/** The round picker on the leaderboard: a plain GET form that submits itself when the choice changes. */
export function RoundSelect({ rounds, current }: { rounds: { id: number; title: string }[]; current: number }) {
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} method="get" action="/quiz" className="lg-standing-select" data-testid="round-form">
      <label htmlFor="lg-round">{text.roundLabel}</label>
      <select id="lg-round" name="round" defaultValue={String(current)} onChange={() => form.current?.requestSubmit()}>
        {rounds.map((round) => (
          <option key={round.id} value={round.id}>
            {round.title}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit" className="lg-btn light">
          {text.roundShow}
        </button>
      </noscript>
    </form>
  );
}
