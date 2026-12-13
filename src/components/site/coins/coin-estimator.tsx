"use client";

import { useState } from "react";
import { coins as copy } from "@/content/coins";

type Rules = {
  earnPerThousandRupees: number;
  minOrderRupees: number;
  coinsPerRupee: number;
  maxRedeemPercent: number;
  maxRedeemCoins: number;
};

const inr = (n: number) =>
  `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const num = (value: string) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/**
 * "What would my order earn?": the estimator panel from the client's v10
 * Coins page, worked out from the live coin rules. It places no order.
 */
export function CoinEstimator({ rules }: { rules: Rules }) {
  const text = copy.v3.estimator;
  const [mode, setMode] = useState<"product" | "course">("product");
  const [amount, setAmount] = useState("10000");
  const [balance, setBalance] = useState("5000");
  const [recent, setRecent] = useState(false);

  const total = num(amount);
  const available = Math.floor(num(balance));
  const course = mode === "course";
  const earn =
    course || total < rules.minOrderRupees
      ? 0
      : Math.floor(total / 1000) * rules.earnPerThousandRupees;
  const cap = course
    ? Math.floor(total * rules.coinsPerRupee)
    : Math.min(
        Math.floor(((total * rules.maxRedeemPercent) / 100) * rules.coinsPerRupee),
        rules.maxRedeemCoins,
      );
  const usable = !course && recent ? 0 : Math.max(0, Math.min(available, cap));
  const rupees = usable / rules.coinsPerRupee;

  return (
    <section className="sx-desk-panel sx-calc">
      <span className="sx-eyebrow">{text.eyebrow}</span>
      <h2>{text.title}</h2>
      <p>{text.help(rules.coinsPerRupee, rules.maxRedeemPercent, rules.maxRedeemCoins / rules.coinsPerRupee)}</p>
      <form onSubmit={(event) => event.preventDefault()}>
        <label>
          {text.type}
          <select value={mode} onChange={(e) => setMode(e.target.value as "product" | "course")}>
            <option value="product">{text.products}</option>
            <option value="course">{text.course}</option>
          </select>
        </label>
        <label>
          {text.total}
          <input type="number" min={0} max={99999999} step=".01" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label>
          {text.balance}
          <input type="number" min={0} max={99999999} step={1} value={balance} onChange={(e) => setBalance(e.target.value)} />
        </label>
        <label className="sx-tick">
          <input type="checkbox" checked={recent && !course} disabled={course} onChange={(e) => setRecent(e.target.checked)} />{" "}
          {text.recent}
        </label>
      </form>
      <output aria-live="polite">
        <span>
          {text.earn}
          <b>{earn.toLocaleString("en-IN")} {text.coins}</b>
        </span>
        <span>
          {text.usable}
          <b>
            {usable.toLocaleString("en-IN")} = {inr(rupees)}
          </b>
        </span>
        <span>
          {text.after}
          <b>{inr(Math.max(0, total - rupees))}</b>
        </span>
      </output>
    </section>
  );
}
