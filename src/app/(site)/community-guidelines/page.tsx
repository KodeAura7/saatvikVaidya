import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/site/page-hero";
import { ButtonArrow, buttonClasses } from "@/components/ui/button";
import { communityGuidelines as copy } from "@/content/community-guidelines";

export const metadata: Metadata = { title: copy.metaTitle };

/** The Community Guidelines, linked from the Dr. Talk composer. Open to everyone. */
export default function CommunityGuidelinesPage() {
  return (
    <>
      <PageHero eyebrow={copy.eyebrow} title={copy.title} />
      <div className="shell section-y">
        <article className="mx-auto max-w-2xl">
          <p className="text-body-lg text-muted">{copy.lead}</p>
          {copy.sections.map((section) => (
            <section key={section.heading} className="mt-8">
              <h2 className="text-h3 text-ink">{section.heading}</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-body text-muted">
                {section.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </section>
          ))}
          <Link href={copy.backHref} className={buttonClasses({ variant: "secondary", className: "mt-8" })}>
            {copy.back}
            <ButtonArrow />
          </Link>
        </article>
      </div>
    </>
  );
}
