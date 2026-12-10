// Explainable risk INDICATORS derived from CoinGecko data. Not investment advice.
// Pure module: no "server-only", no fetching. Deterministic for a given input.
//
// Rules:
// - Every finding states what was checked, the value, the threshold and the CoinGecko field.
// - Missing, null or "unknown" inputs give status "nodata": they never count as a pass
//   and they lower the coverage figure.
// - All thresholds live in RISK_THRESHOLDS below; the UI renders its table from thresholdRows()
//   so the documentation cannot drift from the code.

export const RISK_MODEL_VERSION = "1";

export const RISK_THRESHOLDS = {
  /** Token total liquidity (total_reserve_in_usd), USD: flagged when BELOW. */
  liquidityUsd: { CRITICAL: 10_000, HIGH: 50_000, MODERATE: 250_000 },
  /** 24h volume / liquidity: flagged when ABOVE. */
  volumeToLiquidity: { HIGH: 200, MODERATE: 50 },
  /** Top-10 holder share, %: flagged when ABOVE. */
  top10Pct: { HIGH: 80, MODERATE: 60 },
  /** Largest single non-labelled holder, %: flagged when ABOVE. */
  largestHolderPct: { HIGH: 30, MODERATE: 15 },
  /** Developer holding, %: flagged when ABOVE. */
  developerHoldingPct: { HIGH: 20, MODERATE: 5 },
  /** Main pool age, hours: flagged when BELOW. */
  poolAgeHours: { HIGH: 1, MODERATE: 24 },
  /** Absolute 24h price change of the main pool, %: flagged when ABOVE. */
  priceMove24hPct: { extreme: 1000, MODERATE: 100, thinLiquidityUsd: 250_000 },
  /** GT score as reported (0–100): flagged when BELOW. */
  gtScore: { HIGH: 30, MODERATE: 60 },
  /** Holders count: flagged when BELOW. */
  holdersCount: { HIGH: 100, MODERATE: 1000 },
  /** Holder count change over 30 days, %: flagged when it DROPS by more than this. */
  holdersTrendDropPct: { MODERATE: 30 },
  /** Coverage = checks with data / total checks. */
  coverage: { insufficientBelow: 0.4, lowRequiresAtLeast: 0.6 },
  /** Flags at the same level needed to escalate one level. */
  escalationCount: 3,
  /** Case-insensitive "contains" match on holder labels treated as pools/LP/exchanges/programs. */
  poolLabelKeywords: ["lp", "pool", "exchange", "vault", "program", "burn"],
} as const;

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Severity = "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
export type RiskLevel = Severity | "INSUFFICIENT_DATA";
export type CheckStatus = "pass" | "flag" | "nodata";
type Raw = number | string | boolean | null;

export interface RiskInput {
  liquidityUsd: Raw;
  volume24hUsd: Raw;
  fdvUsd: Raw;
  mainPool: {
    liquidityUsd: Raw;
    volume24hUsd: Raw;
    ageHours: Raw;
    change24hPct: Raw;
    buys24h: Raw;
    sells24h: Raw;
  } | null;
  info: {
    gtScore: Raw;
    gtVerified: Raw;
    /** As reported (string). */
    isHoneypot: Raw;
    /** As reported: null, "no", an address. `undefined` = field missing or unexpected type. */
    mintAuthority: Raw | undefined;
    freezeAuthority: Raw | undefined;
    developerHoldingPct: Raw;
    holdersCount: Raw;
    top10Pct: Raw;
  } | null;
  topHolders: Array<{ rank: Raw; label: Raw; percentage: Raw }> | null;
  holdersTrend30dPct: Raw;
}

export interface Finding {
  id: string;
  category: "Security" | "Liquidity" | "Holders" | "Market" | "Reputation";
  title: string;
  status: CheckStatus;
  severity: Severity | null;
  value: string;
  threshold: string;
  source: string;
  explanation: string;
}

export interface RiskAssessment {
  level: RiskLevel;
  coverage: number;
  checksWithData: number;
  totalChecks: number;
  findings: Finding[];
  notEvaluated: Array<{ id: string; title: string; reason: string }>;
  /** Informational lines, not scored. */
  info: Array<{ label: string; value: string; source: string }>;
  modelVersion: string;
}

export const SEVERITY_ORDER: Severity[] = ["LOW", "MODERATE", "HIGH", "CRITICAL"];
const rank = (s: Severity) => SEVERITY_ORDER.indexOf(s);

/* ------------------------------------------------------------------ */
/* Normalization of raw / "as reported" values (ONE place)             */
/* ------------------------------------------------------------------ */

/** Number or null. Strings are parsed; "", NaN, booleans and Infinity become null. */
export function num(v: Raw | undefined): number | null {
  if (v === null || v === undefined || typeof v === "boolean") return null;
  if (typeof v === "string" && v.trim() === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * is_honeypot as reported. CONVENTION FROM OBSERVED RESPONSES, TO BE CONFIRMED ON MORE TOKENS:
 * "yes"/"true" (or boolean true) = honeypot, "no"/"false" (or false) = not a honeypot,
 * anything else (including "unknown" and null) = no data.
 */
export function normalizeHoneypot(v: Raw | undefined): "yes" | "no" | "unknown" {
  if (v === true) return "yes";
  if (v === false) return "no";
  if (typeof v !== "string") return "unknown";
  const s = v.trim().toLowerCase();
  if (s === "yes" || s === "true") return "yes";
  if (s === "no" || s === "false") return "no";
  return "unknown";
}

/**
 * mint_authority / freeze_authority as reported. CONVENTION FROM OBSERVED RESPONSES, TO BE
 * CONFIRMED ON MORE TOKENS:
 * - null, "no", "none", "null", "" or false = CoinGecko reports no authority (not a guarantee)
 * - any other non-empty string (an address) or true = authority present
 * - undefined (field missing or of an unexpected type) = no data
 */
export function normalizeAuthority(v: Raw | undefined): "none" | "present" | "unknown" {
  if (v === undefined) return "unknown";
  if (v === null || v === false) return "none";
  if (v === true) return "present";
  if (typeof v !== "string") return "unknown";
  const s = v.trim().toLowerCase();
  if (s === "" || s === "no" || s === "none" || s === "null") return "none";
  return "present";
}

/** True when a holder label suggests a pool, LP, exchange, vault, program or burn address. */
export function isPoolLikeLabel(label: Raw): boolean {
  if (typeof label !== "string") return false;
  const l = label.toLowerCase();
  return RISK_THRESHOLDS.poolLabelKeywords.some((k) => l.includes(k));
}

/** Percentage change between the first and last point of a series, or null if either end is unusable. */
export function holdersTrendPct(points: Array<{ t: number; count: number }>): number | null {
  if (points.length < 2) return null;
  const sorted = [...points].sort((a, b) => a.t - b.t);
  const first = sorted[0]!.count, last = sorted.at(-1)!.count;
  if (!Number.isFinite(first) || !Number.isFinite(last) || first <= 0) return null;
  return ((last - first) / first) * 100;
}

/* ------------------------------------------------------------------ */
/* Formatting (kept local so the engine has no UI dependencies)        */
/* ------------------------------------------------------------------ */

const usd = (n: number) => "$" + new Intl.NumberFormat("en-US", { notation: n >= 10_000 ? "compact" : "standard", maximumFractionDigits: 2 }).format(n);
const pct = (n: number) => `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n)}%`;
const plain = (n: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n);
const NO_DATA = "no data";

/* ------------------------------------------------------------------ */
/* Checks                                                              */
/* ------------------------------------------------------------------ */

type Base = Pick<Finding, "id" | "category" | "title" | "source" | "threshold">;
const pass = (b: Base, value: string, explanation: string): Finding => ({ ...b, status: "pass", severity: null, value, explanation });
const flag = (b: Base, severity: Severity, value: string, explanation: string): Finding => ({ ...b, status: "flag", severity, value, explanation });
const nodata = (b: Base, reason: string): Finding => ({ ...b, status: "nodata", severity: null, value: NO_DATA, explanation: reason });

/** Tiered "below" check: thresholds checked from most to least severe. */
function below(v: number, tiers: Array<[Severity, number]>): Severity | null {
  for (const [s, t] of tiers) if (v < t) return s;
  return null;
}
/** Tiered "above" check. */
function above(v: number, tiers: Array<[Severity, number]>): Severity | null {
  for (const [s, t] of tiers) if (v > t) return s;
  return null;
}

const T = RISK_THRESHOLDS;

function checkHoneypot(i: RiskInput): Finding {
  const b: Base = { id: "honeypot", category: "Security", title: "Honeypot reported", source: "token info: is_honeypot", threshold: 'reported "yes" → CRITICAL' };
  const raw = i.info?.isHoneypot ?? null;
  const n = normalizeHoneypot(raw);
  if (n === "unknown") return nodata(b, raw === null ? "CoinGecko did not report a honeypot status." : `CoinGecko reported "${String(raw)}", which is not a definite yes or no.`);
  if (n === "yes") return flag(b, "CRITICAL", String(raw), "CoinGecko reports this token as a honeypot: buying may be possible while selling is blocked.");
  return pass(b, String(raw), "CoinGecko reports this token is not a honeypot.");
}

function checkLiquidity(i: RiskInput): Finding {
  const L = T.liquidityUsd;
  const b: Base = { id: "liquidity", category: "Liquidity", title: "Total liquidity", source: "token: total_reserve_in_usd", threshold: `< ${usd(L.CRITICAL)} CRITICAL · < ${usd(L.HIGH)} HIGH · < ${usd(L.MODERATE)} MODERATE` };
  const v = num(i.liquidityUsd);
  if (v === null) return nodata(b, "Total liquidity was not reported.");
  const s = below(v, [["CRITICAL", L.CRITICAL], ["HIGH", L.HIGH], ["MODERATE", L.MODERATE]]);
  return s ? flag(b, s, usd(v), "Thin liquidity means small trades can move the price a lot and exits can be costly.") : pass(b, usd(v), "Liquidity is above the highest threshold.");
}

function checkVolumeToLiquidity(i: RiskInput): Finding {
  const V = T.volumeToLiquidity;
  const b: Base = { id: "volume_liquidity", category: "Market", title: "24h volume to liquidity", source: "token: volume_usd.h24 ÷ total_reserve_in_usd", threshold: `> ${V.HIGH}× HIGH · > ${V.MODERATE}× MODERATE` };
  const vol = num(i.volume24hUsd), liq = num(i.liquidityUsd);
  if (vol === null || liq === null) return nodata(b, vol === null ? "24h volume was not reported." : "Total liquidity was not reported.");
  if (liq <= 0) return nodata(b, "Total liquidity is zero, so the ratio is undefined.");
  const r = vol / liq;
  const s = above(r, [["HIGH", V.HIGH], ["MODERATE", V.MODERATE]]);
  return s ? flag(b, s, `${plain(r)}×`, "Volume far above liquidity can indicate wash trading or extreme churn.") : pass(b, `${plain(r)}×`, "Volume relative to liquidity is within the expected range.");
}

function checkAuthority(i: RiskInput, kind: "mint" | "freeze"): Finding {
  const field = kind === "mint" ? "mint_authority" : "freeze_authority";
  const b: Base = {
    id: `${kind}_authority`, category: "Security", title: kind === "mint" ? "Mint authority" : "Freeze authority",
    source: `token info: ${field}`, threshold: "authority present → HIGH",
  };
  const raw = kind === "mint" ? i.info?.mintAuthority : i.info?.freezeAuthority;
  const n = normalizeAuthority(i.info ? raw : undefined);
  if (n === "unknown") return nodata(b, `CoinGecko did not report ${field}.`);
  if (n === "present") {
    return flag(b, "HIGH", typeof raw === "string" ? shortAddr(raw) : "present", kind === "mint"
      ? "An account can still mint new tokens, which can dilute holders."
      : "An account can freeze token accounts, which can block transfers.");
  }
  return pass(b, "none reported", "CoinGecko reports no authority address. This is not a guarantee.");
}

function shortAddr(a: string) { return a.length > 12 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a; }

function topHolderStats(i: RiskInput) {
  const rows = (i.topHolders ?? [])
    .map((h) => ({ rank: num(h.rank), label: h.label, pct: num(h.percentage) }))
    .filter((h): h is { rank: number | null; label: Raw; pct: number } => h.pct !== null)
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity))
    .slice(0, 10);
  const hasLabels = rows.some((r) => typeof r.label === "string" && r.label.trim() !== "");
  const all = rows.length ? rows.reduce((s, r) => s + r.pct, 0) : null;
  const excl = rows.length && hasLabels ? rows.filter((r) => !isPoolLikeLabel(r.label)).reduce((s, r) => s + r.pct, 0) : null;
  const unlabelled = rows.filter((r) => !(typeof r.label === "string" && r.label.trim() !== ""));
  const largestUnlabelled = unlabelled.length ? Math.max(...unlabelled.map((r) => r.pct)) : null;
  return { rows, all, excl, largestUnlabelled, hasLabels };
}

function checkConcentration(i: RiskInput): Finding {
  const C = T.top10Pct;
  const b: Base = {
    id: "top10_concentration", category: "Holders", title: "Top 10 holder concentration",
    source: "token info: holders.distribution_percentage.top_10; top holders: percentage, label",
    threshold: `> ${pct(C.HIGH)} HIGH · > ${pct(C.MODERATE)} MODERATE (lower of the two figures)`,
  };
  const reported = num(i.info?.top10Pct ?? null);
  const { all, excl } = topHolderStats(i);
  const gross = reported ?? all;
  if (gross === null) return nodata(b, "Neither the top-10 share nor the top holders list was reported.");
  const basis = excl === null ? gross : Math.min(gross, excl);
  const value = excl === null
    ? `${pct(gross)}${reported === null ? " (sum of top holders)" : ""}`
    : `${pct(gross)} reported · ${pct(excl)} excluding pool/exchange-labelled holders`;
  const note = "The reported share can include liquidity pools, exchanges and program wallets.";
  const s = above(basis, [["HIGH", C.HIGH], ["MODERATE", C.MODERATE]]);
  return s ? flag(b, s, value, `A few wallets hold most of the supply. ${note}`) : pass(b, value, `Top-10 concentration is below the thresholds. ${note}`);
}

function checkLargestHolder(i: RiskInput): Finding {
  const H = T.largestHolderPct;
  const b: Base = { id: "largest_holder", category: "Holders", title: "Largest non-labelled holder", source: "top holders: percentage, label", threshold: `> ${pct(H.HIGH)} HIGH · > ${pct(H.MODERATE)} MODERATE` };
  const { rows, largestUnlabelled } = topHolderStats(i);
  if (rows.length === 0) return nodata(b, "The top holders list was not available.");
  if (largestUnlabelled === null) return nodata(b, "Every top holder carries a label, so no unlabelled holder could be assessed.");
  const s = above(largestUnlabelled, [["HIGH", H.HIGH], ["MODERATE", H.MODERATE]]);
  return s ? flag(b, s, pct(largestUnlabelled), "A single unidentified wallet holds a large share and could move the price by selling.")
    : pass(b, pct(largestUnlabelled), "No single unlabelled holder is above the thresholds.");
}

function checkDeveloper(i: RiskInput): Finding {
  const D = T.developerHoldingPct;
  const b: Base = { id: "developer_holding", category: "Holders", title: "Developer holding", source: "token info: developer_holding_percentage", threshold: `> ${pct(D.HIGH)} HIGH · > ${pct(D.MODERATE)} MODERATE` };
  const v = num(i.info?.developerHoldingPct ?? null);
  if (v === null) return nodata(b, "Developer holding was not reported.");
  const s = above(v, [["HIGH", D.HIGH], ["MODERATE", D.MODERATE]]);
  return s ? flag(b, s, pct(v), "The developer wallet holds a notable share of supply.") : pass(b, pct(v), "Developer holding is below the thresholds.");
}

function checkPoolAge(i: RiskInput): Finding {
  const A = T.poolAgeHours;
  const b: Base = { id: "pool_age", category: "Market", title: "Main pool age", source: "main pool: pool_created_at", threshold: `< ${A.HIGH}h HIGH · < ${A.MODERATE}h MODERATE` };
  const v = num(i.mainPool?.ageHours ?? null);
  if (v === null) return nodata(b, i.mainPool ? "The main pool creation time was not reported." : "No main pool where this token is the base asset was found.");
  const s = below(v, [["HIGH", A.HIGH], ["MODERATE", A.MODERATE]]);
  const value = v < 48 ? `${plain(v)}h` : `${plain(v / 24)}d`;
  return s ? flag(b, s, value, "Very new pools have little trading history.") : pass(b, value, "The main pool is older than the thresholds.");
}

function checkPriceMove(i: RiskInput): Finding {
  const P = T.priceMove24hPct;
  const b: Base = {
    id: "price_move", category: "Market", title: "Extreme 24h price move", source: "main pool: price_change_percentage.h24 (with token total_reserve_in_usd)",
    threshold: `|move| > ${pct(P.extreme)} CRITICAL if liquidity < ${usd(P.thinLiquidityUsd)}, else HIGH · > ${pct(P.MODERATE)} MODERATE`,
  };
  const v = num(i.mainPool?.change24hPct ?? null);
  if (v === null) return nodata(b, i.mainPool ? "The main pool 24h price change was not reported." : "No main pool where this token is the base asset was found.");
  const abs = Math.abs(v);
  const value = `${v > 0 ? "+" : ""}${pct(v)}`;
  if (abs > P.extreme) {
    const liq = num(i.liquidityUsd);
    if (liq !== null && liq < P.thinLiquidityUsd) return flag(b, "CRITICAL", value, "An extreme move on thin liquidity is typical of pump-and-dump activity.");
    return flag(b, "HIGH", value, liq === null
      ? "An extreme price move. Liquidity was not reported, so the thin-liquidity escalation could not be assessed."
      : "An extreme price move, on liquidity above the thin-liquidity threshold.");
  }
  if (abs > P.MODERATE) return flag(b, "MODERATE", value, "A large 24h price move.");
  return pass(b, value, "The 24h price move is below the thresholds.");
}

function checkGtScore(i: RiskInput): Finding {
  const G = T.gtScore;
  const b: Base = { id: "gt_score", category: "Reputation", title: "GT score", source: "token info: gt_score", threshold: `< ${G.HIGH} HIGH · < ${G.MODERATE} MODERATE (0–100 as reported)` };
  const v = num(i.info?.gtScore ?? null);
  if (v === null) return nodata(b, "GT score was not reported.");
  const s = below(v, [["HIGH", G.HIGH], ["MODERATE", G.MODERATE]]);
  return s ? flag(b, s, plain(v), "CoinGecko's own token score is low.") : pass(b, plain(v), "GT score is above the thresholds.");
}

function checkHoldersCount(i: RiskInput): Finding {
  const H = T.holdersCount;
  const b: Base = { id: "holders_count", category: "Holders", title: "Holders count", source: "token info: holders.count", threshold: `< ${plain(H.HIGH)} HIGH · < ${plain(H.MODERATE)} MODERATE` };
  const v = num(i.info?.holdersCount ?? null);
  if (v === null) return nodata(b, "Holders count was not reported.");
  const s = below(v, [["HIGH", H.HIGH], ["MODERATE", H.MODERATE]]);
  return s ? flag(b, s, plain(v), "Few holders means a thin, easily moved market.") : pass(b, plain(v), "Holders count is above the thresholds.");
}

function checkHoldersTrend(i: RiskInput): Finding {
  const H = T.holdersTrendDropPct;
  const b: Base = { id: "holders_trend", category: "Holders", title: "Holder count trend (30 days)", source: "holders chart: token_holders_list (first vs last point)", threshold: `drop > ${pct(H.MODERATE)} MODERATE` };
  const v = num(i.holdersTrend30dPct);
  if (v === null) return nodata(b, "The holder count history could not be parsed at both ends.");
  const value = `${v > 0 ? "+" : ""}${pct(v)}`;
  const note = "CoinGecko's holders chart can change between requests; this is reported as received.";
  return v < -H.MODERATE ? flag(b, "MODERATE", value, `The number of holders fell sharply over the period. ${note}`) : pass(b, value, `Informational: no sharp drop in holders over the period. ${note}`);
}

const CHECKS: Array<(i: RiskInput) => Finding> = [
  checkHoneypot, checkLiquidity, checkVolumeToLiquidity,
  (i) => checkAuthority(i, "mint"), (i) => checkAuthority(i, "freeze"),
  checkConcentration, checkLargestHolder, checkDeveloper,
  checkPoolAge, checkPriceMove, checkGtScore, checkHoldersCount, checkHoldersTrend,
];
export const TOTAL_CHECKS = CHECKS.length;

/* ------------------------------------------------------------------ */
/* Aggregation                                                         */
/* ------------------------------------------------------------------ */

/**
 * Overall level = highest severity among flags; a level escalates one step (MODERATE→HIGH,
 * HIGH→CRITICAL) when it has escalationCount or more flags. No flags = LOW only with enough
 * coverage. Coverage below insufficientBelow = INSUFFICIENT_DATA regardless of flags.
 */
export function aggregate(findings: Finding[]): { level: RiskLevel; coverage: number; checksWithData: number } {
  const withData = findings.filter((f) => f.status !== "nodata").length;
  const coverage = findings.length ? withData / findings.length : 0;
  if (coverage < T.coverage.insufficientBelow) return { level: "INSUFFICIENT_DATA", coverage, checksWithData: withData };
  const flags = findings.filter((f) => f.status === "flag" && f.severity) as Array<Finding & { severity: Severity }>;
  if (flags.length === 0) {
    return { level: coverage >= T.coverage.lowRequiresAtLeast ? "LOW" : "INSUFFICIENT_DATA", coverage, checksWithData: withData };
  }
  let best = 0;
  for (const s of SEVERITY_ORDER) {
    const n = flags.filter((f) => f.severity === s).length;
    if (n === 0) continue;
    const eff = n >= T.escalationCount ? Math.min(rank(s) + 1, rank("CRITICAL")) : rank(s);
    best = Math.max(best, eff);
  }
  return { level: SEVERITY_ORDER[best]!, coverage, checksWithData: withData };
}

export function evaluateRisk(input: RiskInput): RiskAssessment {
  const findings = CHECKS.map((c) => c(input));
  const { level, coverage, checksWithData } = aggregate(findings);
  const gtVerified = input.info?.gtVerified;
  return {
    level,
    coverage,
    checksWithData,
    totalChecks: findings.length,
    findings,
    notEvaluated: findings.filter((f) => f.status === "nodata").map((f) => ({ id: f.id, title: f.title, reason: f.explanation })),
    info: [{
      label: "GT verified (informational, not scored)",
      value: gtVerified === true ? "Yes" : gtVerified === false ? "No" : NO_DATA,
      source: "token info: gt_verified",
    }],
    modelVersion: RISK_MODEL_VERSION,
  };
}

/** Sort flagged findings: most severe first, stable otherwise. */
export function sortBySeverity(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => (b.severity ? rank(b.severity) : -1) - (a.severity ? rank(a.severity) : -1));
}

/* ------------------------------------------------------------------ */
/* Thresholds table (rendered by the UI from the same constants)       */
/* ------------------------------------------------------------------ */

export function thresholdRows(): Array<{ check: string; rule: string; source: string }> {
  const C = T.coverage;
  return [
    { check: "Honeypot reported", rule: 'reported "yes" or "true" → CRITICAL', source: "is_honeypot" },
    { check: "Total liquidity", rule: `< ${usd(T.liquidityUsd.CRITICAL)} CRITICAL · < ${usd(T.liquidityUsd.HIGH)} HIGH · < ${usd(T.liquidityUsd.MODERATE)} MODERATE`, source: "total_reserve_in_usd" },
    { check: "24h volume to liquidity", rule: `> ${T.volumeToLiquidity.HIGH}× HIGH · > ${T.volumeToLiquidity.MODERATE}× MODERATE`, source: "volume_usd.h24 ÷ total_reserve_in_usd" },
    { check: "Mint authority", rule: "authority present → HIGH", source: "mint_authority" },
    { check: "Freeze authority", rule: "authority present → HIGH", source: "freeze_authority" },
    { check: "Top 10 holder concentration", rule: `> ${pct(T.top10Pct.HIGH)} HIGH · > ${pct(T.top10Pct.MODERATE)} MODERATE, using the lower of the reported share and the share excluding holders labelled ${T.poolLabelKeywords.map((k) => `"${k}"`).join(", ")}`, source: "holders.distribution_percentage.top_10, top holders" },
    { check: "Largest non-labelled holder", rule: `> ${pct(T.largestHolderPct.HIGH)} HIGH · > ${pct(T.largestHolderPct.MODERATE)} MODERATE`, source: "top holders: percentage, label" },
    { check: "Developer holding", rule: `> ${pct(T.developerHoldingPct.HIGH)} HIGH · > ${pct(T.developerHoldingPct.MODERATE)} MODERATE`, source: "developer_holding_percentage" },
    { check: "Main pool age", rule: `< ${T.poolAgeHours.HIGH}h HIGH · < ${T.poolAgeHours.MODERATE}h MODERATE`, source: "main pool: pool_created_at" },
    { check: "Extreme 24h price move", rule: `|move| > ${pct(T.priceMove24hPct.extreme)} CRITICAL if liquidity < ${usd(T.priceMove24hPct.thinLiquidityUsd)}, otherwise HIGH · > ${pct(T.priceMove24hPct.MODERATE)} MODERATE`, source: "main pool: price_change_percentage.h24" },
    { check: "GT score", rule: `< ${T.gtScore.HIGH} HIGH · < ${T.gtScore.MODERATE} MODERATE`, source: "gt_score" },
    { check: "Holders count", rule: `< ${plain(T.holdersCount.HIGH)} HIGH · < ${plain(T.holdersCount.MODERATE)} MODERATE`, source: "holders.count" },
    { check: "Holder count trend (30 days)", rule: `drop > ${pct(T.holdersTrendDropPct.MODERATE)} MODERATE`, source: "holders chart" },
    { check: "Overall level", rule: `highest flagged severity; ${T.escalationCount}+ flags at one level escalate it one step (MODERATE→HIGH, HIGH→CRITICAL)`, source: "—" },
    { check: "Coverage", rule: `< ${C.insufficientBelow * 100}% of checks with data → INSUFFICIENT DATA; no flags → LOW only with ≥ ${C.lowRequiresAtLeast * 100}% coverage`, source: "—" },
  ];
}
