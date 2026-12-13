import type { Metadata } from "next";
import Link from "next/link";
import { CoinEstimator } from "@/components/site/coins/coin-estimator";
import { DeskIntro } from "@/components/site/v10/desk-intro";
import { coins as copy } from "@/content/coins";
import { coinReasonText } from "@/lib/coin-reason";
import { signInPath } from "@/lib/auth-routes";
import { coinValuePaise } from "@/lib/coins";
import { formatDate, formatINR, formatNumber, formatPaise } from "@/lib/format";
import { getSession } from "@/server/auth/session";
import { COIN_PAGE_SIZE, coinSummary, readCoinHistory } from "@/server/coins/ledger";
import { getSetting } from "@/server/content/settings";
import { db } from "@/server/db";

export const metadata: Metadata = { title: copy.metaTitle };

function pageOf(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = Number(raw);
  return Number.isInteger(page) && page > 0 && page <= 10_000 ? page : 1;
}

/**
 * Super Coins. Everyone sees how to earn and use them; a signed-in user also
 * sees their balance and history (read from the ledger on every visit).
 */
export default async function CoinsPage({ searchParams }: PageProps<"/coins">) {
  const [session, rules] = await Promise.all([getSession(), getSetting("coins.rules")]);
  const page = pageOf((await searchParams).page);
  const [summary, history] = session
    ? await Promise.all([coinSummary(db, session.user.id), readCoinHistory(session.user.id, page)])
    : [null, null];
  const pageCount = history ? Math.max(1, Math.ceil(history.total / COIN_PAGE_SIZE)) : 1;
  const pageHref = (target: number) => (target > 1 ? `/coins?page=${target}` : "/coins");

  const v3 = copy.v3;
  const rupeesOf = (coins: number) => formatPaise(coinValuePaise(coins, rules));
  const rulesGlance = [
    {
      title: v3.rules.earn,
      text: copy.earn.order(
        rules.earnPerThousandRupees,
        formatINR(1_000),
        rules.minOrderRupees > 0 ? formatINR(rules.minOrderRupees) : null,
        rules.earnAfterDelivery,
      ),
    },
    {
      title: v3.rules.activities,
      text: copy.earn.extras(rules.quizReward, rules.interestsReward, rules.detailsReward) ?? "",
    },
    {
      title: v3.rules.use,
      text: `${copy.use.line(rules.coinsPerRupee, rules.maxRedeemPercent)} ${copy.use.limits(rules.maxRedeemCoins, rules.redeemCooldownDays)}`,
    },
    { title: v3.rules.courses, text: v3.coursesLine(rules.expiryDays) },
  ];

  return (
    <>
      <DeskIntro eyebrow={v3.eyebrow} title={copy.title2}>
        {v3.intro}
      </DeskIntro>
      <div className="sx-wrap sx-desk">
        {!rules.enabled && (
          <p role="status" className="sx-desk-panel">
            {copy.paused}
          </p>
        )}
        <div className="sx-desk-grid">
          <CoinEstimator rules={rules} />
          <section className="sx-desk-panel sx-wallet" aria-labelledby="coin-balance">
            <span className="sx-eyebrow">{v3.wallet.eyebrow}</span>
            <h2 id="coin-balance">{v3.wallet.title}</h2>
            {summary ? (
              <>
                <p>
                  <b>{copy.balance.coins(summary.balance)}</b> · {copy.balance.worth(rupeesOf(summary.balance))}
                  {summary.nextExpiry && (
                    <>
                      {" · "}
                      {copy.balance.expiry(summary.nextExpiry.coins, formatDate(summary.nextExpiry.at))}
                    </>
                  )}
                </p>
                <Link className="sx-button" href="/products">
                  {copy.use.shop}
                </Link>
                <p className="sx-small">{v3.wallet.signedIn}</p>
              </>
            ) : (
              <>
                <p>{v3.wallet.signedOut}</p>
                <Link className="sx-button" href={signInPath("/coins")}>
                  {copy.signIn}
                </Link>
                <p className="sx-small">{v3.wallet.note}</p>
              </>
            )}
          </section>
        </div>

        <section className="sx-desk-panel">
          <h2>{v3.rulesTitle}</h2>
          <div className="sx-rules">
            {rulesGlance.map((rule) => (
              <div key={rule.title}>
                <b>{rule.title}</b>
                <p>{rule.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="sx-desk-panel sx-coin-history" aria-labelledby="coin-history">
          <span className="sx-eyebrow">
            {history ? copy.history.entries(history.total) : copy.history.signInRequired}
          </span>
          <h2 id="coin-history">{copy.history.title}</h2>
          {!history ? (
            <ul className="sx-coin-list">
              {copy.history.kinds.map((kind) => (
                <li key={kind.title}>
                  <span>
                    <b>{kind.title}</b>
                    <small>{kind.text}</small>
                  </span>
                  <strong>{kind.amount}</strong>
                  <em>{kind.note}</em>
                </li>
              ))}
            </ul>
          ) : history.items.length === 0 ? (
            <p>{copy.history.empty}</p>
          ) : (
            <ul className="sx-coin-list" aria-label={copy.history.title}>
              {history.items.map((entry) => (
                <li key={entry.id}>
                  <span>
                    <b>{coinReasonText(entry)}</b>
                    <small>{formatDate(entry.createdAt)}</small>
                  </span>
                  <strong data-negative={entry.amount < 0 ? "" : undefined}>
                    <span className="sr-only">{entry.amount < 0 ? "−" : "+"}</span>
                    <span aria-hidden>{entry.amount < 0 ? "− " : "+ "}</span>
                    {formatNumber(Math.abs(entry.amount))}
                  </strong>
                  <em>
                    {entry.expiresAt && entry.amount > 0 ? copy.history.expiresOn(formatDate(entry.expiresAt)) : "—"}
                  </em>
                </li>
              ))}
            </ul>
          )}
          {history && pageCount > 1 && (
            <nav aria-label={copy.history.pageOf(page, pageCount)} className="sx-coin-pager">
              {page > 1 ? (
                <Link className="sx-inline" href={pageHref(page - 1)}>
                  {copy.history.prev}
                </Link>
              ) : (
                <span />
              )}
              <span>{copy.history.pageOf(page, pageCount)}</span>
              {page < pageCount ? (
                <Link className="sx-inline" href={pageHref(page + 1)}>
                  {copy.history.next}
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </section>
      </div>
    </>
  );
}
