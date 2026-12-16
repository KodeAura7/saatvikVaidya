import type { Metadata } from "next";
import { FeedbackGallery } from "@/components/site/feedback/feedback-gallery";
import { DeskIntro } from "@/components/site/v10/desk-intro";
import { portalPages } from "@/content/portal-pages";
import { getFeedbackContent } from "@/server/content/pages";

const copy = portalPages.feedback;

export const metadata: Metadata = { title: copy.metaTitle };

/** Real Feedback (U.13): the published Feedback rows, originals in a modal. */
export default async function FeedbackPage() {
  const items = await getFeedbackContent();
  return (
    <>
      <DeskIntro eyebrow={copy.v3.eyebrow} title={copy.v3.title}>
        {copy.v3.intro}
      </DeskIntro>
      <FeedbackGallery items={items} />
    </>
  );
}
