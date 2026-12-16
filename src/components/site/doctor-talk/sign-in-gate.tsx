import Link from "next/link";
import { signInPath } from "@/lib/auth-routes";
import { threads } from "@/content/threads";
import { DsLock } from "./ds-icons";

/**
 * Shown to signed-out visitors under the preview thread (the client's v10
 * `.ds-gate`). The blurred boxes are empty placeholder shapes, not real
 * posts, so nothing hidden is sent to the browser.
 */
export function SignInGate({ next }: { next: string; rows?: number }) {
  return (
    <section className="ds-gate">
      <div className="ds-blur" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div>
        <DsLock />
        <strong>{threads.v3.gateTitle}</strong>
        <p>{threads.v3.gateText}</p>
        <Link href={signInPath(next)} className="ds-primary">
          {threads.signIn}
        </Link>
      </div>
    </section>
  );
}
