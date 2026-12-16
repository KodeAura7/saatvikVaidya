import type { Metadata } from "next";
import Link from "next/link";
import { ActiveBadge } from "@/components/admin/badges";
import { DataTable, EmptyRow, TBody, THead, Td, Th, Tr } from "@/components/admin/data-table";
import { AdminPageHeader } from "@/components/admin/page-header";
import { FormAlert } from "@/components/site/auth/form-alert";
import { buttonClasses } from "@/components/ui/button";
import { learning } from "@/content/learning";
import { courseHref } from "@/lib/courses";
import { formatDate } from "@/lib/format";
import { requireAdmin } from "@/server/auth/session";
import { listFeedbackForStaff } from "@/server/courses/learning";
import { setFeedbackHiddenAction } from "./actions";

const copy = learning.admin;

export const metadata: Metadata = { title: copy.metaTitle };

const notices = {
  hidden: { tone: "success", text: copy.hiddenNotice },
  shown: { tone: "success", text: copy.shownNotice },
  missing: { tone: "error", text: copy.notFound },
} as const;

/** Learners' course feedback, with a Hide / Show switch per row. */
export default async function CourseFeedbackAdminPage({
  searchParams,
}: PageProps<"/admin/content/course-feedback">) {
  await requireAdmin("content");
  const [rows, query] = await Promise.all([listFeedbackForStaff(), searchParams]);
  const noticeKey = typeof query.notice === "string" ? query.notice : "";
  const notice = noticeKey in notices ? notices[noticeKey as keyof typeof notices] : null;

  return (
    <>
      <AdminPageHeader eyebrow={copy.eyebrow} title={copy.title} description={copy.description} />
      {notice && (
        <FormAlert tone={notice.tone} className="mt-6">
          {notice.text}
        </FormAlert>
      )}
      <DataTable caption={copy.title} className="mt-6">
        <THead>
          <Th>{copy.columns.course}</Th>
          <Th>{copy.columns.learner}</Th>
          <Th>{copy.columns.rating}</Th>
          <Th>{copy.columns.comment}</Th>
          <Th>{copy.columns.status}</Th>
          <Th>
            <span className="sr-only">{copy.columns.actions}</span>
          </Th>
        </THead>
        <TBody>
          {rows.length === 0 && <EmptyRow colSpan={6}>{copy.empty}</EmptyRow>}
          {rows.map((row) => (
            <Tr key={row.id}>
              <Td className="font-bold break-words text-ink md:max-w-56">
                <Link href={courseHref(row.courseKey)} className="hover:underline">
                  {row.courseTitle}
                </Link>
              </Td>
              <Td label={copy.columns.learner}>
                <span className="break-words">{row.learnerName}</span>
                <span className="block text-small text-muted">{formatDate(row.createdAt)}</span>
              </Td>
              <Td label={copy.columns.rating}>{learning.batches.stars(row.rating)}</Td>
              <Td label={copy.columns.comment} className="break-words md:max-w-96">
                {row.comment}
              </Td>
              <Td label={copy.columns.status}>
                <ActiveBadge active={!row.hidden} activeLabel={copy.shown} hiddenLabel={copy.hidden} />
              </Td>
              <Td>
                <form action={setFeedbackHiddenAction}>
                  <input type="hidden" name="id" value={row.id} />
                  <input type="hidden" name="hidden" value={row.hidden ? "0" : "1"} />
                  <button
                    type="submit"
                    className={buttonClasses({ variant: "secondary", size: "sm" })}
                    aria-label={`${row.hidden ? copy.show : copy.hide}: ${row.learnerName}, ${row.courseTitle}`}
                  >
                    {row.hidden ? copy.show : copy.hide}
                  </button>
                </form>
              </Td>
            </Tr>
          ))}
        </TBody>
      </DataTable>
    </>
  );
}
