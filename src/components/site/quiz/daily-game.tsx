"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition, type CSSProperties } from "react";
import { answerScratchAction } from "@/app/(site)/quiz/actions";
import { quiz as copy } from "@/content/quiz";
import { WHEEL_SEGMENTS, type DailyKind } from "@/lib/scratch";
import type { ScratchView } from "@/server/quiz/scratch";

const text = copy.daily.scratch;
const spinText = copy.daily.spin;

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

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Share of the foil that must be rubbed away before the card gives way. */
const CLEAR_ENOUGH = 0.45;

/** A gold foil you rub off with a finger or the mouse. Reveals itself once enough is gone. */
function ScratchFoil({ onDone }: { onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const moves = useRef(0);
  const done = useRef(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    const wrap = box.current;
    if (!el || !wrap) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = wrap.getBoundingClientRect();
    el.width = Math.round(width * ratio);
    el.height = Math.round(height * ratio);
    const ctx = el.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    const foil = ctx.createLinearGradient(0, 0, width, height);
    foil.addColorStop(0, "#f6d27a");
    foil.addColorStop(0.35, "#e0a93e");
    foil.addColorStop(0.55, "#fbe3a0");
    foil.addColorStop(1, "#d79a2f");
    ctx.fillStyle = foil;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "rgba(255,255,255,0.32)";
    ctx.lineWidth = 2;
    for (let x = -height; x < width; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, height);
      ctx.lineTo(x + height, 0);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(120,70,8,0.55)";
    ctx.font = `800 ${Math.round(height * 0.13)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SCRATCH HERE", width / 2, height / 2);
  }, []);

  const cleared = useCallback(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return 0;
    const { width, height } = el;
    const data = ctx.getImageData(0, 0, width, height).data;
    const step = 12;
    let total = 0;
    let clear = 0;
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        total += 1;
        if (data[(y * width + x) * 4 + 3]! < 40) clear += 1;
      }
    }
    return total ? clear / total : 0;
  }, []);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    setFading(true);
    window.setTimeout(onDone, 350);
  }, [onDone]);

  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function rub(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!last.current || done.current) return;
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const next = point(event);
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "#000"; // opaque: the brush erases fully in one pass
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 38;
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    last.current = next;
    moves.current += 1;
    if (moves.current % 6 === 0 && cleared() >= CLEAR_ENOUGH) finish();
  }

  return (
    <div ref={box} className="lg-scratch-art lg-scratch-real" data-testid="scratch-card">
      {seal}
      <canvas
        ref={canvas}
        aria-hidden="true"
        className={fading ? "lg-foil fading" : "lg-foil"}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          last.current = point(event);
          rub(event);
        }}
        onPointerMove={rub}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
      />
    </div>
  );
}

/** The wheel: turns several times with a long ease-out and lands on `slot`. The pointer ticks while it turns. */
function SpinWheel({ slot, onDone }: { slot: number; onDone: () => void }) {
  const [turn, setTurn] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const finished = useRef(false);
  const timer = useRef<number | null>(null);

  const land = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    setSpinning(false);
    onDone();
  }, [onDone]);

  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), []);

  function spin() {
    if (spinning || finished.current) return;
    const size = 360 / WHEEL_SEGMENTS;
    const jitter = (Math.random() - 0.5) * (size * 0.6);
    const target = 6 * 360 + (360 - (slot * size + size / 2)) + jitter;
    if (reducedMotion()) {
      setTurn(target);
      land();
      return;
    }
    setSpinning(true);
    setTurn(target);
    timer.current = window.setTimeout(land, 5400);
  }

  return (
    <div className="lg-playmat">
      <span
        className={spinning ? "lg-wheel-box lg-wheel-big ticking" : "lg-wheel-box lg-wheel-big"}
        data-testid="spin-wheel"
        aria-hidden="true"
      >
        <span className="lg-wheel-point" />
        <span
          className="lg-wheel"
          style={{ "--turn": `${turn}deg`, transition: spinning ? "transform 5s cubic-bezier(.14,.62,.08,1)" : "none" } as CSSProperties}
          onTransitionEnd={land}
        />
        <span className="lg-wheel-hub">✦</span>
      </span>
      <p>{spinText.hint}</p>
      <button type="button" className="lg-btn primary" onClick={spin} disabled={spinning}>
        {spinning ? spinText.spinning : spinText.spin}
      </button>
    </div>
  );
}

/** Today's card for Scratch & Win or Spin & Win: the cover, then the question. Answers are checked on the server. */
export function DailyGame({ kind, view }: { kind: DailyKind; view: Playing }) {
  const router = useRouter();
  const [revealed, setRevealed] = useState(view.wrongOptionIds.length > 0);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const reveal = useCallback(() => setRevealed(true), []);

  function choose(optionId: number) {
    setMessage(null);
    start(async () => {
      const result = await answerScratchAction(optionId, kind);
      if (result.status === "wrong") setMessage(text.wrong);
      else if (result.status === "invalid" || result.status === "signed_out") setMessage(text.error);
      router.refresh();
    });
  }

  if (!revealed) {
    if (kind === "spin") return <SpinWheel slot={view.slot} onDone={reveal} />;
    return (
      <div className="lg-playmat">
        <ScratchFoil onDone={reveal} />
        <p>{text.hint}</p>
        <button type="button" className="lg-btn primary" onClick={reveal}>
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

/** A practice go on the real card or wheel for people who cannot play for coins yet (signed out, or no quiz finished). */
export function DailyPreview({ kind }: { kind: DailyKind }) {
  const [round, setRound] = useState(0);
  const [done, setDone] = useState(false);
  const finish = useCallback(() => setDone(true), []);
  return (
    <div className="lg-preview" data-testid={kind === "spin" ? "spin-preview" : "scratch-preview"}>
      {kind === "spin" ? <SpinWheel key={round} slot={2} onDone={finish} /> : <ScratchFoil key={round} onDone={finish} />}
      {done && (
        <p role="status" className="lg-small">
          {text.practiceDone}{" "}
          <button
            type="button"
            className="lg-btn light"
            onClick={() => {
              setDone(false);
              setRound((n) => n + 1);
            }}
          >
            {text.practiceAgain}
          </button>
        </p>
      )}
    </div>
  );
}
