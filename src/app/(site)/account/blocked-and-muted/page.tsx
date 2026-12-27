import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { blockAction, muteAction, notInterestedAction } from "@/app/(site)/doctor-talk/actions";
import { threads as copy } from "@/content/threads";
import { signInPath } from "@/lib/auth-routes";
import { getSession } from "@/server/auth/session";
import { listBlockedAndMuted } from "@/server/threads/blocks";

export const metadata: Metadata = {
  title: copy.blockedList.metaTitle,
  robots: { index: false, follow: false },
};

/**
 * "Blocked and muted" under /account: the members the signed-in member
 * blocked or muted in Dr. Talk and the posts marked Not interested, each with
 * an undo. Private to the member; nobody else is ever told about it.
 */
export default async function BlockedAndMutedPage() {
  const session = await getSession();
  if (!session) redirect(signInPath("/account/blocked-and-muted"));
  const list = await listBlockedAndMuted(session.user.id);
  const text = copy.blockedList;
  const undo =
    "inline-flex min-h-11 cursor-pointer items-center rounded-md border border-line px-3 text-sm font-bold text-brand hover:bg-surface-alt";

  return (
    <>
      <div className="sx-desk-intro">
        <div className="sx-wrap">
          <span className="sx-eyebrow">{text.eyebrow}</span>
          <h1 className="sx-desk-title">{text.title}</h1>
          <p>{text.intro}</p>
        </div>
      </div>
      <div className="sx-wrap sx-desk">
        <Link
          href="/account"
          className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand hover:underline"
        >
          <ChevronLeft aria-hidden className="size-4" />
          {text.back}
        </Link>
        <section aria-labelledby="blocked-title" className="sx-desk-panel mt-0! p-5 sm:p-6">
          <h2 id="blocked-title" className="text-h3 font-extrabold text-ink">
            {text.blocked}
          </h2>
          {list.blocked.length === 0 ? (
            <p className="mt-2 text-small text-muted">{text.noBlocked}</p>
          ) : (
            <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2" aria-labelledby="blocked-title">
              {list.blocked.map((person) => (
                <li key={person.id} className="flex min-w-0 items-center justify-between gap-3 border-b border-line pb-2">
                  <span className="min-w-0 truncate font-bold">{person.name}</span>
                  <form action={blockAction}>
                    <input type="hidden" name="userId" value={person.id} />
                    <input type="hidden" name="intent" value="unblock" />
                    <button type="submit" className={undo} aria-label={text.unblockFor(person.name)}>
                      {text.unblock}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="muted-title" className="sx-desk-panel p-5 sm:p-6">
          <h2 id="muted-title" className="text-h3 font-extrabold text-ink">
            {text.muted}
          </h2>
          {list.muted.length === 0 ? (
            <p className="mt-2 text-small text-muted">{text.noMuted}</p>
          ) : (
            <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2" aria-labelledby="muted-title">
              {list.muted.map((person) => (
                <li key={person.id} className="flex min-w-0 items-center justify-between gap-3 border-b border-line pb-2">
                  <span className="min-w-0 truncate font-bold">{person.name}</span>
                  <form action={muteAction}>
                    <input type="hidden" name="userId" value={person.id} />
                    <input type="hidden" name="intent" value="unmute" />
                    <button type="submit" className={undo} aria-label={text.unmuteFor(person.name)}>
                      {text.unmute}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="notint-title" className="sx-desk-panel p-5 sm:p-6">
          <h2 id="notint-title" className="text-h3 font-extrabold text-ink">
            {text.notInterested}
          </h2>
          {list.notInterested.length === 0 ? (
            <p className="mt-2 text-small text-muted">{text.noNotInterested}</p>
          ) : (
            <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2" aria-labelledby="notint-title">
              {list.notInterested.map((post) => (
                <li key={post.id} className="flex min-w-0 items-center justify-between gap-3 border-b border-line pb-2">
                  <span className="min-w-0 truncate font-bold">{post.title}</span>
                  <form action={notInterestedAction}>
                    <input type="hidden" name="threadId" value={post.id} />
                    <input type="hidden" name="intent" value="undo" />
                    <button type="submit" className={undo} aria-label={text.undoFor(post.title)}>
                      {text.undo}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
