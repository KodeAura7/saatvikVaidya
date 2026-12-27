import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, Coins, Phone } from "lucide-react";
import { Documents } from "@/components/site/account/documents-section";
import { ProfessionalForm } from "@/components/site/account/professional-form";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { account } from "@/content/account";
import { interests as interestsCopy } from "@/content/interests";
import { fieldCopy, profile as copy } from "@/content/profile";
import { verification as documents } from "@/content/verification";
import { cn } from "@/lib/cn";
import { safeNextPath, signInPath } from "@/lib/auth-routes";
import { formatDate, formatNumber } from "@/lib/format";
import { formatIndianPhone, telHref } from "@/lib/phone";
import { isDocumentType } from "@/lib/verification";
import { readAccount } from "@/server/auth/account";
import { getSession } from "@/server/auth/session";
import { getSetting } from "@/server/content/settings";
import { readProfessionalVerification } from "@/server/verification/documents";
import { readCoinOffer, readProfile } from "@/server/verification/profile";

export const metadata: Metadata = {
  title: copy.page.metaTitle,
  robots: { index: false, follow: false },
};

const cardClass = "sx-desk-panel mt-0!";

const stateBadge = {
  needed: "orange",
  review: "orange",
  info_required: "orange",
  approved: "brand",
  rejected: "live",
} as const;

/**
 * Step 2 of registration: the professional profile. A first visit shows the
 * 1,000-coin offer ("Complete My Profile" / "Do It Later"); after that, or
 * from My Profile, the form for the member's own category with a saved draft,
 * the documents, and (when our team asked for corrections) what to fix.
 */
export default async function ProfessionalProfilePage({
  searchParams,
}: PageProps<"/account/professional">) {
  const session = await getSession();
  if (!session) redirect(signInPath("/account/professional"));
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null) ?? "/account";

  const [profile, verification, offer, account_, supportPhone] = await Promise.all([
    readProfile(session.user.id),
    readProfessionalVerification(session.user.id),
    readCoinOffer(session.user.id),
    readAccount(session.user.id),
    getSetting("contact.phone"),
  ]);
  // Individual Customers (and anyone without a Step 2) have nothing here.
  if (!profile || !verification || !account_) redirect("/account");

  const started = profile.updatedAt !== null || params.start === "1";
  const intro =
    !started && (verification.status === "none" || verification.status === "incomplete");
  const editable = verification.status !== "approved";
  const state = documents.state[verification.state];
  const flagged = verification.correction?.fields ?? [];
  const coins = offer ? formatNumber(offer.coins) : null;

  return (
    <>
      <div className="sx-desk-intro">
        <div className="sx-wrap">
          <span className="sx-eyebrow">{copy.page.eyebrow}</span>
          <h1 className="sx-desk-title">
            {intro
              ? coins
                ? copy.offer.heading(coins)
                : copy.offer.headingNoCoins
              : copy.page.title}
          </h1>
          <p>{intro ? copy.offer.text : copy.page.intro}</p>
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

        {intro ? (
          <section aria-labelledby="offer-title" className={cn(cardClass, "flex flex-col gap-4 p-5 sm:p-6")}>
            <h2 id="offer-title" className="font-heading text-h3 text-ink">
              {coins ? copy.offer.heading(coins) : copy.offer.headingNoCoins}
            </h2>
            <p className="text-sm text-muted">{copy.offer.text}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href={`/account/professional?start=1&next=${encodeURIComponent(next)}`}
                className={buttonClasses({ variant: "primary" })}
              >
                {copy.offer.complete}
              </Link>
              <Link href={next} className={buttonClasses({ variant: "secondary" })}>
                {copy.offer.later}
              </Link>
            </div>
          </section>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="flex min-w-0 flex-col gap-5">
              <section aria-labelledby="profile-status" className={cn(cardClass, "p-5 sm:p-5.25")}>
                <h2 id="profile-status" className="font-heading text-h4 text-ink">
                  {copy.page.status}
                </h2>
                <Badge variant={stateBadge[verification.state]} className="mt-3">
                  {state.badge}
                </Badge>
                <p className="mt-3 text-sm text-ink">{state.text}</p>
                {verification.state === "review" && verification.submittedAt && (
                  <p className="mt-2 text-small font-semibold text-muted">
                    {documents.submittedOn(formatDate(verification.submittedAt))}
                  </p>
                )}
                {verification.correction && (
                  <div className="mt-4 rounded-md bg-gold-soft p-3.5">
                    <p className="text-small font-extrabold text-gold-ink">{documents.correctionTitle}</p>
                    <p className="mt-1 text-sm break-words text-ink">
                      {verification.correction.comment ?? documents.noCorrectionText}
                    </p>
                    {flagged.length > 0 && (
                      <ul className="mt-2 list-disc pl-5 text-sm text-ink">
                        {flagged.map((key) => (
                          <li key={key}>
                            {isDocumentType(key)
                              ? documents.documentTypes[key].label
                              : fieldCopy(profile.kind, key).label}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
                {verification.rejection && (
                  <div className="mt-4 rounded-md bg-danger-soft p-3.5">
                    <p className="text-small font-extrabold text-danger">{documents.reasonTitle}</p>
                    <p className="mt-1 text-sm break-words text-ink">
                      {verification.rejection.comment ?? documents.noReason}
                    </p>
                    <a
                      href={telHref(supportPhone)}
                      className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand underline-offset-4 hover:underline"
                    >
                      <Phone aria-hidden className="size-4" />
                      {account.call(supportPhone)}
                    </a>
                  </div>
                )}
                {!editable && <FormAlert tone="success" className="mt-4">{copy.page.locked}</FormAlert>}
                {offer && editable && (
                  <p className="mt-4 flex items-center gap-2 text-small font-extrabold text-gold-ink">
                    <Coins aria-hidden className="size-4.5" />
                    {coins ? copy.offer.heading(coins) : null}
                  </p>
                )}
              </section>

              <section aria-labelledby="profile-form" className={cn(cardClass, "p-5 sm:p-5.25")}>
                <h2 id="profile-form" className="sr-only">
                  {copy.page.title}
                </h2>
                <ProfessionalForm
                  kind={profile.kind}
                  initial={profile.values}
                  flagged={flagged}
                  editable={editable}
                  resubmit={verification.status === "info_required" || verification.status === "rejected"}
                />
              </section>

              <section aria-labelledby="profile-step3" className={cn(cardClass, "flex flex-col gap-3 p-5 sm:p-5.25")}>
                <h2 id="profile-step3" className="font-heading text-h4 text-ink">
                  {interestsCopy.account.step}
                </h2>
                <p className="text-sm text-muted">{interestsCopy.intro}</p>
                <Link
                  href={`/account/interests?next=${encodeURIComponent(next)}`}
                  className={buttonClasses({ variant: "secondary", className: "self-start max-sm:w-full" })}
                >
                  {interestsCopy.account.open}
                </Link>
              </section>

              <Documents verification={verification} />
            </div>

            <aside aria-labelledby="profile-reuse" className={cn(cardClass, "p-5 sm:p-5.25")}>
              <h2 id="profile-reuse" className="font-heading text-h4 text-ink">
                {copy.page.reuseTitle}
              </h2>
              <p className="mt-1.5 text-small text-muted">{copy.page.reuseNote}</p>
              <dl className="mt-4 flex flex-col gap-3 text-sm">
                <Row label={copy.page.name}>{account_.name}</Row>
                <Row label={copy.page.mobile}>
                  {account_.phoneNumber ?? verification.phone?.number
                    ? formatIndianPhone((account_.phoneNumber ?? verification.phone?.number) as string)
                    : "—"}
                </Row>
                <Row label={copy.page.email}>{account_.email ?? "—"}</Row>
                <Row label={copy.page.category}>{account_.userTypeLabel}</Row>
              </dl>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-small font-bold text-muted">{label}</dt>
      <dd className="font-semibold break-words text-ink">{children}</dd>
    </div>
  );
}
