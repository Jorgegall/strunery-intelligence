// Tests for the explainable risk engine.
// All inputs below are SYNTHETIC test data, NOT market data.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  RISK_MODEL_VERSION, RISK_THRESHOLDS, TOTAL_CHECKS, evaluateRisk, holdersTrendPct, normalizeAuthority, normalizeHoneypot,
  sortBySeverity, thresholdRows, type RiskInput,
} from "../src/lib/risk";

/** SYNTHETIC input where every check has data and passes. */
function healthy(): RiskInput {
  return {
    liquidityUsd: 1_000_000,
    volume24hUsd: 500_000,
    fdvUsd: 10_000_000,
    mainPool: { liquidityUsd: 800_000, volume24hUsd: 400_000, ageHours: 1000, change24hPct: 5, buys24h: 100, sells24h: 90 },
    info: {
      gtScore: 80, gtVerified: true, isHoneypot: "no", mintAuthority: null, freezeAuthority: "no",
      developerHoldingPct: 1, holdersCount: 5000, top10Pct: 30,
    },
    topHolders: [
      { rank: 1, label: null, percentage: 5 },
      { rank: 2, label: "Some Wallet", percentage: 4 },
      { rank: 3, label: null, percentage: "3.5" },
    ],
    holdersTrend30dPct: 10,
  };
}
const withInfo = (over: Partial<NonNullable<RiskInput["info"]>>): RiskInput => {
  const i = healthy();
  return { ...i, info: { ...i.info!, ...over } };
};
const find = (i: RiskInput, id: string) => evaluateRisk(i).findings.find((f) => f.id === id)!;

test("healthy synthetic input: all checks pass, full coverage, LOW", () => {
  const r = evaluateRisk(healthy());
  assert.equal(r.totalChecks, TOTAL_CHECKS);
  assert.equal(r.checksWithData, TOTAL_CHECKS);
  assert.equal(r.coverage, 1);
  assert.equal(r.findings.filter((f) => f.status === "flag").length, 0);
  assert.equal(r.level, "LOW");
  assert.equal(r.modelVersion, RISK_MODEL_VERSION);
  assert.deepEqual(r.notEvaluated, []);
});

test("honeypot reported yes => CRITICAL", () => {
  for (const v of ["yes", "YES", "true", true] as const) {
    const r = evaluateRisk(withInfo({ isHoneypot: v }));
    const f = r.findings.find((x) => x.id === "honeypot")!;
    assert.equal(f.status, "flag");
    assert.equal(f.severity, "CRITICAL");
    assert.equal(r.level, "CRITICAL");
  }
});

test("unknown honeypot => nodata, listed as not evaluated, never a pass", () => {
  for (const v of ["unknown", null, "", "maybe"] as const) {
    const r = evaluateRisk(withInfo({ isHoneypot: v }));
    const f = r.findings.find((x) => x.id === "honeypot")!;
    assert.equal(f.status, "nodata");
    assert.equal(f.severity, null);
    assert.ok(r.notEvaluated.some((n) => n.id === "honeypot"));
    assert.equal(r.checksWithData, TOTAL_CHECKS - 1);
  }
});

test("liquidity tiers", () => {
  const sev = (liq: number | null) => {
    const f = find({ ...healthy(), liquidityUsd: liq }, "liquidity");
    return f.status === "flag" ? f.severity : f.status;
  };
  assert.equal(sev(5_000), "CRITICAL");
  assert.equal(sev(9_999.99), "CRITICAL");
  assert.equal(sev(10_000), "HIGH");
  assert.equal(sev(49_000), "HIGH");
  assert.equal(sev(100_000), "MODERATE");
  assert.equal(sev(250_000), "pass");
  assert.equal(sev(null), "nodata");
});

test("volume to liquidity ratio tiers and zero liquidity", () => {
  const sev = (vol: number, liq: number) => {
    const f = find({ ...healthy(), volume24hUsd: vol, liquidityUsd: liq }, "volume_liquidity");
    return f.status === "flag" ? f.severity : f.status;
  };
  assert.equal(sev(51_000_000, 1_000_000), "MODERATE");
  assert.equal(sev(201_000_000, 1_000_000), "HIGH");
  assert.equal(sev(50_000_000, 1_000_000), "pass");
  assert.equal(sev(10, 0), "nodata");
});

test("mint and freeze authority: present => HIGH, none reported => pass, missing => nodata", () => {
  const mint = find(withInfo({ mintAuthority: "Mint111111111111111111111111111111111111" }), "mint_authority");
  assert.equal(mint.status, "flag"); assert.equal(mint.severity, "HIGH");
  const freeze = find(withInfo({ freezeAuthority: "Frz1111111111111111111111111111111111111" }), "freeze_authority");
  assert.equal(freeze.status, "flag"); assert.equal(freeze.severity, "HIGH");
  assert.equal(find(withInfo({ mintAuthority: "none" }), "mint_authority").status, "pass");
  assert.equal(find(withInfo({ mintAuthority: null }), "mint_authority").status, "pass");
  assert.equal(find(withInfo({ freezeAuthority: undefined }), "freeze_authority").status, "nodata");
  assert.equal(find({ ...healthy(), info: null }, "mint_authority").status, "nodata");
});

test("as-reported string conventions are normalized in one place", () => {
  assert.equal(normalizeHoneypot("No"), "no");
  assert.equal(normalizeHoneypot("false"), "no");
  assert.equal(normalizeHoneypot("unknown"), "unknown");
  assert.equal(normalizeHoneypot(1), "unknown");
  assert.equal(normalizeAuthority("NULL"), "none");
  assert.equal(normalizeAuthority(" no "), "none");
  assert.equal(normalizeAuthority("SomeAddress111"), "present");
  assert.equal(normalizeAuthority(undefined), "unknown");
  assert.equal(normalizeAuthority(5), "unknown");
});

test("concentration without labels uses the reported share", () => {
  const i = withInfo({ top10Pct: 85 });
  i.topHolders = [{ rank: 1, label: null, percentage: 10 }];
  const f = find(i, "top10_concentration");
  assert.equal(f.status, "flag"); assert.equal(f.severity, "HIGH");
  assert.equal(f.value, "85%");
  assert.match(f.explanation, /can include liquidity pools, exchanges and program wallets/);
});

test("concentration with LP/exchange-labelled holders shows both numbers and uses the lower", () => {
  const i = withInfo({ top10Pct: 85 });
  i.topHolders = [
    { rank: 1, label: "Raydium Pool", percentage: 40 },
    { rank: 2, label: "Big EXCHANGE Hot Wallet", percentage: 20 },
    { rank: 3, label: null, percentage: 15 },
    { rank: 4, label: "Burn address", percentage: 3 },
    { rank: 5, label: "Team", percentage: 7 },
  ];
  const f = find(i, "top10_concentration");
  assert.match(f.value, /85% reported · 22% excluding/);
  assert.equal(f.status, "pass"); // lower figure 22% is below 60%

  i.topHolders[2]!.percentage = 60; // excluded share now 67%
  const g = find(i, "top10_concentration");
  assert.equal(g.status, "flag"); assert.equal(g.severity, "MODERATE");
});

test("largest non-labelled holder tiers; all labelled => nodata", () => {
  const mk = (pct: number) => { const i = healthy(); i.topHolders = [{ rank: 1, label: "Pool", percentage: 50 }, { rank: 2, label: null, percentage: pct }]; return find(i, "largest_holder"); };
  assert.equal(mk(31).severity, "HIGH");
  assert.equal(mk(16).severity, "MODERATE");
  assert.equal(mk(10).status, "pass");
  const all = healthy(); all.topHolders = [{ rank: 1, label: "Pool", percentage: 50 }];
  assert.equal(find(all, "largest_holder").status, "nodata");
});

test("escalation: 3 MODERATE flags => HIGH; 2 stay MODERATE", () => {
  const three = withInfo({ developerHoldingPct: 10, gtScore: 50 });
  three.liquidityUsd = 100_000; // MODERATE; ratio 5x stays fine
  const r3 = evaluateRisk(three);
  assert.equal(r3.findings.filter((f) => f.severity === "MODERATE").length, 3);
  assert.equal(r3.level, "HIGH");

  const two = withInfo({ developerHoldingPct: 10, gtScore: 50 });
  assert.equal(evaluateRisk(two).level, "MODERATE");
});

test("escalation: 3 HIGH flags => CRITICAL", () => {
  const i = withInfo({ mintAuthority: "Mint111111111111111111111111111111111111", freezeAuthority: "Frz1111111111111111111111111111111111111", gtScore: 10 });
  assert.equal(evaluateRisk(i).level, "CRITICAL");
});

test("coverage < 40% => INSUFFICIENT_DATA even with flags, findings still listed", () => {
  const i: RiskInput = { ...healthy(), info: null, topHolders: null, mainPool: null, holdersTrend30dPct: null, liquidityUsd: 5_000 };
  const r = evaluateRisk(i);
  assert.ok(r.coverage < 0.4, `coverage ${r.coverage}`);
  assert.equal(r.level, "INSUFFICIENT_DATA");
  assert.equal(r.findings.find((f) => f.id === "liquidity")!.severity, "CRITICAL");
});

test("no flags: LOW needs >= 60% coverage, otherwise INSUFFICIENT_DATA", () => {
  const i: RiskInput = { ...withInfo({ gtScore: null, holdersCount: null, developerHoldingPct: null }), mainPool: null, topHolders: null, holdersTrend30dPct: null };
  const r = evaluateRisk(i);
  assert.ok(r.coverage >= 0.4 && r.coverage < 0.6, `coverage ${r.coverage}`);
  assert.equal(r.findings.filter((f) => f.status === "flag").length, 0);
  assert.equal(r.level, "INSUFFICIENT_DATA");
});

test("extreme price move with and without thin liquidity", () => {
  const mv = (change: number, liq: number | null) => {
    const i = healthy();
    i.mainPool = { ...i.mainPool!, change24hPct: change };
    i.liquidityUsd = liq;
    return find(i, "price_move");
  };
  assert.equal(mv(1500, 100_000).severity, "CRITICAL");
  assert.equal(mv(-1500, 100_000).severity, "CRITICAL");
  assert.equal(mv(1500, 1_000_000).severity, "HIGH");
  assert.equal(mv(1500, null).severity, "HIGH");
  assert.equal(mv(150, 100_000).severity, "MODERATE");
  assert.equal(mv(50, 100_000).status, "pass");
  assert.equal(find({ ...healthy(), mainPool: null }, "price_move").status, "nodata");
});

test("pool age, developer holding, GT score, holders count and trend tiers", () => {
  const age = (h: number) => { const i = healthy(); i.mainPool = { ...i.mainPool!, ageHours: h }; return find(i, "pool_age"); };
  assert.equal(age(0.5).severity, "HIGH");
  assert.equal(age(12).severity, "MODERATE");
  assert.equal(age(48).status, "pass");
  assert.equal(find(withInfo({ developerHoldingPct: 25 }), "developer_holding").severity, "HIGH");
  assert.equal(find(withInfo({ gtScore: 20 }), "gt_score").severity, "HIGH");
  assert.equal(find(withInfo({ holdersCount: 50 }), "holders_count").severity, "HIGH");
  assert.equal(find(withInfo({ holdersCount: "500" }), "holders_count").severity, "MODERATE");
  assert.equal(find({ ...healthy(), holdersTrend30dPct: -35 }, "holders_trend").severity, "MODERATE");
  assert.equal(find({ ...healthy(), holdersTrend30dPct: -10 }, "holders_trend").status, "pass");
});

test("all-null input => INSUFFICIENT_DATA, no crash, every check not evaluated", () => {
  const r = evaluateRisk({
    liquidityUsd: null, volume24hUsd: null, fdvUsd: null, mainPool: null, info: null, topHolders: null, holdersTrend30dPct: null,
  });
  assert.equal(r.level, "INSUFFICIENT_DATA");
  assert.equal(r.coverage, 0);
  assert.equal(r.notEvaluated.length, TOTAL_CHECKS);
  assert.ok(r.findings.every((f) => f.status === "nodata" && f.value === "no data"));
  assert.equal(r.info[0]!.value, "no data");
});

test("garbage values are no data, never a pass", () => {
  const r = evaluateRisk({
    liquidityUsd: "abc", volume24hUsd: true, fdvUsd: "", mainPool: null,
    info: { gtScore: "NaN", gtVerified: "yes", isHoneypot: 0, mintAuthority: 7, freezeAuthority: undefined, developerHoldingPct: "x", holdersCount: false, top10Pct: "" },
    topHolders: [{ rank: "a", label: 5, percentage: "n/a" }],
    holdersTrend30dPct: "Infinity",
  });
  assert.equal(r.findings.filter((f) => f.status === "pass").length, 0);
  assert.equal(r.level, "INSUFFICIENT_DATA");
});

test("helpers: holders trend, severity sort, thresholds table built from constants", () => {
  assert.equal(holdersTrendPct([{ t: 2, count: 80 }, { t: 1, count: 100 }]), -20);
  assert.equal(holdersTrendPct([{ t: 1, count: 0 }, { t: 2, count: 5 }]), null);
  assert.equal(holdersTrendPct([{ t: 1, count: 5 }]), null);
  const r = evaluateRisk(withInfo({ isHoneypot: "yes", developerHoldingPct: 10 }));
  const sorted = sortBySeverity(r.findings.filter((f) => f.status === "flag"));
  assert.deepEqual(sorted.map((f) => f.severity), ["CRITICAL", "MODERATE"]);
  const rows = thresholdRows();
  assert.ok(rows.find((x) => x.check === "Total liquidity")!.rule.includes("< $10K CRITICAL"));
  assert.ok(rows.find((x) => x.check === "GT score")!.rule.includes(String(RISK_THRESHOLDS.gtScore.HIGH)));
});

test("holder trend explanation states the chart is reported as received; thresholds unchanged", () => {
  const sentence = "CoinGecko's holders chart can change between requests; this is reported as received.";
  const flagged = find({ ...healthy(), holdersTrend30dPct: -35 }, "holders_trend");
  const passed = find({ ...healthy(), holdersTrend30dPct: -10 }, "holders_trend");
  assert.ok(flagged.explanation.includes(sentence));
  assert.ok(passed.explanation.includes(sentence));
  assert.equal(flagged.severity, "MODERATE");
  assert.equal(RISK_THRESHOLDS.holdersTrendDropPct.MODERATE, 30);
});
