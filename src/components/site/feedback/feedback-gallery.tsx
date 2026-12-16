"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Modal, ModalContent, ModalTrigger } from "@/components/ui/modal";
import { portalPages } from "@/content/portal-pages";
import type { FeedbackCardItem } from "@/server/content/pages";

const copy = portalPages.feedback;
const text = copy.v3;

type Language = "all" | "english" | "hindi";

/** A letter is Hindi when its words use Devanagari; otherwise English. */
const isHindi = (item: FeedbackCardItem) =>
  /[ऀ-ॿ]/.test(`${item.quote} ${item.caption} ${item.badge}`);

/**
 * Real Feedback gallery in the client's v10 markup (`.svf-*`): language
 * filter, previous / next buttons, a sideways rail of letter cards and the
 * count. "Read full letter" opens the original in a modal.
 */
export function FeedbackGallery({ items }: { items: FeedbackCardItem[] }) {
  const [language, setLanguage] = useState<Language>("all");
  const rail = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const shown = items.filter(
    (item) =>
      language === "all" || (language === "hindi") === isHindi(item),
  );

  const syncEdges = () => {
    const el = rail.current;
    if (!el) return;
    setEdge({
      start: el.scrollLeft <= 4,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  };
  const move = (direction: -1 | 1) => {
    const el = rail.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  };

  const options: { id: Language; label: string }[] = [
    { id: "all", label: text.all },
    { id: "english", label: text.english },
    { id: "hindi", label: text.hindi },
  ];

  return (
    <section className="sx-wrap sx-desk svf-wrap" aria-label={text.galleryLabel}>
      <div className="svf-bar">
        <div className="sx-feedback-filters" role="group" aria-label={text.languageLabel}>
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={language === option.id}
              onClick={() => setLanguage(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="svf-controls">
          <button
            type="button"
            aria-label={text.previous}
            disabled={edge.start}
            onClick={() => move(-1)}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label={text.next}
            disabled={edge.end || shown.length === 0}
            onClick={() => move(1)}
          >
            ›
          </button>
        </div>
      </div>
      <div
        ref={rail}
        className="svf-rail"
        tabIndex={0}
        aria-label={text.railLabel}
        onScroll={syncEdges}
      >
        {shown.map((item) => (
          <LetterCard key={item.key} item={item} />
        ))}
      </div>
      <p className="svf-count" role="status">
        {text.count(shown.length)}
      </p>
    </section>
  );
}

function LetterCard({ item }: { item: FeedbackCardItem }) {
  const language = isHindi(item) ? text.hindi : text.english;
  return (
    <Modal>
      <article className="svf-card">
        <ModalTrigger asChild>
          <button
            type="button"
            className="svf-cover"
            aria-label={text.enlarge(language)}
          >
            <Image
              src={item.imageSrc}
              alt={item.imageAlt}
              width={600}
              height={800}
              sizes="(min-width: 1100px) 520px, 84vw"
            />
          </button>
        </ModalTrigger>
        <div className="svf-copy">
          <span className="sx-eyebrow">{text.kicker(language)}</span>
          <h2>{item.quote}</h2>
          <ModalTrigger asChild>
            <button type="button" className="sx-inline">
              {text.readFull}
            </button>
          </ModalTrigger>
        </div>
      </article>
      <ModalContent
        title={copy.modalTitle}
        description={copy.modalText}
        className="sm:w-[min(560px,calc(100%-40px))]"
      >
        <Image
          src={item.imageSrc}
          alt={item.imageAlt}
          width={1200}
          height={1600}
          sizes="(min-width: 560px) 500px, 100vw"
          className="h-auto w-full rounded-[13px] border border-line"
        />
      </ModalContent>
    </Modal>
  );
}
