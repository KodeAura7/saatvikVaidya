"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { checkPracticeAction } from "@/app/(site)/quiz/actions";
import { quiz as copy } from "@/content/quiz";
import { cn } from "@/lib/cn";
import type { PracticeCheck, PracticeQuestion } from "@/server/quiz/view";

const text = copy.practice;

/** The untimed warm-up: pick an answer, Check answer, then Next question. Nothing is saved or scored. */
export function PracticePlayer({ questions }: { questions: PracticeQuestion[] }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [result, setResult] = useState<PracticeCheck | null>(null);
  const [right, setRight] = useState(0);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  const finished = index >= questions.length;
  const question = questions[index];

  function check() {
    if (!question || picked === null) return;
    setError(false);
    start(async () => {
      const answer = await checkPracticeAction(question.id);
      if (!answer) return setError(true);
      setResult(answer);
      if (answer.correctOptionId === picked) setRight((n) => n + 1);
    });
  }

  function next() {
    setIndex((n) => n + 1);
    setPicked(null);
    setResult(null);
  }

  return (
    <section className="lg-practice" aria-labelledby="practice-kicker">
      <div className="lg-practice-head">
        <span id="practice-kicker" className="lg-eyebrow">
          {text.kicker}
        </span>
        <span className="lg-badge">{text.badge}</span>
      </div>
      <div className="lg-practice-bar" aria-hidden="true">
        <i style={{ width: `${(Math.min(index + (result ? 1 : 0), questions.length) / questions.length) * 100}%` }} />
      </div>

      {finished || !question ? (
        <div data-testid="practice-done">
          <h1>{text.done}</h1>
          <p>{text.doneLead(right, questions.length)}</p>
          <div className="lg-actions">
            <Link href="/quiz/practice" className="lg-btn primary" prefetch={false}>
              {text.again}
            </Link>
            <Link href="/quiz" className="lg-btn light">
              {text.exit}
            </Link>
          </div>
        </div>
      ) : (
        <div>
          <p className="lg-eyebrow" data-testid="practice-counter">
            {text.question(index + 1, questions.length)}
          </p>
          <h1>{question.prompt}</h1>
          <div className="lg-practice-options" role="group" aria-label={question.prompt}>
            {question.options.map((option, optionIndex) => {
              const isRight = result?.correctOptionId === option.id;
              const isWrong = result && picked === option.id && !isRight;
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={result !== null || pending}
                  aria-pressed={picked === option.id}
                  className={cn("lg-practice-option", picked === option.id && "picked", isRight && "right", isWrong && "wrong")}
                  data-testid="practice-option"
                  onClick={() => setPicked(option.id)}
                >
                  <span aria-hidden="true">{String.fromCharCode(65 + optionIndex)}</span>
                  {option.text}
                </button>
              );
            })}
          </div>
          {result && (
            <div className="lg-practice-answer" role="status" data-testid="practice-answer">
              <strong>{text.correct(question.options.find((o) => o.id === result.correctOptionId)?.text ?? "")}</strong>
              <p>{result.explanation ?? (picked === result.correctOptionId ? text.right : "")}</p>
            </div>
          )}
          {error && <p role="alert" className="lg-small">{text.error}</p>}
          <div className="lg-actions">
            {result ? (
              <button type="button" className="lg-btn primary" onClick={next}>
                {text.next}
              </button>
            ) : (
              <button type="button" className="lg-btn primary" disabled={picked === null || pending} onClick={check}>
                {pending ? text.checking : text.check}
              </button>
            )}
            <Link href="/quiz" className="lg-btn light">
              {text.exit}
            </Link>
          </div>
        </div>
      )}
      <p className="lg-small">{text.note}</p>
    </section>
  );
}
