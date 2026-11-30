import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, MessagesSquare, PlayCircle, ShieldCheck } from "lucide-react";
import { DoctorTalkSidebar } from "@/components/site/doctor-talk/sidebar";
import { ThreadCard } from "@/components/site/doctor-talk/thread-card";
import { ThreadComposer } from "@/components/site/doctor-talk/thread-forms";
import {
  PageHero,
  PortalSectionTitle,
  PortalShell,
  pillClasses,
} from "@/components/site/portal/page-hero";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { signInPath } from "@/lib/auth-routes";
import { portalPages } from "@/content/portal-pages";
import { threads } from "@/content/threads";
import { getSession } from "@/server/auth/session";
import { SignInGate } from "@/components/site/doctor-talk/sign-in-gate";
import {
  canWrite,
  listThreadCategories,
  listThreads,
  previewThread,
} from "@/server/threads/threads";

const copy = portalPages.doctorTalk;

export const metadata: Metadata = { title: copy.metaTitle };

/**
 * Dr. Talk: the Thread feed. Signed-in members read and like; verified
 * doctors start threads and reply.
 */
export default async function DoctorTalkPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; feed?: string }>;
}) {
  const { category: rawCategory, feed } = await searchParams;
  // "Following": threads by the doctors this member follows.
  const following = feed === "following";
  const session = await getSession();
  const categories = session ? await listThreadCategories() : [];
  // An unknown or hidden category falls back to "Latest".
  const current = following
    ? null
    : (categories.find((category) => category.key === rawCategory)?.key ?? null);
  const writer = session ? await canWrite(session.user.id) : false;
  const items = session
    ? await listThreads(session.user.id, { categoryKey: current, following })
    : [];
  const preview = session ? null : await previewThread();

  return (
    <>
      <PageHero copy={copy.hero} />
      <PortalShell>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_290px]">
          <section aria-labelledby="talk-title" className="min-w-0">
            <PortalSectionTitle
              id="talk-title"
              title={copy.title}
              text={copy.intro}
            />
            {session && writer && (
              <ThreadComposer categories={categories} authorName={session.user.name} />
            )}
            {session ? (
              <>
                <nav aria-label={threads.filtersLabel} className="scrollbar-none mb-5 flex gap-1.5 overflow-x-auto">
                  <Link
                    href="/doctor-talk"
                    aria-current={current === null && !following ? "page" : undefined}
                    className={pillClasses(current === null && !following)}
                  >
                    {threads.latest}
                  </Link>
                  <Link
                    href="/doctor-talk?feed=following"
                    aria-current={following ? "page" : undefined}
                    className={pillClasses(following)}
                  >
                    {threads.following}
                  </Link>
                  {categories.map((category) => (
                    <Link
                      key={category.id}
                      href={`/doctor-talk?category=${encodeURIComponent(category.key)}`}
                      aria-current={category.key === current ? "page" : undefined}
                      className={pillClasses(category.key === current)}
                    >
                      {category.name}
                    </Link>
                  ))}
                </nav>
                {!writer && <p className="mb-4 text-small text-muted">{threads.readOnlyNote}</p>}
                {items.length === 0 ? (
                  <EmptyState
                    icon={<MessagesSquare aria-hidden />}
                    title={following ? threads.followingEmptyTitle : threads.emptyTitle}
                    description={
                      following
                        ? threads.followingEmptyText
                        : writer
                          ? threads.emptyText
                          : threads.emptyReadOnlyText
                    }
                    className="rounded-xl border-solid border-line bg-surface py-14 shadow-card"
                  />
                ) : (
                  <ul className="grid gap-3.5">
                    {items.map((thread) => (
                      <li key={thread.id}>
                        <ThreadCard thread={thread} canLike />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <>
                {preview ? (
                  <>
                    <ThreadCard thread={preview} canLike={false} />
                    <SignInGate next="/doctor-talk" />
                  </>
                ) : (
                  <EmptyState
                    icon={<MessagesSquare aria-hidden />}
                    title={threads.signedOutTitle}
                    description={threads.signedOutText}
                    className="rounded-xl border-solid border-line bg-surface py-14 shadow-card"
                    action={
                      <Link href={signInPath("/doctor-talk")} className={buttonClasses({})}>
                        {threads.signIn}
                      </Link>
                    }
                  />
                )}
              </>
            )}
          </section>
          <DoctorTalkSidebar
            icons={{
              doctors: <BadgeCheck aria-hidden />,
              standard: <ShieldCheck aria-hidden />,
              talks: <PlayCircle aria-hidden />,
            }}
          />
        </div>
      </PortalShell>
    </>
  );
}
