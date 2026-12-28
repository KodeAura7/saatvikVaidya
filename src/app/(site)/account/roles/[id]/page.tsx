import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, Phone } from "lucide-react";
import { ProfessionalForm } from "@/components/site/account/professional-form";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Badge } from "@/components/ui/badge";
import { account } from "@/content/account";
import { fieldCopy, profile as profileCopy } from "@/content/profile";
import { roles as copy, roleStatusBadge as statusBadge } from "@/content/roles";
import { cn } from "@/lib/cn";
import { signInPath } from "@/lib/auth-routes";
import { formatDate } from "@/lib/format";
import { telHref } from "@/lib/phone";
import { getSession } from "@/server/auth/session";
import { getSetting } from "@/server/content/settings";
import { readRoleProfile } from "@/server/roles/roles";

export const metadata: Metadata = { title: copy.role.metaTitle, robots: { index: false, follow: false } };

const cardClass = "sx-desk-panel mt-0!";

/** The Step 2 form of one additional role, with its own status and corrections. */
export default async function RolePage({ params, searchParams }: PageProps<"/account/roles/[id]">) {
  const { id } = await params;
  const session = await getSession();
  if (!session) redirect(signInPath(`/account/roles/${id}`));
  const roleId = Number(id);
  if (!Number.isInteger(roleId) || roleId < 1) notFound();
  const [role, phone, query] = await Promise.all([
    readRoleProfile(session.user.id, roleId),
    getSetting("contact.phone"),
    searchParams,
  ]);
  if (!role) notFound();
  const editable = role.status !== "approved";
  const flagged = role.correction?.fields ?? [];

  return (
    <>
      <div className="sx-desk-intro">
        <div className="sx-wrap">
          <span className="sx-eyebrow">{copy.section.eyebrow}</span>
          <h1 className="sx-desk-title">{copy.role.title(role.label)}</h1>
          <p>{copy.role.intro}</p>
        </div>
      </div>
      <div className="sx-wrap sx-desk">
        <Link
          href="/account/roles"
          className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand hover:underline"
        >
          <ChevronLeft aria-hidden className="size-4" />
          {copy.page.title}
        </Link>
        <div className="flex max-w-3xl min-w-0 flex-col gap-5">
          {query.added === "1" && <FormAlert tone="success">{copy.page.added}</FormAlert>}
          <section aria-labelledby="role-status" className={cn(cardClass, "p-5 sm:p-5.25")}>
            <h2 id="role-status" className="font-heading text-h4 text-ink">
              {copy.role.statusTitle}
            </h2>
            <Badge variant={statusBadge[role.status]} className="mt-3">
              {copy.status[role.status]}
            </Badge>
            {role.status === "pending" && (
              <p className="mt-3 text-sm text-ink">
                {copy.role.pending}
                {role.submittedAt && ` (${formatDate(role.submittedAt)})`}
              </p>
            )}
            {role.status === "approved" && <p className="mt-3 text-sm text-ink">{copy.role.approved}</p>}
            {role.correction && (
              <div className="mt-4 rounded-md bg-gold-soft p-3.5">
                <p className="text-small font-extrabold text-gold-ink">{copy.role.correctionTitle}</p>
                <p className="mt-1 text-sm break-words text-ink">
                  {role.correction.comment ?? copy.role.noCorrectionText}
                </p>
                {flagged.length > 0 && (
                  <ul className="mt-2 list-disc pl-5 text-sm text-ink">
                    {flagged.map((key) => (
                      <li key={key}>{fieldCopy(role.kind, key).label}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {role.rejection && (
              <div className="mt-4 rounded-md bg-danger-soft p-3.5">
                <p className="text-small font-extrabold text-danger">{copy.role.reasonTitle}</p>
                <p className="mt-1 text-sm break-words text-ink">{role.rejection.comment ?? copy.role.noReason}</p>
                <a
                  href={telHref(phone)}
                  className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand underline-offset-4 hover:underline"
                >
                  <Phone aria-hidden className="size-4" />
                  {account.call(phone)}
                </a>
              </div>
            )}
            {!editable && <FormAlert tone="success" className="mt-4">{profileCopy.page.locked}</FormAlert>}
          </section>
          <section aria-labelledby="role-form" className={cn(cardClass, "p-5 sm:p-5.25")}>
            <h2 id="role-form" className="sr-only">
              {copy.role.title(role.label)}
            </h2>
            <ProfessionalForm
              roleId={role.roleId}
              kind={role.kind}
              initial={role.values}
              flagged={flagged}
              editable={editable}
              resubmit={role.status === "info_required" || role.status === "rejected"}
            />
          </section>
        </div>
      </div>
    </>
  );
}
