import type { Metadata } from "next";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { CartCourseItem } from "@/components/site/cart/cart-course-item";
import { CartEbookItem } from "@/components/site/cart/cart-ebook-item";
import { CartLineItem } from "@/components/site/cart/cart-line-item";
import { CoinsEarnNote } from "@/components/site/cart/coins-earn-note";
import { OrderSummary } from "@/components/site/cart/order-summary";
import { ButtonArrow, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cart as copy } from "@/content/cart";
import { courses as coursesCopy } from "@/content/courses";
import { signInPath } from "@/lib/auth-routes";
import { getSession } from "@/server/auth/session";
import { readCart } from "@/server/cart/cart";
import { currentCartOwner } from "@/server/cart/request";
import { getSetting } from "@/server/content/settings";
import { getPricingViewer } from "@/server/pricing";

export const metadata: Metadata = {
  title: copy.metaTitle,
  robots: { index: false, follow: false },
};

/**
 * The cart, for guests and signed-in users. Every line is priced again for
 * the viewer on each visit; lines that can't be bought as they are (hidden,
 * sold out, under the MOQ, over the stock) say so and hold up checkout.
 */
export default async function CartPage() {
  const [viewer, owner, shipping, discount, session, coinRules] = await Promise.all([
    getPricingViewer(),
    currentCartOwner(),
    getSetting("checkout.shipping"),
    getSetting("pricing.discount"),
    getSession(),
    getSetting("coins.rules"),
  ]);
  const cart = await readCart(owner, viewer, shipping, discount.percent);

  if (cart.lines.length === 0 && cart.ebooks.length === 0 && cart.courses.length === 0) {
    return (
      <div className="svs svs-trade" lang="en"><div className="svs-wrap">
        <EmptyState
          as="h1"
          icon={<ShoppingBag aria-hidden />}
          title={copy.empty.title}
          description={copy.empty.line}
          className="mx-auto max-w-2xl py-14"
          action={
            <Link href="/products" className={buttonClasses()}>
              {copy.empty.action}
              <ButtonArrow />
            </Link>
          }
        />
      </div></div>
    );
  }

  const count = cart.lines.length + cart.ebooks.length + cart.courses.length;
  return (
    <div className="svs svs-trade" lang="en">
      <div className="svs-wrap">
        <div className="svs-subhead">
          <span className="svs-kicker">
            <i />
            {copy.eyebrow}
          </span>
        </div>
        <Link href="/products" className="svs-btn svs-back">
          {copy.summary.continueShopping}
        </Link>
        <section className="svs-review">
          <span className="svs-kicker">{copy.eyebrow}</span>
          <h1>{copy.title}</h1>
          <p>{copy.itemCount(count)}</p>
          {cart.lines.length > 0 && (
            <ul aria-label={copy.listLabel}>
              {cart.lines.map((line) => (
                <CartLineItem key={line.productId} line={line} guest={viewer.kind === "guest"} />
              ))}
            </ul>
          )}
          {cart.ebooks.length > 0 && (
            <ul aria-label={copy.ebook.listLabel}>
              {cart.ebooks.map((line) => (
                <CartEbookItem key={line.ebookId} line={line} />
              ))}
            </ul>
          )}
          {cart.courses.length > 0 && (
            <ul aria-label={coursesCopy.cartLine.listLabel}>
              {cart.courses.map((line) => (
                <CartCourseItem key={line.courseId} line={line} />
              ))}
            </ul>
          )}

          <OrderSummary
            totals={cart.totals}
            coinsNote={<CoinsEarnNote rules={coinRules} orderPaise={cart.totals.subtotalPaise} />}
          >
            {cart.hasIssues ? (
              <>
                <p id="cart-blocked" className="svs-note" role="alert">
                  {copy.issues.summary}
                </p>
                <button type="button" disabled aria-describedby="cart-blocked" className="svs-btn svs-primary">
                  {copy.summary.checkout}
                </button>
              </>
            ) : (
              <Link
                href={session ? "/checkout" : signInPath("/checkout")}
                className="svs-btn svs-primary"
              >
                {session ? copy.summary.checkout : copy.summary.signInToCheckout}
              </Link>
            )}
          </OrderSummary>
        </section>
      </div>
    </div>
  );
}
