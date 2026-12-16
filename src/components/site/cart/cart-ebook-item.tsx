"use client";

import { useTransition } from "react";
import Link from "next/link";
import { removeEbookFromCartAction } from "@/app/(site)/cart/actions";
import { EbookCover } from "@/components/site/ebooks/ebook-cover";
import { useToast } from "@/components/ui/toast";
import { cart as copy } from "@/content/cart";
import { ebookHref } from "@/lib/ebooks";
import { formatPaise } from "@/lib/format";
import type { CartEbookLine } from "@/server/cart/cart";

const text = copy.ebook;

/** A paid ebook in the cart: one copy, nothing to deliver; remove only. */
export function CartEbookItem({ line }: { line: CartEbookLine }) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const issueId = `cart-ebook-issue-${line.ebookId}`;

  const remove = () =>
    startTransition(async () => {
      const result = await removeEbookFromCartAction({ ebookId: line.ebookId });
      if (result.ok) toast({ title: copy.removed, description: line.title });
      else toast({ tone: "error", title: result.message });
    });

  return (
    <li>
      <Link href={ebookHref(line.slug)} tabIndex={-1} aria-hidden>
        <EbookCover src={line.cover} />
      </Link>
      <div aria-busy={pending || undefined}>
        <small>{text.kind}</small>
        <h3>
          <Link href={ebookHref(line.slug)}>{line.title}</Link>
        </h3>
        {line.author && <p>{text.by(line.author)}</p>}
        <p>{text.note}</p>
        {!line.issue && <span className="svs-cartlineprice">{formatPaise(line.lineTotalPaise)}</span>}
        <button
          type="button"
          className="svs-remove"
          disabled={pending}
          aria-label={copy.line.removeLabel(line.title)}
          aria-describedby={line.issue ? issueId : undefined}
          onClick={remove}
        >
          {copy.line.remove}
        </button>
        {line.issue && (
          <p id={issueId} className="svs-note" role="alert">
            {line.issue.kind === "owned" ? text.owned : text.unavailable}
          </p>
        )}
      </div>
    </li>
  );
}
