import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { VerificationBadge } from "@/components/admin/badges";
import { CorrectionsForm } from "@/components/admin/corrections-form";
import { DecisionForm } from "@/components/admin/decision-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { admin as copy } from "@/content/admin";
import { fieldCopy } from "@/content/profile";
import { profileKindOf } from "@/lib/categories";
import { formatDateTime } from "@/lib/format";
import { indianStateName } from "@/lib/india";
import { formatIndianPhone } from "@/lib/phone";
import { addressGroupKeys, profileFieldsFor } from "@/lib/professional-profile";
import { readRoleReview } from "@/server/admin/approvals";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: copy.approvals.roleReview.metaTitle };

const text = copy.review;
const roleText = copy.approvals.roleReview;

/**
 * One additional role of a member (A9): its details, the approve / decline
 * form, corrections, and its own decision history. The member's main
 * category is reviewed on its own page.
 */
export default async function RoleReviewPage({ params }: PageProps<"/admin/approvals/role/[roleId]">) {
  await requireAdmin("approvals");
  const { roleId: raw } = await params;
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) notFound();
  const review = await readRoleReview(id);
  if (!review) notFound();
  const kind = profileKindOf(review.userTypeKey);
  const fields = profileFieldsFor(kind);
  const items = fields.map((field) => ({ key: field.key, label: fieldCopy(kind, field.key).label }));
  const named = `${review.name} (${review.userTypeLabel})`;
  const open = review.status === "pending" || review.status === "info_required";

  return (
    <>
      <Link
        href="/admin/approvals"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand hover:underline"
      >
        <ChevronLeft aria-hidden className="size-4" />
        {text.back}
      </Link>
      <AdminPageHeader
        className="mt-2"
        eyebrow={roleText.eyebrow}
        title={review.name}
        description={review.userTypeLabel}
        action={
          <Link href={`/admin/users/${review.userId}`} className={buttonClasses({ variant: "secondary", size: "sm" })}>
            {text.fullProfile}
          </Link>
        }
      />
      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card as="section" aria-labelledby="role-profile" className="min-w-0">
          <h2 id="role-profile" className="text-h3 text-ink">
            {roleText.profileTitle}
          </h2>
          {review.submittedAt === null && Object.keys(review.values).length === 0 ? (
            <p className="mt-4 text-sm text-muted">{roleText.notStarted}</p>
          ) : (
            <>
              {review.draft && <p className="mt-2 text-small font-bold text-muted">{roleText.draft}</p>}
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                {fields.map((field) => (
                  <Row key={field.key} label={fieldCopy(kind, field.key).label}>
                    {field.key === addressGroupKeys.state && review.values[field.key]
                      ? indianStateName(review.values[field.key])
                      : (review.values[field.key] ?? <span className="text-muted">—</span>)}
                  </Row>
                ))}
              </dl>
            </>
          )}
        </Card>

        <div className="flex flex-col gap-5">
          <Card as="section" aria-labelledby="role-applicant">
            <h2 id="role-applicant" className="text-h3 text-ink">
              {text.applicantTitle}
            </h2>
            <dl className="mt-4 flex flex-col gap-3 text-sm">
              <Row label={text.fields.status}>
                <VerificationBadge status={review.status} />
              </Row>
              <Row label={text.fields.submitted}>
                {review.submittedAt ? formatDateTime(review.submittedAt) : <span className="text-muted">{text.notSubmitted}</span>}
              </Row>
              <Row label={roleText.mainRole}>{review.primaryLabel}</Row>
              <Row label={roleText.reviewedBy}>
                {review.reviewedByName ?? <span className="text-muted">{copy.approvals.notReviewed}</span>}
              </Row>
              <Row label={roleText.reviewedAt}>
                {review.reviewedAt ? formatDateTime(review.reviewedAt) : <span className="text-muted">—</span>}
              </Row>
              <Row label={text.fields.email}>
                {review.email ? <span className="break-all">{review.email}</span> : <span className="text-muted">{copy.users.noEmail}</span>}
              </Row>
              <Row label={text.fields.phone}>
                {review.phoneNumber ? formatIndianPhone(review.phoneNumber) : <span className="text-muted">{copy.users.noPhone}</span>}
              </Row>
            </dl>
          </Card>

          <Card as="section" aria-labelledby="role-decision">
            <h2 id="role-decision" className="text-h3 text-ink">
              {text.decisionTitle}
            </h2>
            <p className="mt-2 text-small text-muted">{roleText.note}</p>
            {open && <DecisionForm userId={review.userId} roleId={review.roleId} name={named} className="mt-4" />}
          </Card>

          <Card as="section" aria-labelledby="role-corrections">
            <h2 id="role-corrections" className="text-h3 text-ink">
              {copy.review.corrections.title}
            </h2>
            <CorrectionsForm userId={review.userId} roleId={review.roleId} items={items} disabled={!open} />
          </Card>

          <Card as="section" aria-labelledby="role-history">
            <h2 id="role-history" className="text-h3 text-ink">
              {text.historyTitle}
            </h2>
            {review.history.length === 0 ? (
              <p className="mt-4 text-sm text-muted">{text.historyEmpty}</p>
            ) : (
              <ol className="mt-4 flex flex-col gap-4">
                {review.history.map((item) => (
                  <li key={item.id} className="flex flex-col gap-1 text-sm">
                    <Badge variant={item.decision === "approved" ? "brand" : "orange"}>{text.decisions[item.decision]}</Badge>
                    <p className="text-ink break-words">
                      {item.comment ?? <span className="text-muted">{text.noComment}</span>}
                    </p>
                    <p className="text-small text-muted">
                      {formatDateTime(item.createdAt)} · {text.by(item.authorName ?? text.deletedAdmin)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-small font-bold text-muted">{label}</dt>
      <dd className="font-semibold break-words text-ink">{children}</dd>
    </div>
  );
}
