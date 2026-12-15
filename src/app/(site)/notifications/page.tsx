import type { Metadata } from "next";
import Link from "next/link";
import { Bell, BellOff } from "lucide-react";
import { MarkAllRead } from "@/components/site/notifications/mark-all-read";
import { NotificationItem } from "@/components/site/notifications/notification-item";
import { EmptyState } from "@/components/ui/empty-state";
import { notifications as copy } from "@/content/notifications";
import { cn } from "@/lib/cn";
import { isNotificationFilter, notificationFilters, pageLimit } from "@/lib/notifications";
import { requireUser } from "@/server/auth/session";
import { listNotifications, unreadCount } from "@/server/notifications/notifications";

export const metadata: Metadata = {
  title: copy.metaTitle,
  robots: { index: false, follow: false },
};

/**
 * Every notification of the signed-in user, newest first, filtered All /
 * Unread / Read (`?show=`). Each opens its page and is marked read; the bell
 * in the header opens the latest few.
 */
export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string | string[] }>;
}) {
  const { user } = await requireUser("/notifications");
  const show = (await searchParams).show;
  const filter = isNotificationFilter(show) ? show : "all";
  const [items, unread] = await Promise.all([
    listNotifications(user.id, filter, pageLimit),
    unreadCount(user.id),
  ]);

  return (
    <div className="ss-surface" lang="en">
      <div className="ss-wrap container">
        <header className="ss-head">
          <div className="ss-head-copy">
            <div className="ss-kicker">
              <i />
              {copy.head.kicker}
            </div>
            <h1>{copy.title}</h1>
            <p>{copy.head.intro}</p>
          </div>
          <div className="ss-head-right">
            <span className="ss-head-icon">
              <Bell aria-hidden />
            </span>
          </div>
        </header>

        <div className="ss-context">
          <nav aria-label={copy.filters.label} className="ss-tabs">
            {notificationFilters.map((key) => {
              const current = key === filter;
              return (
                <Link
                  key={key}
                  href={key === "all" ? "/notifications" : `/notifications?show=${key}`}
                  aria-current={current ? "page" : undefined}
                  className={cn("ss-button", current && "selected")}
                >
                  {key === "unread" && unread > 0 && (
                    <span className="ss-count">{copy.bell.badge(unread)}</span>
                  )}
                  {copy.filters[key]}
                </Link>
              );
            })}
          </nav>
          {unread > 0 && <MarkAllRead />}
        </div>

        {items.length === 0 ? (
          <EmptyState
            as="h2"
            className="mt-6"
            icon={<BellOff aria-hidden />}
            title={copy.empty[filter].title}
            description={copy.empty[filter].body}
          />
        ) : (
          <>
            <ul aria-label={copy.listLabel} className="ss-grid">
              {items.map((item) => (
                <NotificationItem key={item.id} item={item} card />
              ))}
            </ul>
            {items.length >= pageLimit && <p className="ss-note">{copy.shown(pageLimit)}</p>}
          </>
        )}
      </div>
    </div>
  );
}
