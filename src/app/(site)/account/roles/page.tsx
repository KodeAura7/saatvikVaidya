import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ActiveRoleSwitcher } from "@/components/site/account/active-role-switcher";
import { AddRoleForm } from "@/components/site/account/add-role-form";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { roles as copy, roleStatusBadge as statusBadge } from "@/content/roles";
import { cn } from "@/lib/cn";
import { signInPath } from "@/lib/auth-routes";
import { formatDate } from "@/lib/format";
import { addableCategories } from "@/lib/roles";
import { getSession } from "@/server/auth/session";
import { readRoles, syncPrimaryRole } from "@/server/roles/roles";

export const metadata: Metadata = { title: copy.page.metaTitle, robots: { index: false, follow: false } };

const cardClass = "sx-desk-panel mt-0!";

/** The roles of this account, the Active profile switcher and Add another role. */
export default async function RolesPage() {
  const session = await getSession();
  if (!session) redirect(signInPath("/account/roles"));
  await syncPrimaryRole(session.user.id);
  const set = await readRoles(session.user.id);
  if (!set) redirect("/account");
  const options = addableCategories(set.roles.map((role) => role.userTypeKey));

  return (
    <>
      <div className="sx-desk-intro">
        <div className="sx-wrap">
          <span className="sx-eyebrow">{copy.section.eyebrow}</span>
          <h1 className="sx-desk-title">{copy.page.title}</h1>
          <p>{copy.page.intro}</p>
        </div>
      </div>
      <div className="sx-wrap sx-desk">
        <Link
          href="/account"
          className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand hover:underline"
        >
          <ChevronLeft aria-hidden className="size-4" />
          {copy.page.back}
        </Link>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex min-w-0 flex-col gap-5">
            <section aria-labelledby="roles-list" className={cn(cardClass, "p-5 sm:p-5.25")}>
              <h2 id="roles-list" className="font-heading text-h4 text-ink">
                {copy.page.listTitle}
              </h2>
              <ul className="mt-3 flex flex-col divide-y divide-line">
                {set.roles.map((role) => (
                  <li
                    key={role.id ?? "primary"}
                    data-testid="role-row"
                    className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-bold break-words text-ink">{role.label}</p>
                      <p className="mt-0.5 text-small text-muted">
                        {role.isPrimary ? copy.section.primary : null}
                        {role.active && ` ${role.isPrimary ? "· " : ""}${copy.section.active}`}
                        {role.reviewedAt && ` · ${formatDate(role.reviewedAt)}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <Badge variant={statusBadge[role.status]}>{copy.status[role.status]}</Badge>
                      {role.id !== null && (
                        <Link
                          href={`/account/roles/${role.id}`}
                          aria-label={`${copy.section.open}: ${role.label}`}
                          className="inline-flex min-h-11 items-center text-sm font-bold text-brand hover:underline"
                        >
                          {role.status === "info_required" || role.status === "rejected"
                            ? copy.section.resubmit
                            : role.status === "approved"
                              ? copy.section.open
                              : copy.section.continue}
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-small text-muted">{copy.page.benefitsNote}</p>
            </section>

            {set.roles.length > 1 && (
              <section aria-labelledby="roles-active" className={cn(cardClass, "p-5 sm:p-5.25")}>
                <h2 id="roles-active" className="mb-3 font-heading text-h4 text-ink">
                  {copy.switcher.label}
                </h2>
                <ActiveRoleSwitcher
                  roles={set.roles.map((role) => ({ id: role.id, label: role.label, active: role.active }))}
                />
              </section>
            )}
          </div>

          <section aria-labelledby="roles-add" className={cn(cardClass, "p-5 sm:p-5.25")}>
            <h2 id="roles-add" className="mb-3 font-heading text-h4 text-ink">
              {copy.page.addTitle}
            </h2>
            {options.length > 0 ? (
              <AddRoleForm options={options} />
            ) : (
              <p className="text-sm text-muted">{copy.page.noneToAdd}</p>
            )}
            <Link href="/account" className={buttonClasses({ variant: "link", className: "mt-3" })}>
              {copy.page.back}
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
