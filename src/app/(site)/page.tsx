import { HeroSection } from "@/components/site/hero-section";
import { HomeDesk, HomeFeatureCards, HomeTiles } from "@/components/site/home-v3";
import { getSession } from "@/server/auth/session";

export const metadata = {
  title: "Saatvik Vaidya",
};

/**
 * The UI v3 homepage (client's v10 mockup, docs/mockup-v3/): the light hero,
 * the "What brings you here?" tiles, the practice desk, the Live and League
 * cards and the brand story. It replaces the v2 stack of sections (community,
 * reels, launch, brands, courses, coins, feedback, track, why, final CTA);
 * those pages and their components still exist and are linked from the nav.
 * The admin's homepage section editor still saves, but no longer drives this
 * page (see docs/PROGRESS.md).
 */
export default async function HomePage() {
  const session = await getSession();
  return (
    <div className="sx-wrap sx-home-wrap">
      <HeroSection isSignedIn={!!session} />
      <HomeTiles />
      <HomeDesk />
      <HomeFeatureCards />
    </div>
  );
}
