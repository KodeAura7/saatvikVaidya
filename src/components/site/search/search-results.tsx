import Link from "next/link";
import { BadgeCheck, GraduationCap, MessageCircle } from "lucide-react";
import { pillClasses, portalCardClasses } from "@/components/site/portal/page-hero";
import { EbookCover } from "@/components/site/ebooks/ebook-cover";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonArrow } from "@/components/ui/button";
import { catalogue } from "@/content/catalogue";
import { cn } from "@/lib/cn";
import { formatDateTime, formatPaise } from "@/lib/format";
import type { CourseHit, EbookHit, InfluencerHit, SearchType, ThreadHit } from "@/server/search/search";

const text = catalogue.search;

/** The /search address for words and a tab ("all" is the default, so left out). */
export function searchHref(q: string, type: SearchType = "all"): string {
  const query = new URLSearchParams({ q });
  if (type !== "all") query.set("type", type);
  return `/search?${query.toString()}`;
}

export type SearchTab = { type: SearchType; count: number | null };

/**
 * Category tabs under the search field: All, Influencers, Products, Courses, eBooks and
 * Dr. Talk, each with its number of results (none for a tab the viewer
 * can't search, such as Dr. Talk when signed out). Scrolls sideways on phones.
 */
export function SearchTabs({
  q,
  current,
  tabs,
}: {
  q: string;
  current: SearchType;
  tabs: SearchTab[];
}) {
  return (
    <nav aria-label={text.tabsLabel} className="scrollbar-none -mx-1 mt-5 flex gap-1.5 overflow-x-auto px-1 pb-1">
      {tabs.map(({ type, count }) => {
        const name = text.tabs[type];
        const active = type === current;
        return (
          <Link
            key={type}
            href={searchHref(q, type)}
            aria-current={active ? "page" : undefined}
            className={pillClasses(active)}
          >
            {count === null ? name : text.tabCount(name, count)}
          </Link>
        );
      })}
    </nav>
  );
}

/** A titled group on the "All" tab, with a link to its own tab. */
export function SearchGroup({
  id,
  title,
  href,
  children,
}: {
  id: string;
  title: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-9 first:mt-0">
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 id={id} className="font-heading text-[20px] leading-[1.15] font-extrabold tracking-[-0.03em] text-ink md:text-[22px]">
          {title}
        </h2>
        <Link
          href={href}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-small font-black text-brand underline-offset-4 hover:underline"
        >
          {text.seeAll(title)}
          <ButtonArrow />
        </Link>
      </div>
      {children}
    </section>
  );
}

const rowClasses = cn(
  portalCardClasses,
  "flex gap-3.5 p-4 transition-colors hover:border-brand/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
);

const iconClasses = "grid size-11 shrink-0 place-items-center rounded-md bg-brand-soft text-brand";

export function CourseResults({ items, label }: { items: CourseHit[]; label: string }) {
  return (
    <ul aria-label={label} className="grid gap-3 md:grid-cols-2">
      {items.map((course) => (
        <li key={course.key}>
          <Link href={course.href} className={rowClasses}>
            <span aria-hidden className={iconClasses}>
              <GraduationCap className="size-5" />
            </span>
            <span className="grid min-w-0 gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <Badge variant="orange">{course.tag}</Badge>
                {course.pricePaise !== null && (
                  <span className="text-small font-extrabold text-ink">{formatPaise(course.pricePaise)}</span>
                )}
              </span>
              <span className="font-heading text-base leading-snug font-extrabold text-ink">{course.title}</span>
              {course.instructor && (
                <span className="text-xs font-bold text-muted">{text.by(course.instructor)}</span>
              )}
              <span className="line-clamp-2 text-small text-muted">{course.body}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function EbookResults({ items, label }: { items: EbookHit[]; label: string }) {
  return (
    <ul aria-label={label} className="grid gap-3 md:grid-cols-2">
      {items.map((ebook) => (
        <li key={ebook.id}>
          <Link href={ebook.href} className={rowClasses}>
            <div aria-hidden className="w-16 shrink-0">
              <EbookCover src={ebook.cover} />
            </div>
            <span className="grid min-w-0 content-start gap-1">
              <span className="font-heading text-base leading-snug font-extrabold text-ink">{ebook.title}</span>
              {ebook.author && <span className="text-xs font-bold text-muted">{text.by(ebook.author)}</span>}
              <span className="line-clamp-2 text-small text-muted">{ebook.description}</span>
              <span className="text-small font-extrabold text-brand">
                {ebook.isFree ? text.free : formatPaise(ebook.pricePaise)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ThreadResults({ items, label }: { items: ThreadHit[]; label: string }) {
  return (
    <ul aria-label={label} className="grid gap-3">
      {items.map((thread) => (
        <li key={thread.id}>
          <Link href={`/doctor-talk/${thread.id}`} className={cn(rowClasses, "flex-col gap-2.5")}>
            <span className="flex items-center gap-2.5">
              <Avatar name={thread.authorName} size="sm" decorative />
              <span className="grid min-w-0">
                <span className="truncate text-small font-extrabold text-ink">{thread.authorName}</span>
                <time dateTime={thread.createdAt} className="text-xs text-muted">
                  {formatDateTime(new Date(thread.createdAt))}
                </time>
              </span>
              {thread.categoryName && (
                <Badge variant="brand" className="ml-auto shrink-0">{thread.categoryName}</Badge>
              )}
            </span>
            <span className="font-heading text-base leading-snug font-extrabold text-ink">{thread.title}</span>
            <span className="line-clamp-2 text-small text-muted">{thread.snippet}</span>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted">
              <MessageCircle aria-hidden className="size-3.5" />
              {text.replies(thread.replyCount)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * Verified users. A verified doctor's card opens their Dr. Talk profile;
 * other verified accounts have no profile, so their card is not a link.
 */
export function InfluencerResults({ items, label }: { items: InfluencerHit[]; label: string }) {
  return (
    <ul aria-label={label} className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {items.map((person) => {
        const body = (
          <>
            <Avatar name={person.name} decorative />
            <span className="grid min-w-0 content-center gap-0.5">
              <span className="flex min-w-0 items-center gap-1.5 font-heading text-base font-extrabold text-ink">
                <span className="truncate">{person.name}</span>
                <BadgeCheck
                  aria-label={text.verified}
                  role="img"
                  className="size-4 shrink-0 fill-orange-strong text-orange-strong [&_path:last-child]:stroke-surface"
                />
              </span>
              <span className="truncate text-xs font-bold text-muted">{person.typeLabel}</span>
              <span className="text-xs text-muted">
                {text.followers(person.followerCount)} · {text.posts(person.postCount)}
              </span>
            </span>
          </>
        );
        return (
          <li key={person.id}>
            {person.href ? (
              <Link href={person.href} className={cn(rowClasses, "items-center")}>
                {body}
              </Link>
            ) : (
              <div className={cn(portalCardClasses, "flex items-center gap-3.5 p-4")}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
