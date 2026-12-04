import { CoinIcon } from "@/components/ui/coin-pill";
import { coins as copy } from "@/content/coins";
import { coinsEarned, type CoinRules } from "@/lib/coins";
import { formatPaise } from "@/lib/format";

export type EarnRules = Pick<CoinRules, "enabled" | "earnPerThousandRupees" | "minOrderRupees" | "earnAfterDelivery">;

/**
 * Under the order summary: the Saatvik Coins this order will earn, or how
 * much more it needs to reach the smallest order that earns coins. Nothing
 * when the programme is off or earning is set to 0.
 */
export function CoinsEarnNote({
  rules,
  orderPaise,
  basePaise = orderPaise,
}: {
  rules: EarnRules;
  /** The items total, before coins used (checked against the minimum). */
  orderPaise: number;
  /** The items total after coins used (what the coins are worked out on). */
  basePaise?: number;
}) {
  if (!rules.enabled || rules.earnPerThousandRupees <= 0 || orderPaise <= 0) return null;
  const earned = coinsEarned(basePaise, rules, orderPaise);
  const minPaise = rules.minOrderRupees * 100;
  let line: string;
  if (earned > 0) {
    line = copy.earnNote.earn(earned, rules.earnAfterDelivery);
  } else if (orderPaise < minPaise) {
    line = copy.earnNote.toEarn(
      formatPaise(minPaise - orderPaise),
      coinsEarned(minPaise, rules),
      formatPaise(minPaise),
    );
  } else {
    return null;
  }
  return (
    <p
      data-testid="coins-earn-note"
      className="mt-3 flex items-start gap-2.5 rounded-lg bg-gold-soft px-3 py-2.5 text-small font-semibold text-ink"
    >
      <CoinIcon className="size-5 text-[10px]" />
      <span>{line}</span>
    </p>
  );
}
