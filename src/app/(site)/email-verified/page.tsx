import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { ResendVerification } from "@/components/site/auth/resend-verification";
import { Eyebrow } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { emailVerified as copy } from "@/content/email-verified";
import { safeNextPath, signInPath } from "@/lib/auth-routes";
import { getSession } from "@/server/auth/session";

export const metadata: Metadata = {
  title: copy.page.metaTitle,
  robots: { index: false, follow: false },
  // The page is reached from an emailed link; don't pass the address on.
  referrer: "no-referrer",
};

// Where the verification link (/api/auth/verify-email) sends people. On
// success they are signed in (also on a new device) and see the thank-you; an
// expired or invalid link comes back with ?error=...; a link opened again
// after it was used signs nobody in, so it lands here signed out.
const querySchema = z.object({
  error: z.string().max(64).optional().catch(undefined),
  next: z.string().max(200).optional().catch(undefined),
});

export default async function EmailVerifiedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = querySchema.parse(await searchParams);
  const next = safeNextPath(query.next) ?? undefined;
  const session = await getSession();
  const verified = session?.user.emailVerified === true;

  let view: "success" | "used" | "expired" | "invalid" | "pending";
  if (query.error) view = query.error.toUpperCase().includes("EXPIRED") ? "expired" : "invalid";
  else if (verified) view = "success";
  else view = session ? "pending" : "used";
  // A signed-in verified member who followed an old bad link needs no resend.
  if (verified && (view === "expired" || view === "invalid")) view = "success";

  const text = copy.page[view === "success" ? "success" : view];
  const showResend = view === "expired" || view === "invalid" || view === "pending";

  return (
    <div className="shell section-y">
      <Card className="mx-auto max-w-lg">
        <Eyebrow>{copy.page.eyebrow}</Eyebrow>
        <h1 className="mt-2 text-h3 text-ink">{text.title}</h1>
        <p className="mt-2 text-sm text-muted">{text.lead}</p>
        {showResend && <ResendVerification signedIn={Boolean(session)} next={next} />}
        {view === "success" && (
          <Link href={next ?? "/account"} className={buttonClasses({ className: "mt-4 max-sm:w-full" })}>
            {copy.page.success.continue}
          </Link>
        )}
        {view === "used" && (
          <Link href={signInPath(next)} className={buttonClasses({ className: "mt-4 max-sm:w-full" })}>
            {copy.page.used.signIn}
          </Link>
        )}
      </Card>
    </div>
  );
}
