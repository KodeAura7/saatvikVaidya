import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BadgeCheck, MessagesSquare, Users } from "lucide-react";
import { FollowButton } from "@/components/site/doctor-talk/follow-button";
import { ThreadCard } from "@/components/site/doctor-talk/thread-card";
import {
  PortalShell,
  pillClasses,
  portalCardClasses,
} from "@/components/site/portal/page-hero";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { signInPath } from "@/lib/auth-routes";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { profilePath, profilePinLimit, type PersonView } from "@/lib/threads";
import { portalPages } from "@/content/portal-pages";
import { threads } from "@/content/threads";
import { getSession } from "@/server/auth/session";
import { listPeople, readProfile } from "@/server/threads/follows";
import { listThreads } from "@/server/threads/threads";

const copy = threads.people;
const tabs = ["posts", "followers", "following"] as const;
type Tab = (typeof tabs)[number];

export const metadata: Metadata = { title: portalPages.doctorTalk.metaTitle };

/**
 * A verified doctor's Dr. Talk profile: their threads, followers and the
 * doctors they follow, with Follow / Unfollow. Members only, like the feed.
 */
export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id: rawId } = await params;
  const { tab: rawTab } = await searchParams;
  const id = decodeURIComponent(rawId);
  const session = await getSession();
  if (!session) redirect(signInPath(profilePath(id)));
  const profile = await readProfile(session.user.id, id);
  if (!profile) notFound();
  const tab: Tab = tabs.includes(rawTab as Tab) ? (rawTab as Tab) : "posts";
  const base = profilePath(profile.id);

  const tabItems: { key: Tab; label: string; count: number }[] = [
    { key: "posts", label: copy.tabPosts, count: profile.postCount },
    {
      key: "followers",
      label: copy.tabFollowers,
      count: profile.followerCount,
    },
    {
      key: "following",
      label: copy.tabFollowing,
      count: profile.followingCount,
    },
  ];

  return (
    <PortalShell>
      <div className="mx-auto max-w-3xl">
        <Link
          href="/doctor-talk"
          className="mb-4 inline-flex min-h-11 items-center text-small font-bold text-brand"
        >
          ← {threads.back}
        </Link>

        <section
          aria-labelledby="profile-name"
          className={cn(portalCardClasses, "p-6 max-sm:p-4")}
        >
          <div className="flex items-center gap-4 max-sm:items-start">
            <Avatar
              name={profile.name}
              size="lg"
              decorative
              className="size-18 rounded-[20px] text-h3 max-sm:size-14 max-sm:rounded-[16px]"
            />
            <div className="min-w-0 flex-1">
              <h1
                id="profile-name"
                className="flex items-center gap-2 text-h3 text-ink"
              >
                <span className="break-words">{profile.name}</span>
                <BadgeCheck
                  aria-label={threads.doctorBadge}
                  role="img"
                  className="size-5 shrink-0 fill-orange-strong text-orange-strong [&_path:last-child]:stroke-surface"
                />
              </h1>
              <p className="mt-0.5 text-small text-muted">
                {copy.role} ·{" "}
                {copy.memberSince(formatDate(new Date(profile.memberSince)))}
              </p>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-small text-ink">
                <Link href={base} className="hover:text-brand hover:underline">
                  <strong>{profile.postCount}</strong>{" "}
                  {copy.postsWord(profile.postCount)}
                </Link>
                <Link
                  href={`${base}?tab=followers`}
                  className="hover:text-brand hover:underline"
                >
                  <strong>{profile.followerCount}</strong>{" "}
                  {copy.followersWord(profile.followerCount)}
                </Link>
                <Link
                  href={`${base}?tab=following`}
                  className="hover:text-brand hover:underline"
                >
                  <strong>{profile.followingCount}</strong> {copy.followingWord}
                </Link>
              </p>
            </div>
            {!profile.isMe && (
              <div className="shrink-0 max-sm:hidden">
                <FollowButton
                  userId={profile.id}
                  name={profile.name}
                  following={profile.followedByMe}
                />
              </div>
            )}
          </div>
          {profile.isMe ? (
            <p className="mt-4 text-small text-muted">{copy.editHint}</p>
          ) : (
            <div className="mt-4 sm:hidden [&_button]:w-full">
              <FollowButton
                userId={profile.id}
                name={profile.name}
                following={profile.followedByMe}
              />
            </div>
          )}
          {!profile.isMe && !profile.followedByMe && (
            <p className="mt-3 text-xs text-muted">{copy.followHint}</p>
          )}
        </section>

        <nav
          aria-label={copy.tabsLabel}
          className="my-5 scrollbar-none flex gap-1.5 overflow-x-auto"
        >
          {tabItems.map((item) => (
            <Link
              key={item.key}
              href={item.key === "posts" ? base : `${base}?tab=${item.key}`}
              aria-current={item.key === tab ? "page" : undefined}
              className={pillClasses(item.key === tab)}
            >
              {item.label} ({item.count})
            </Link>
          ))}
        </nav>

        {tab === "posts" ? (
          <Posts
            viewerId={session.user.id}
            authorId={profile.id}
            isMe={profile.isMe}
          />
        ) : (
          <People
            viewerId={session.user.id}
            profileId={profile.id}
            list={tab}
            label={
              tab === "followers"
                ? copy.followersOf(profile.name)
                : copy.followingOf(profile.name)
            }
          />
        )}
      </div>
    </PortalShell>
  );
}

async function Posts({
  viewerId,
  authorId,
  isMe,
}: {
  viewerId: string;
  authorId: string;
  isMe: boolean;
}) {
  const items = await listThreads(viewerId, { authorId });
  if (items.length === 0) {
    return (
      <EmptyState
        icon={<MessagesSquare aria-hidden />}
        title={copy.noPosts}
        className="rounded-xl border-solid border-line bg-surface py-12 shadow-card"
      />
    );
  }
  const pinnedCount = items.filter((thread) => thread.profilePinned).length;
  return (
    <div className="dt-desk ds-desk dt-embed ds-feedlist">
      {items.map((thread) => (
        <ThreadCard
          key={thread.id}
          thread={thread}
          canLike
          context="profile"
          canProfilePin={isMe}
          profilePinFull={pinnedCount >= profilePinLimit}
        />
      ))}
    </div>
  );
}

async function People({
  viewerId,
  profileId,
  list,
  label,
}: {
  viewerId: string;
  profileId: string;
  list: "followers" | "following";
  label: string;
}) {
  const people = await listPeople(viewerId, profileId, list);
  if (people.length === 0) {
    return (
      <EmptyState
        icon={<Users aria-hidden />}
        title={list === "followers" ? copy.noFollowers : copy.noFollowing}
        className="rounded-xl border-solid border-line bg-surface py-12 shadow-card"
      />
    );
  }
  return (
    <ul
      aria-label={label}
      className={cn(portalCardClasses, "divide-y divide-line")}
    >
      {people.map((person) => (
        <li key={person.id}>
          <PersonRow person={person} viewerId={viewerId} />
        </li>
      ))}
    </ul>
  );
}

function PersonRow({
  person,
  viewerId,
}: {
  person: PersonView;
  viewerId: string;
}) {
  const name = (
    <span className="flex min-w-0 items-center gap-1.5 font-extrabold text-ink">
      <span className="truncate">{person.name}</span>
      {person.isDoctor && (
        <BadgeCheck
          aria-label={threads.doctorBadge}
          role="img"
          className="size-4 shrink-0 fill-orange-strong text-orange-strong [&_path:last-child]:stroke-surface"
        />
      )}
    </span>
  );
  return (
    <div className="flex min-h-16 items-center gap-3 px-4 py-2.5">
      <Avatar name={person.name} size="md" decorative />
      <div className="min-w-0 flex-1 text-small">
        {person.isDoctor ? (
          <Link
            href={profilePath(person.id)}
            className="block hover:[&_span]:text-brand"
          >
            {name}
          </Link>
        ) : (
          name
        )}
        <p className="text-xs text-muted">
          {person.id === viewerId
            ? copy.youLabel
            : person.isDoctor
              ? copy.role
              : copy.member}
        </p>
      </div>
      {person.isDoctor && person.id !== viewerId && (
        <FollowButton
          userId={person.id}
          name={person.name}
          following={person.followedByMe}
          size="sm"
        />
      )}
    </div>
  );
}
