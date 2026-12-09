// Explainable research SIGNAL derived from the Strunery risk assessment and CoinGecko market data.
// A research aid, never investment advice. "BUY WATCHLIST" means "candidate to add to a watchlist",
// never an instruction to buy.
//
// Pure module: no "server-only", no fetching. Deterministic for a given input.
//
// Rules:
// - The rules run in a fixed order and the first that applies decides the signal; the result
//   always names that rule.
// - Missing, null or unparseable inputs never count as favourable: they appear in `missing`
//   and can never produce BUY WATCHLIST.
// - All thresholds live in SIGNAL_THRESHOLDS below; the UI renders its table from
//   signalThresholdRows() so the documentation cannot drift from the code.

import { num, type RiskAssessment, type RiskLevel } from "./risk";

export const SIGNAL_MODEL_VERSION = "1";

export const SIGNAL_THRESHOLDS = {
  /** Risk levels that force AVOID. */
  avoidRiskLevels: ["CRITICAL", "HIGH"],
  /** The only risk level that allows BUY WATCHLIST. */
  buyWatchlistRiskLevel: "LOW",
  /** Token total liquidity (total_reserve_in_usd), USD: BUY WATCHLIST needs at least this. */
  minLiquidityUsd: 250_000,
  /** Token 24h volume (volume_usd.h24), USD: BUY WATCHLIST needs at least this. */
  minVolume24hUsd: 50_000,
  /** Main pool 24h price change, %: BUY WATCHLIST needs a value inside this inclusive range. */
  change24hPct: { min: 2, max: 100 },
  /** When main pool 24h buys and sells are both known, BUY WATCHLIST needs buys >= sells. */
  requireBuysAtLeastSells: true,
} as const;

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Signal = "BUY_WATCHLIST" | "WATCH" | "AVOID";
export const SIGNALS: readonly Signal[] = ["BUY_WATCHLIST", "WATCH", "AVOID"];

export const SIGNAL_LABEL: Record<Signal, string> = {
  BUY_WATCHLIST: "BUY WATCHLIST",
  WATCH: "WATCH",
  AVOID: "AVOID",
};

export const SIGNAL_MEANING: Record<Signal, string> = {
  BUY_WATCHLIST: "Candidate to add to a watchlist for further research. Not an instruction to buy.",
  WATCH: "Keep an eye on it. The data does not meet every condition for a watchlist candidate.",
  AVOID: "The risk model flagged a HIGH or CRITICAL level. Not suitable as a watchlist candidate.",
};

type Raw = number | string | boolean | null | undefined;

export interface SignalInput {
  /** Output of evaluateRisk(). Only `level` and `modelVersion` are used. */
  risk: Pick<RiskAssessment, "level" | "modelVersion">;
  market: {
    /** Token total liquidity, USD (token: total_reserve_in_usd). */
    liquidityUsd: Raw;
    /** Token 24h volume, USD (token: volume_usd.h24). */
    volume24hUsd: Raw;
    /** Main pool price change, % (main pool: price_change_percentage.h1/h6/h24). */
    change1hPct: Raw;
    change6hPct: Raw;
    change24hPct: Raw;
    /** Main pool 24h transaction counts (main pool: transactions.h24.buys/sells). */
    buys24h: Raw;
    sells24h: Raw;
    /** Main pool age, hours (main pool: pool_created_at). */
    poolAgeHours: Raw;
  };
}

/**
 * Effect of one reason, always relative to the BUY WATCHLIST bar:
 * - supports: the condition is met
 * - blocks:   the condition is not met (or, for risk HIGH/CRITICAL, forces AVOID)
 * - nodata:   the value was missing, so the check could not run (never counted as met)
 * - info:     context only, not used by any rule
 */
export type ReasonEffect = "supports" | "blocks" | "nodata" | "info";

export interface SignalReason {
  id: string;
  label: string;
  observed: string;
  threshold: string;
  effect: ReasonEffect;
  /** True for the reasons that decided the result. */
  decisive: boolean;
  source: string;
}

export type SignalRuleId = "avoid_high_risk" | "watch_insufficient_data" | "buy_watchlist_all_met" | "watch_conditions_not_met";

export interface SignalAssessment {
  signal: Signal;
  /** The rule that decided the result, in plain words. */
  rule: { id: SignalRuleId; order: number; label: string; explanation: string };
  reasons: SignalReason[];
  missing: Array<{ id: string; label: string; reason: string }>;
  riskLevel: RiskLevel;
  riskModelVersion: string;
  modelVersion: string;
}

/* ------------------------------------------------------------------ */
/* Formatting (kept local so the engine has no UI dependencies)        */
/* ------------------------------------------------------------------ */

const usd = (n: number) => "$" + new Intl.NumberFormat("en-US", { notation: n >= 10_000 ? "compact" : "standard", maximumFractionDigits: 2 }).format(n);
const pct = (n: number) => `${n > 0 ? "+" : ""}${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n)}%`;
const plain = (n: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n);
const age = (h: number) => (h < 48 ? `${plain(h)}h` : `${plain(h / 24)}d`);
const NO_DATA = "no data";

export const RISK_LEVEL_LABEL: Record<RiskLevel, string> = {
  LOW: "LOW", MODERATE: "MODERATE", HIGH: "HIGH", CRITICAL: "CRITICAL", INSUFFICIENT_DATA: "INSUFFICIENT DATA",
};

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */

const T = SIGNAL_THRESHOLDS;
const isAvoidLevel = (l: RiskLevel) => (T.avoidRiskLevels as readonly string[]).includes(l);

export function evaluateSignal(input: SignalInput): SignalAssessment {
  const level = input.risk.level;
  const m = input.market;
  const liq = num(m.liquidityUsd);
  const vol = num(m.volume24hUsd);
  const ch24 = num(m.change24hPct);
  const ch1 = num(m.change1hPct);
  const ch6 = num(m.change6hPct);
  const buys = num(m.buys24h);
  const sells = num(m.sells24h);
  const poolAge = num(m.poolAgeHours);

  const reasons: SignalReason[] = [];
  const missing: SignalAssessment["missing"] = [];
  const add = (r: Omit<SignalReason, "decisive">) => { reasons.push({ ...r, decisive: false }); return reasons.at(-1)!; };
  const miss = (id: string, label: string, reason: string) => missing.push({ id, label, reason });

  // 1. Risk level
  const riskReason = add({
    id: "risk_level", label: "Strunery risk level", observed: RISK_LEVEL_LABEL[level],
    threshold: `${T.avoidRiskLevels.join(" or ")} → AVOID · BUY WATCHLIST needs ${T.buyWatchlistRiskLevel}`,
    effect: level === "INSUFFICIENT_DATA" ? "nodata" : level === T.buyWatchlistRiskLevel ? "supports" : "blocks",
    source: `Strunery risk model v${input.risk.modelVersion}`,
  });
  if (level === "INSUFFICIENT_DATA") miss("risk_level", "Strunery risk level", "The risk model had too little data to assign a level.");

  // 2. Liquidity
  const liqReason = add({
    id: "liquidity", label: "Total liquidity", observed: liq === null ? NO_DATA : usd(liq),
    threshold: `≥ ${usd(T.minLiquidityUsd)}`,
    effect: liq === null ? "nodata" : liq >= T.minLiquidityUsd ? "supports" : "blocks",
    source: "token: total_reserve_in_usd",
  });
  if (liq === null) miss("liquidity", "Total liquidity", "Total liquidity was not reported.");

  // 3. Volume
  const volReason = add({
    id: "volume_24h", label: "24h volume", observed: vol === null ? NO_DATA : usd(vol),
    threshold: `≥ ${usd(T.minVolume24hUsd)}`,
    effect: vol === null ? "nodata" : vol >= T.minVolume24hUsd ? "supports" : "blocks",
    source: "token: volume_usd.h24",
  });
  if (vol === null) miss("volume_24h", "24h volume", "24h volume was not reported.");

  // 4. 24h momentum
  const chInRange = ch24 !== null && ch24 >= T.change24hPct.min && ch24 <= T.change24hPct.max;
  const chReason = add({
    id: "change_24h", label: "24h price change", observed: ch24 === null ? NO_DATA : pct(ch24),
    threshold: `between ${pct(T.change24hPct.min)} and ${pct(T.change24hPct.max)}`,
    effect: ch24 === null ? "nodata" : chInRange ? "supports" : "blocks",
    source: "main pool: price_change_percentage.h24",
  });
  if (ch24 === null) miss("change_24h", "24h price change", "The main pool 24h price change was not reported.");

  // 5. Buy/sell balance (only a condition when both counts are known)
  const flowKnown = buys !== null && sells !== null;
  const flowOk = flowKnown && buys >= sells;
  const flowReason = add({
    id: "buys_vs_sells", label: "24h buys vs sells",
    observed: flowKnown ? `${plain(buys)} buys · ${plain(sells)} sells` : NO_DATA,
    threshold: "buys ≥ sells (only when both are known)",
    effect: !flowKnown ? "nodata" : flowOk ? "supports" : "blocks",
    source: "main pool: transactions.h24.buys / sells",
  });
  if (!flowKnown) miss("buys_vs_sells", "24h buys vs sells", "Buy and sell counts were not both reported, so this condition was skipped. It is not counted as met.");

  // Context only
  add({ id: "change_1h", label: "1h price change (context)", observed: ch1 === null ? NO_DATA : pct(ch1), threshold: "not used by any rule", effect: "info", source: "main pool: price_change_percentage.h1" });
  add({ id: "change_6h", label: "6h price change (context)", observed: ch6 === null ? NO_DATA : pct(ch6), threshold: "not used by any rule", effect: "info", source: "main pool: price_change_percentage.h6" });
  add({ id: "pool_age", label: "Main pool age (context)", observed: poolAge === null ? NO_DATA : age(poolAge), threshold: "not used directly; scored by the risk model", effect: "info", source: "main pool: pool_created_at" });

  const base = { reasons, missing, riskLevel: level, riskModelVersion: input.risk.modelVersion, modelVersion: SIGNAL_MODEL_VERSION };

  // Rule 1: AVOID on HIGH/CRITICAL risk, whatever the momentum.
  if (isAvoidLevel(level)) {
    riskReason.decisive = true;
    return {
      ...base, signal: "AVOID",
      rule: { id: "avoid_high_risk", order: 1, label: "Rule 1: risk HIGH or CRITICAL → AVOID", explanation: `The risk level is ${RISK_LEVEL_LABEL[level]}, which forces AVOID regardless of liquidity, volume or momentum.` },
    };
  }

  // Rule 2: WATCH when the data needed for a decision is missing.
  const insufficient: SignalReason[] = [];
  if (level === "INSUFFICIENT_DATA") insufficient.push(riskReason);
  if (liq === null) insufficient.push(liqReason);
  if (ch24 === null) insufficient.push(chReason);
  if (insufficient.length) {
    insufficient.forEach((r) => (r.decisive = true));
    return {
      ...base, signal: "WATCH",
      rule: { id: "watch_insufficient_data", order: 2, label: "Rule 2: insufficient data → WATCH", explanation: `Missing: ${insufficient.map((r) => r.label.toLowerCase()).join(", ")}. Without it the signal cannot be BUY WATCHLIST.` },
    };
  }

  // Rule 3: BUY WATCHLIST when every condition is met.
  const conditions = [riskReason, liqReason, volReason, chReason, ...(T.requireBuysAtLeastSells && flowKnown ? [flowReason] : [])];
  const blocked = conditions.filter((r) => r.effect !== "supports");
  if (blocked.length === 0) {
    conditions.forEach((r) => (r.decisive = true));
    return {
      ...base, signal: "BUY_WATCHLIST",
      rule: {
        id: "buy_watchlist_all_met", order: 3, label: "Rule 3: every condition met → BUY WATCHLIST",
        explanation: `Risk is LOW and liquidity, 24h volume and 24h momentum meet their thresholds${flowKnown ? ", with buys at least equal to sells" : "; buy and sell counts were not both available, so that condition was skipped"}. A watchlist candidate, not an instruction to buy.`,
      },
    };
  }

  // Rule 4: otherwise WATCH.
  blocked.forEach((r) => (r.decisive = true));
  return {
    ...base, signal: "WATCH",
    rule: { id: "watch_conditions_not_met", order: 4, label: "Rule 4: not every condition met → WATCH", explanation: `Not met: ${blocked.map((r) => `${r.label.toLowerCase()} (${r.observed})`).join(", ")}.` },
  };
}

/** One-line summary for the Decision Log. */
export function summarizeSignal(a: SignalAssessment): string {
  return `${SIGNAL_LABEL[a.signal]} by ${a.rule.label.replace(/^Rule (\d):.*/, "rule $1")}. ${a.rule.explanation}`.slice(0, 280);
}

/* ------------------------------------------------------------------ */
/* Thresholds table (rendered by the UI from the same constants)       */
/* ------------------------------------------------------------------ */

export function signalThresholdRows(): Array<{ rule: string; condition: string; result: string }> {
  return [
    { rule: "1", condition: `Risk level is ${T.avoidRiskLevels.join(" or ")}`, result: "AVOID" },
    { rule: "2", condition: "Risk level is INSUFFICIENT DATA, or total liquidity is missing, or the 24h price change is missing", result: "WATCH (insufficient data)" },
    {
      rule: "3",
      condition: `Risk level ${T.buyWatchlistRiskLevel}, total liquidity ≥ ${usd(T.minLiquidityUsd)}, 24h volume ≥ ${usd(T.minVolume24hUsd)}, 24h price change between ${pct(T.change24hPct.min)} and ${pct(T.change24hPct.max)} (inclusive)${T.requireBuysAtLeastSells ? ", and buys ≥ sells when both counts are known" : ""}`,
      result: "BUY WATCHLIST",
    },
    { rule: "4", condition: "Anything else (for example risk MODERATE, low volume, or flat or negative momentum)", result: "WATCH" },
  ];
}
