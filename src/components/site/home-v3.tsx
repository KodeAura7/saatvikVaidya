import Image from "next/image";
import Link from "next/link";
import {
  BookOpen,
  ClipboardPlus,
  Coins,
  Heart,
  Leaf,
  MessagesSquare,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Star,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { homeV3 } from "@/content/home";

type Tone = "dark" | "gold" | "orange" | "green" | "blue";

const tileIcons: Record<string, LucideIcon> = {
  talk: MessagesSquare,
  courses: BookOpen,
  launch: Leaf,
  brands: ShoppingBag,
  partner: ShieldCheck,
  feedback: Heart,
};

const tileTone: Record<Tone, { card: string; icon: string; body: string }> = {
  dark: { card: "bg-forest text-white border-transparent", icon: "bg-gold-soft text-gold-ink", body: "text-forest-ink" },
  gold: { card: "bg-wash-gold text-ink border-gold/40", icon: "bg-gold-soft text-gold-ink", body: "text-muted" },
  orange: { card: "bg-wash-orange text-ink border-orange/30", icon: "bg-orange-soft text-orange-ink", body: "text-muted" },
  green: { card: "bg-wash-green text-ink border-brand/20", icon: "bg-brand-soft text-brand", body: "text-muted" },
  blue: { card: "bg-wash-blue text-ink border-blue/25", icon: "bg-blue-soft text-blue", body: "text-muted" },
};

/** "What brings you here?": six tinted links into the main areas. */
export function HomeTiles() {
  const text = homeV3.tiles;
  return (
    <section id="explore-saatvik" aria-labelledby="tiles-title" className="section-y">
      <div className="shell">
        <p className="text-label text-muted uppercase">{text.eyebrow}</p>
        <h2 id="tiles-title" className="title-serif mt-2 mb-6 text-h2 text-brand-dark">
          {text.title}
        </h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {text.items.map((item) => {
            const Icon = tileIcons[item.key];
            const tone = tileTone[item.tone];
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex h-full min-h-40 flex-col gap-2 rounded-lg border p-4 transition motion-safe:hover:-translate-y-0.5 sm:p-5",
                    tone.card,
                  )}
                >
                  <span
                    aria-hidden
                    className={cn("grid size-11 place-items-center rounded-button", tone.icon)}
                  >
                    <Icon className="size-5" />
                  </span>
                  <h3 className="mt-2 text-h4">{item.title}</h3>
                  <p className={cn("text-small", tone.body)}>{item.body}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

const deskIcons: Record<string, LucideIcon> = {
  coins: Coins,
  patient: ClipboardPlus,
  tool: Stethoscope,
  quiz: Star,
  orders: PackageCheck,
};

/** The dark green practice desk panel. Unbuilt items show "Soon". */
export function HomeDesk() {
  const text = homeV3.desk;
  const row =
    "flex min-h-12 items-center gap-3 rounded-md border border-white/25 px-4 text-small font-bold text-white";
  return (
    <section aria-labelledby="desk-title" className="pb-2">
      <div className="shell">
        <div className="grid gap-6 rounded-2xl bg-forest p-6 text-white sm:p-8 md:grid-cols-[1fr_1.3fr] md:items-center">
          <div>
            <p className="text-label text-gold-light uppercase">{text.eyebrow}</p>
            <h2 id="desk-title" className="title-serif mt-2 text-page-title">
              {text.title}
            </h2>
            <p className="mt-3 max-w-sm text-body-lg text-forest-ink">{text.body}</p>
          </div>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {text.items.map((item) => {
              const Icon = deskIcons[item.key];
              const inner = (
                <>
                  <Icon aria-hidden className="size-4.5 shrink-0 text-gold-light" />
                  <span>{item.label}</span>
                  {"soon" in item && item.soon && (
                    <span className="ml-auto rounded-sm bg-gold-soft px-1.5 py-0.5 text-[11px] leading-none font-extrabold text-gold-ink">
                      {text.soon}
                    </span>
                  )}
                </>
              );
              return (
                <li key={item.key}>
                  {"href" in item && item.href ? (
                    <Link href={item.href} className={cn(row, "transition hover:bg-white/10")}>
                      {inner}
                    </Link>
                  ) : (
                    <span aria-disabled="true" className={cn(row, "opacity-80")}>
                      {inner}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

function FeatureCard({
  card,
  tone,
}: {
  card: { eyebrow: string; title: string; body: string; cta: string; href: string };
  tone: string;
}) {
  return (
    <Link
      href={card.href}
      className={cn(
        "flex flex-col gap-2 rounded-lg border p-5 transition motion-safe:hover:-translate-y-0.5 sm:p-7",
        tone,
      )}
    >
      <p className="text-label text-muted uppercase">{card.eyebrow}</p>
      <h2 className="title-serif text-h3 text-brand-dark">{card.title}</h2>
      <p className="text-body-lg text-ink/80">{card.body}</p>
      <span className="mt-2 w-fit border-b border-brand pb-0.5 text-small font-bold text-brand">
        {card.cta}
      </span>
    </Link>
  );
}

/** Saatvik Live and 20:20 League cards, then the brand story card. */
export function HomeFeatureCards() {
  const { live, league, story } = homeV3;
  return (
    <section aria-label="More from Saatvik" className="section-y">
      <div className="shell grid gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          <FeatureCard card={live} tone="bg-wash-gold border-gold/40" />
          <FeatureCard card={league} tone="bg-wash-green border-brand/20" />
        </div>
        <Link
          href={story.href}
          className="grid items-center gap-5 rounded-lg border border-gold/40 bg-hero-light p-5 transition motion-safe:hover:-translate-y-0.5 sm:p-7 md:grid-cols-[220px_1fr]"
        >
          <Image
            src="/media/home/brand-story.webp"
            alt={story.photoAlt}
            width={1200}
            height={1500}
            sizes="220px"
            className="mx-auto h-auto w-40 rounded-md md:w-full"
          />
          <div>
            <p className="text-label text-muted uppercase">{story.eyebrow}</p>
            <h2 className="title-serif mt-2 text-h3 text-brand-dark">{story.title}</h2>
            <p className="mt-2 max-w-xl text-body-lg text-ink/80">{story.body}</p>
            <span className="mt-3 inline-block border-b border-brand pb-0.5 text-small font-bold text-brand">
              {story.cta}
            </span>
          </div>
        </Link>
      </div>
    </section>
  );
}
