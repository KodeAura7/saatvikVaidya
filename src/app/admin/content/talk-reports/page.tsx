import type { Metadata } from "next";
import Link from "next/link";
import { SubmitButton } from "@/components/admin/submit-button";
import { ActiveBadge } from "@/components/admin/badges";
import { DataTable, EmptyRow, TBody, THead, Td, Th, Tr } from "@/components/admin/data-table";
import { NoticeToast } from "@/components/admin/notice-toast";
import { AdminPageHeader } from "@/components/admin/page-header";
import { FormAlert } from "@/components/site/auth/form-alert";
import { buttonClasses } from "@/components/ui/button";
import { threads } from "@/content/threads";
import { formatDate } from "@/lib/format";
import { requireAdmin } from "@/server/auth/session";
import { listReportedItems, type ReportQueueStatus } from "@/server/threads/moderation";
import { moderateReportedAction, reviewThreadAction } from "./actions";

const copy = threads.reports;

export const metadata: Metadata = { title: copy.metaTitle };

const notices = {
  hidden: copy.notices.hidden,
  restored: copy.notices.restored,
  deleted: copy.notices.deleted,
  dismissed: copy.notices.dismissed,
  reviewed: copy.notices.reviewed,
} as const;

/** Reported talks and replies, with Hide / Restore / Delete / Dismiss per row. */
export default async function TalkReportsAdminPage({
  searchParams,
}: PageProps<"/admin/content/talk-reports">) {
  await requireAdmin("content");
  const query = await searchParams;
  const tab: ReportQueueStatus = query.tab === "actioned" ? "actioned" : "open";
  const items = await listReportedItems(tab);
  const noticeKey = typeof query.notice === "string" ? query.notice : "";
  const toast = noticeKey in notices ? notices[noticeKey as keyof typeof notices] : null;

  return (
    <>
      <AdminPageHeader eyebrow={copy.eyebrow} title={copy.title} description={copy.description} />
      {toast && <NoticeToast message={toast} />}
      {noticeKey === "missing" && (
        <FormAlert tone="error" className="mt-6">
          {copy.notices.missing}
        </FormAlert>
      )}
      {noticeKey === "reasonNeeded" && (
        <FormAlert tone="error" className="mt-6">
          {copy.notices.reasonNeeded}
        </FormAlert>
      )}
      <nav aria-label={copy.title} className="mt-6 flex flex-wrap gap-2">
        {(["open", "actioned"] as const).map((key) => (
          <Link
            key={key}
            href={`/admin/content/talk-reports?tab=${key}`}
            aria-current={tab === key ? "page" : undefined}
            className={buttonClasses({ variant: tab === key ? "primary" : "secondary", size: "sm" })}
          >
            {copy.tabs[key]}
          </Link>
        ))}
      </nav>
      <DataTable caption={copy.tabs[tab]} className="mt-6">
        <THead>
          <Th>{copy.columns.content}</Th>
          <Th>{copy.columns.reasons}</Th>
          <Th>{copy.columns.reporters}</Th>
          <Th>{copy.columns.count}</Th>
          <Th>
            <span className="sr-only">{copy.columns.actions}</span>
          </Th>
        </THead>
        <TBody>
          {items.length === 0 && <EmptyRow colSpan={5}>{copy.empty[tab]}</EmptyRow>}
          {items.map((item) => {
            const kind = item.target === "thread" ? copy.kindThread : copy.kindReply;
            const label = copy.describe(kind, item.authorName);
            const hidden = (
              <input type="hidden" name="tab" value={tab} />
            );
            const button = (
              action: "hide" | "restore" | "delete" | "dismiss",
              text: string,
              variant: "primary" | "secondary" = "secondary",
            ) => (
              <form action={moderateReportedAction}>
                <input type="hidden" name="target" value={item.target} />
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="action" value={action} />
                {hidden}
                <SubmitButton variant={variant} size="sm" aria-label={`${text}: ${label}`}>
                  {text}
                </SubmitButton>
              </form>
            );
            return (
              <Tr key={`${item.target}-${item.id}`}>
                <Td className="break-words md:max-w-96">
                  <span className="font-bold text-ink">
                    {kind} · {copy.by(item.authorName)}
                  </span>{" "}
                  <ActiveBadge
                    active={!item.hidden}
                    activeLabel={copy.visibleBadge}
                    hiddenLabel={copy.hiddenBadge}
                  />
                  <span className="mt-1 block text-small text-muted">
                    {item.target === "reply"
                      ? copy.inTalk(item.threadTitle)
                      : item.threadTitle}
                  </span>
                  {item.status && item.status !== "published" && (
                    <span className="mt-1 block font-bold text-gold-ink">
                      {copy.state(threads.held.status[item.status])}
                      {item.statusReason ? `: ${item.statusReason}` : ""}
                    </span>
                  )}
                  <span className="mt-1 block whitespace-pre-line">{item.preview}</span>
                  {item.appeal && (
                    <span className="mt-2 block rounded-md bg-gold-soft p-2 text-small text-gold-ink">
                      <b>{item.appeal.pending ? copy.appealTitle : copy.appealDecided}:</b> {item.appeal.text}
                    </span>
                  )}
                  {item.contexts.map((text) => (
                    <span key={text} className="mt-1 block text-small text-muted">
                      {copy.reporterNote(text)}
                    </span>
                  ))}
                  {item.history.length > 0 && (
                    <span className="mt-2 block text-small text-muted">
                      <b>{copy.historyTitle}:</b>{" "}
                      {item.history
                        .map((entry) =>
                          copy.historyLine(threads.held.status[entry.decision], entry.reviewer, entry.reason),
                        )
                        .join(" · ")}
                    </span>
                  )}
                  {!item.hidden && (
                    <Link
                      href={`/doctor-talk/${item.threadId}`}
                      className="text-small font-bold text-brand hover:underline"
                    >
                      {copy.open}
                    </Link>
                  )}
                </Td>
                <Td label={copy.columns.reasons}>
                  {item.reasons.map((r) => copy.reasonCount(r.reason, r.count)).join(", ")}
                </Td>
                <Td label={copy.columns.reporters} className="break-words md:max-w-56">
                  {item.reporters.join(", ")}
                  <span className="block text-small text-muted">{formatDate(item.latestReportAt)}</span>
                </Td>
                <Td label={copy.columns.count}>{item.reportCount}</Td>
                <Td>
                  {item.target === "thread" && item.status !== "withdrawn" && (
                    <form action={reviewThreadAction} className="mb-3 grid gap-2">
                      <input type="hidden" name="id" value={item.id} />
                      {hidden}
                      <label className="grid gap-1 text-small font-bold">
                        <span className="sr-only">{label}: </span>
                        {copy.decision.reason}
                        <input
                          name="reason"
                          maxLength={500}
                          className="min-h-11 rounded-md border border-line bg-surface px-3 font-normal"
                        />
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {(["published", "changes_needed", "not_published", "under_review"] as const).map(
                          (decision) => (
                            <SubmitButton
                              key={decision}
                              name="decision"
                              value={decision}
                              variant={decision === "published" ? "primary" : "secondary"}
                              size="sm"
                              aria-label={`${copy.decision[decision]}: ${label}`}
                            >
                              {copy.decision[decision]}
                            </SubmitButton>
                          ),
                        )}
                      </div>
                    </form>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {item.hidden ? button("restore", copy.restore) : button("hide", copy.hide)}
                    {tab === "open" && !item.hidden && button("dismiss", copy.dismiss)}
                    {button("delete", copy.delete)}
                  </div>
                </Td>
              </Tr>
            );
          })}
        </TBody>
      </DataTable>
    </>
  );
}
