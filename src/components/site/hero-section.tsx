import Image from "next/image";
import Link from "next/link";
import { buttonClasses, ButtonArrow } from "@/components/ui/button";
import { homeV3 } from "@/content/home";

const text = homeV3.hero;

/**
 * UI v3 home hero (client's v10 mockup): a light gold-wash card with the
 * doctor-first headline, two actions and the community photo. It keeps the
 * `#top` anchor the logo and skip links use.
 */
export function HeroSection({ isSignedIn }: { isSignedIn: boolean }) {
  void isSignedIn;
  return (
    <section id="top" aria-labelledby="hero-title" className="pt-4 pb-2 sm:pt-6 md:pt-8">
      <div className="shell">
        <div className="grid overflow-hidden rounded-2xl border border-gold/30 bg-hero-light md:grid-cols-[1fr_1.15fr] md:items-center md:gap-6">
          <div className="p-5 sm:p-8 md:py-10 md:pr-0 md:pl-9">
            <p className="text-label text-brand-mid uppercase">{text.eyebrow}</p>
            <h1
              id="hero-title"
              className="mt-3 text-serif-hero text-brand-dark text-balance"
            >
              {text.title}{" "}
              <em className="text-orange-ink">{text.emphasis}</em>
            </h1>
            <p className="mt-4 max-w-md text-body-lg text-ink/80">{text.body}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/doctor-talk"
                className={buttonClasses({ variant: "dark" })}
              >
                {text.primary}
              </Link>
              <Link
                href="/courses"
                className={buttonClasses({ variant: "secondary" })}
              >
                {text.secondary}
                <ButtonArrow />
              </Link>
            </div>
          </div>
          <figure className="relative m-3 overflow-hidden rounded-xl bg-brand md:m-4">
            <Image
              src="/media/home/community-campaign.webp"
              alt={text.photoAlt}
              width={1254}
              height={1254}
              priority
              sizes="(min-width: 820px) 55vw, 100vw"
              className="aspect-2/1 w-full object-cover object-[50%_72%] md:aspect-47/20 md:object-[50%_75%]"
            />
            <figcaption className="flex items-center justify-between gap-3 bg-brand px-4 py-3 text-white">
              <span className="text-label text-gold-light uppercase">
                {text.captionLabel}
              </span>
              <span className="font-display text-base sm:text-xl">
                {text.captionLine}
              </span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
