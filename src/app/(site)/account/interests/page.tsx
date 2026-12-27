import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { InterestsForm } from "@/components/site/account/interests-form";
import { interests as copy } from "@/content/interests";
import { cn } from "@/lib/cn";
import { safeNextPath, signInPath } from "@/lib/auth-routes";
import { getSession } from "@/server/auth/session";
import { listInterests } from "@/server/interests/interests";

export const metadata: Metadata = {
  title: copy.metaTitle,
  robots: { index: false, follow: false },
};

/**
 * Step 3 of registration, after the professional profile: "What interests
 * you?" with "Save My Preferences" and "Skip for Now". Optional; the same
 * choices are editable under My Profile.
 */
export default async function InterestsPage({ searchParams }: PageProps<"/account/interests">) {
  const session = await getSession();
  if (!session) redirect(signInPath("/account/interests"));
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null) ?? "/account";
  const selected = await listInterests(session.user.id);

  return (
    <>
      <div className="sx-desk-intro">
        <div className="sx-wrap">
          <span className="sx-eyebrow">{copy.eyebrow}</span>
          <h1 id="interests-title" className="sx-desk-title">
            {copy.title}
          </h1>
          <p>{copy.intro}</p>
        </div>
      </div>
      <div className="sx-wrap sx-desk">
        <Link
          href="/account"
          className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand hover:underline"
        >
          <ChevronLeft aria-hidden className="size-4" />
          {copy.back}
        </Link>
        <section className={cn("sx-desk-panel mt-0! p-5 sm:p-6")}>
          <InterestsForm selected={selected} next={next} skipHref={next} legendId="interests-title" />
        </section>
      </div>
    </>
  );
}
