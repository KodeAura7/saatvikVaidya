import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { VerificationBadge } from "@/components/admin/badges";
import {
  DataTable,
  EmptyRow,
  TBody,
  THead,
  Td,
  Th,
  Tr,
} from "@/components/admin/data-table";
import { DecisionForm } from "@/components/admin/decision-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Button, buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { admin as copy } from "@/content/admin";
import { categoryGroups } from "@/lib/categories";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { verificationStatuses } from "@/lib/verification";
import { approvalFiltersSchema, listApprovals } from "@/server/admin/approvals";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: copy.approvals.metaTitle };

const text = copy.approvals;

/**
 * Professional reviews per role and status (A10): the main category of each
 * member and every additional role, filtered by category group, status and
 * role. Pending by default, oldest first.
 */
export default async function ApprovalsPage({ searchParams }: PageProps<"/admin/approvals">) {
  await requireAdmin("approvals");
  const filters = approvalFiltersSchema.parse(await searchParams);
  const items = await listApprovals(filters);
  const filtered = Boolean(filters.group || filters.scope || filters.status !== "pending");

  return (
    <>
      <AdminPageHeader
        eyebrow={text.eyebrow}
        title={text.title}
        description={text.description}
      />
      <form
        method="get"
        role="search"
        aria-label={text.filters.label}
        className="mt-6 grid gap-3 rounded-xl border border-line bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
      >
        <Filter id="approvals-group" label={text.filters.group}>
          <select
            id="approvals-group"
            name="group"
            defaultValue={filters.group ?? ""}
            className={cn(inputClasses, "cursor-pointer")}
          >
            <option value="">{text.filters.all}</option>
            {categoryGroups.map((group) => (
              <option key={group.key} value={group.key}>
                {group.label}
              </option>
            ))}
          </select>
        </Filter>
        <Filter id="approvals-status" label={text.filters.status}>
          <select
            id="approvals-status"
            name="status"
            defaultValue={filters.status}
            className={cn(inputClasses, "cursor-pointer")}
          >
            <option value="all">{text.filters.allStatuses}</option>
            {verificationStatuses
              .filter((status) => status !== "none")
              .map((status) => (
                <option key={status} value={status}>
                  {copy.users.status[status]}
                </option>
              ))}
          </select>
        </Filter>
        <Filter id="approvals-scope" label={text.filters.scope}>
          <select
            id="approvals-scope"
            name="scope"
            defaultValue={filters.scope ?? ""}
            className={cn(inputClasses, "cursor-pointer")}
          >
            <option value="">{text.filters.all}</option>
            <option value="primary">{text.filters.scopes.primary}</option>
            <option value="additional">{text.filters.scopes.additional}</option>
          </select>
        </Filter>
        <div className="flex items-end gap-2">
          <Button type="submit" variant="secondary" className="flex-1 lg:flex-none">
            {text.filters.apply}
          </Button>
          {filtered && (
            <Link href="/admin/approvals" className={buttonClasses({ variant: "link" })}>
              {text.filters.clear}
            </Link>
          )}
        </div>
      </form>

      <DataTable caption={text.title} className="mt-6">
        <THead>
          <Th>{text.columns.name}</Th>
          <Th>{text.columns.role}</Th>
          <Th>{text.columns.type}</Th>
          <Th>
            {text.columns.submitted}
            <span className="sr-only"> ({text.submittedHelp})</span>
          </Th>
          <Th>{text.columns.status}</Th>
          <Th>{text.columns.reviewed}</Th>
          <Th>{text.columns.decision}</Th>
        </THead>
        <TBody>
          {items.length === 0 && (
            <EmptyRow colSpan={7}>{filtered ? text.emptyFiltered : text.empty}</EmptyRow>
          )}
          {items.map((item) => {
            const href =
              item.roleId === null
                ? `/admin/approvals/detail/${item.userId}`
                : `/admin/approvals/role/${item.roleId}`;
            const named = item.roleId === null ? item.name : `${item.name} (${item.userTypeLabel})`;
            const open = item.status === "pending" || item.status === "info_required";
            return (
              <Tr key={item.key}>
                <Td>
                  <Link
                    href={href}
                    aria-label={text.viewNamed(named)}
                    className="font-bold break-words text-brand hover:underline"
                  >
                    {item.name}
                  </Link>
                </Td>
                <Td label={text.columns.role}>{item.roleId === null ? text.primary : text.additional}</Td>
                <Td label={text.columns.type}>
                  {item.userTypeLabel}
                  <span className="block text-small text-muted">{item.groupLabel}</span>
                </Td>
                <Td label={text.columns.submitted} className="whitespace-nowrap">
                  {item.submittedAt ? (
                    formatDate(item.submittedAt)
                  ) : (
                    <span className="text-muted">{text.notSubmitted}</span>
                  )}
                </Td>
                <Td label={text.columns.status}>
                  <VerificationBadge status={item.status} />
                </Td>
                <Td label={text.columns.reviewed}>
                  {item.reviewedAt ? (
                    text.reviewedBy(item.reviewedByName ?? copy.review.deletedAdmin, formatDate(item.reviewedAt))
                  ) : (
                    <span className="text-muted">{text.notReviewed}</span>
                  )}
                </Td>
                <Td className="max-md:mt-2 md:min-w-72">
                  {item.roleId === null && (
                    <span className="mb-2 flex flex-col items-start gap-1">
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <FileText aria-hidden className="size-4 text-muted" />
                        {text.documentCount(item.documentCount, item.requiredCount)}
                      </span>
                    </span>
                  )}
                  <Link
                    href={href}
                    aria-label={text.reviewNamed(named)}
                    className="mb-2 inline-flex min-h-11 items-center font-bold text-brand hover:underline md:min-h-0"
                  >
                    {text.review}
                  </Link>
                  {open && <DecisionForm userId={item.userId} roleId={item.roleId} name={named} compact />}
                </Td>
              </Tr>
            );
          })}
        </TBody>
      </DataTable>
    </>
  );
}

function Filter({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <label htmlFor={id} className="mb-1.5 text-xs font-extrabold text-ink">
        {label}
      </label>
      {children}
    </div>
  );
}
