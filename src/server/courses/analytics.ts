import "server-only";
import { indianStateName } from "@/lib/india";
import { db } from "@/server/db";

// Numbers for a course's "view details" page: how many people enrolled and
// who they are. Enrolment = a paid, uncancelled order line for the course.

export type CountRow = { label: string; count: number };

export type CourseAnalytics = {
  /** Learners added before the site went live (the example base). */
  baseCount: number;
  /** Distinct people with a paid enrolment. */
  enrolled: number;
  last30Days: number;
  revenuePaise: number;
  byType: CountRow[];
  byState: CountRow[];
  byCity: CountRow[];
  byMonth: CountRow[];
  recent: { name: string; type: string; place: string | null; at: Date }[];
  rating: { average: number; count: number } | null;
};

function tally(values: string[], limit?: number): CountRow[] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  const rows = [...counts].map(([label, count]) => ({ label, count }));
  rows.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  return limit ? rows.slice(0, limit) : rows;
}

const monthLabel = (date: Date) =>
  date.toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export async function courseAnalytics(courseId: number, now = new Date()): Promise<CourseAnalytics | null> {
  const course = await db.courseTeaser.findUnique({ where: { id: courseId }, select: { enrolledBase: true } });
  if (!course) return null;
  const lines = await db.orderItem.findMany({
    where: {
      kind: "course",
      courseId,
      order: { paidAt: { not: null }, status: { not: "cancelled" } },
    },
    select: {
      lineTotalPaise: true,
      discountPaise: true,
      order: {
        select: {
          paidAt: true,
          shipCity: true,
          shipState: true,
          user: { select: { id: true, name: true, userType: { select: { label: true } } } },
        },
      },
    },
    orderBy: { order: { paidAt: "desc" } },
  });

  // One row per person (their first, newest paid line wins for place and date).
  const seen = new Set<string>();
  const people = lines.flatMap((line) => {
    const user = line.order.user;
    const key = user?.id ?? `guest-${seen.size}-${line.order.paidAt?.getTime()}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ line, user }];
  });

  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
  const ordered = [...people].reverse(); // oldest first for the monthly series
  const months = tally(ordered.map(({ line }) => monthLabel(line.order.paidAt!)));
  // Keep calendar order, not by size.
  const monthOrder: string[] = [];
  for (const { line } of ordered) {
    const label = monthLabel(line.order.paidAt!);
    if (!monthOrder.includes(label)) monthOrder.push(label);
  }
  const monthCounts = new Map(months.map((row) => [row.label, row.count]));

  const ratings = await db.courseFeedback.aggregate({
    where: { courseId, hidden: false },
    _avg: { rating: true },
    _count: { _all: true },
  });

  return {
    baseCount: course.enrolledBase,
    enrolled: people.length,
    last30Days: people.filter(({ line }) => line.order.paidAt! >= thirtyDaysAgo).length,
    revenuePaise: lines.reduce((sum, line) => sum + line.lineTotalPaise - line.discountPaise, 0),
    byType: tally(people.map(({ user }) => user?.userType.label ?? "Guest")),
    byState: tally(people.map(({ line }) => indianStateName(line.order.shipState) || line.order.shipState)),
    byCity: tally(people.map(({ line }) => line.order.shipCity.trim()).filter(Boolean), 10),
    byMonth: monthOrder.map((label) => ({ label, count: monthCounts.get(label) ?? 0 })),
    recent: people.slice(0, 25).map(({ line, user }) => ({
      name: user?.name ?? "Guest",
      type: user?.userType.label ?? "Guest",
      place: line.order.shipCity ? `${line.order.shipCity}, ${indianStateName(line.order.shipState) || line.order.shipState}` : null,
      at: line.order.paidAt!,
    })),
    rating: ratings._count._all > 0 ? { average: ratings._avg.rating ?? 0, count: ratings._count._all } : null,
  };
}
