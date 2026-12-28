import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { signInPath, signUpPath } from "@/lib/auth-routes";
import type { BlurredPreview } from "@/lib/threads";
import { threads } from "@/content/threads";
import { DsLock } from "./ds-icons";

/**
 * Shown to signed-out visitors after the full public posts: the next posts
 * as blurred teasers (only a title and the first few characters were sent
 * from the server, nothing more), then "Join the Conversation" with
 * "Create Free Account" and "Sign In". Both links return to `next` after
 * signing in, so the visitor lands on the same page or post.
 */
export function SignInGate({
  next,
  blurred = [],
}: {
  next: string;
  blurred?: BlurredPreview[];
}) {
  return (
    <>
      {blurred.map((post) => (
        <article
          key={post.id}
          className="ds-card ds-panel pointer-events-none select-none"
          aria-label={threads.v3.blurredLabel}
          data-testid="blurred-post"
        >
          <div aria-hidden="true" inert className="blur-[5px]">
            <h2>{post.title}</h2>
            <p className="ds-body">{post.snippet}</p>
          </div>
        </article>
      ))}
      <section className="ds-gate" aria-labelledby="visitor-gate-title">
        <div className="ds-blur" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <div>
          <DsLock />
          <strong id="visitor-gate-title">{threads.v3.gateTitle}</strong>
          <p>{threads.v3.gateText}</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Link href={signUpPath(next)} className={buttonClasses({ variant: "primary" })}>
              {threads.v3.gateCreate}
            </Link>
            <Link href={signInPath(next)} className={buttonClasses({ variant: "secondary" })}>
              {threads.v3.gateSignIn}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
