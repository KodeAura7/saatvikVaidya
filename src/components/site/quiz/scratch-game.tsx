"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type PointerEvent } from "react";
import { answerScratchAction } from "@/app/(site)/quiz/actions";
import { quiz as copy } from "@/content/quiz";
import type { ScratchView } from "@/server/quiz/scratch";

const text = copy.daily.scratch;
const CELLS = 9;
/** Patches rubbed before the card gives way. */
const ENOUGH = 5;

export const seal = (
  <svg viewBox="0 0 56 56" aria-hidden="true" focusable="false">
    <circle cx="28" cy="28" r="25" fill="#fff6ca" stroke="#b46d16" strokeWidth="2" />
    <path
      d="M14 32c4-15 13-17 28-18-2 16-10 27-25 22m-2 6c4-10 10-17 19-22"
      fill="#6ca54a"
      stroke="#184b34"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

type Playing = Extract<ScratchView, { state: "playing" }>;

/** The scratch card and, once uncovered, today's question. Answers are checked on the server. */
export function ScratchGame({ view }: { view: Playing }) {
  const router = useRouter();
  const [revealed, setRevealed] = useState(view.wrongOptionIds.length > 0);
  const [rubbed, setRubbed] = useState<ReadonlySet<number>>(new Set());
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function rub(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.buttons === 0) return;
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.getAttribute("data-cell");
    if (cell === null || cell === undefined) return;
    const next = new Set(rubbed).add(Number(cell));
    setRubbed(next);
    if (next.size >= ENOUGH) setRevealed(true);
  }

  function choose(optionId: number) {
    setMessage(null);
    start(async () => {
      const result = await answerScratchAction(optionId);
      if (result.status === "wrong") setMessage(text.wrong);
      else if (result.status === "invalid" || result.status === "signed_out") setMessage(text.error);
      router.refresh();
    });
  }

  if (!revealed) {
    return (
      <div className="lg-playmat">
        <div className="lg-scratch-art">
          {seal}
          <div className="lg-scratch-mask" data-scratch-area aria-hidden="true" onPointerMove={rub} onPointerDown={rub}>
            {Array.from({ length: CELLS }, (_, i) => (
              <i key={i} data-cell={i} className={rubbed.has(i) ? "rubbed" : undefined} />
            ))}
          </div>
        </div>
        <p>{text.hint}</p>
        <button type="button" className="lg-btn primary" onClick={() => setRevealed(true)}>
          {text.reveal}
        </button>
      </div>
    );
  }

  return (
    <div className="lg-challenge">
      <span className="lg-eyebrow">{text.yourClue}</span>
      <h2>{view.question.prompt}</h2>
      <p className="lg-small" data-testid="scratch-tries">
        {text.tries(view.triesLeft, view.nextReward)}
      </p>
      <div className="grid gap-2.5" role="group" aria-label={view.question.prompt}>
        {view.question.options.map((option, index) => {
          const tried = view.wrongOptionIds.includes(option.id);
          return (
            <button
              key={option.id}
              type="button"
              className="lg-btn light justify-start text-left"
              disabled={pending || tried}
              aria-disabled={tried || undefined}
              data-testid="scratch-option"
              onClick={() => choose(option.id)}
            >
              <strong aria-hidden="true">{String.fromCharCode(65 + index)}</strong> {option.text}
              {tried && <span className="lg-small"> ✕</span>}
            </button>
          );
        })}
      </div>
      <p role="status" className="lg-small" data-testid="scratch-message">
        {pending ? text.sending : message}
      </p>
    </div>
  );
}
