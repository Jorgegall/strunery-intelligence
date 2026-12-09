// Tests for the Decide signal engine.
// All inputs below are SYNTHETIC test data, NOT market data.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SIGNAL_MODEL_VERSION, SIGNAL_THRESHOLDS as T, evaluateSignal, signalThresholdRows, summarizeSignal, type SignalInput,
} from "../src/lib/decide";
import { evaluateRisk, type RiskLevel, type RiskInput } from "../src/lib/risk";

const risk = (level: RiskLevel) => ({ level, modelVersion: "1" });

/** SYNTHETIC input that meets every BUY WATCHLIST condition. */
function strong(level: RiskLevel = "LOW"): SignalInput {
  return {
    risk: risk(level),
    market: {
      liquidityUsd: 1_000_000, volume24hUsd: 400_000,
      change1hPct: 1, change6hPct: 4, change24hPct: 12,
      buys24h: 500, sells24h: 400, poolAgeHours: 2000,
    },
  };
}
const withMarket = (over: Partial<SignalInput["market"]>, level: RiskLevel = "LOW"): SignalInput => {
  const s = strong(level);
  return { ...s, market: { ...s.market, ...over } };
};
const reason = (i: SignalInput, id: string) => evaluateSignal(i).reasons.find((r) => r.id === id)!;

test("strong synthetic input with LOW risk => BUY_WATCHLIST by rule 3", () => {
  const a = evaluateSignal(strong());
  assert.equal(a.signal, "BUY_WATCHLIST");
  assert.equal(a.rule.id, "buy_watchlist_all_met");
  assert.equal(a.modelVersion, SIGNAL_MODEL_VERSION);
  assert.equal(a.riskModelVersion, "1");
  assert.deepEqual(a.missing, []);
  assert.ok(a.rule.explanation.includes("not an instruction to buy"));
  for (const id of ["risk_level", "liquidity", "volume_24h", "change_24h", "buys_vs_sells"]) {
    const r = a.reasons.find((x) => x.id === id)!;
    assert.equal(r.effect, "supports", id);
    assert.equal(r.decisive, true, id);
    assert.ok(r.source && r.threshold && r.observed, id);
  }
});

test("risk HIGH or CRITICAL => AVOID even with strong momentum", () => {
  for (const level of ["HIGH", "CRITICAL"] as const) {
    const a = evaluateSignal(strong(level));
    assert.equal(a.signal, "AVOID");
    assert.equal(a.rule.id, "avoid_high_risk");
    const decisive = a.reasons.filter((r) => r.decisive).map((r) => r.id);
    assert.deepEqual(decisive, ["risk_level"]);
  }
});

test("risk HIGH forces AVOID even when market data is missing", () => {
  const a = evaluateSignal(withMarket({ liquidityUsd: null, change24hPct: null }, "HIGH"));
  assert.equal(a.signal, "AVOID");
});

test("risk MODERATE => WATCH by rule 4, risk is the blocking reason", () => {
  const a = evaluateSignal(strong("MODERATE"));
  assert.equal(a.signal, "WATCH");
  assert.equal(a.rule.id, "watch_conditions_not_met");
  assert.deepEqual(a.reasons.filter((r) => r.decisive).map((r) => r.id), ["risk_level"]);
});

test("risk INSUFFICIENT_DATA => WATCH (insufficient data), never BUY_WATCHLIST", () => {
  const a = evaluateSignal(strong("INSUFFICIENT_DATA"));
  assert.equal(a.signal, "WATCH");
  assert.equal(a.rule.id, "watch_insufficient_data");
  assert.ok(a.missing.some((m) => m.id === "risk_level"));
});

test("missing liquidity or 24h change => WATCH (insufficient data)", () => {
  for (const over of [{ liquidityUsd: null }, { change24hPct: null }, { liquidityUsd: "" }, { change24hPct: "n/a" }, { liquidityUsd: undefined }]) {
    const a = evaluateSignal(withMarket(over));
    assert.equal(a.signal, "WATCH", JSON.stringify(over));
    assert.equal(a.rule.id, "watch_insufficient_data", JSON.stringify(over));
    assert.ok(a.missing.length >= 1);
  }
});

test("missing data never gives BUY_WATCHLIST (each field, and everything missing)", () => {
  const fields = ["liquidityUsd", "volume24hUsd", "change24hPct"] as const;
  for (const f of fields) assert.notEqual(evaluateSignal(withMarket({ [f]: null })).signal, "BUY_WATCHLIST", f);
  const allMissing: SignalInput = {
    risk: risk("LOW"),
    market: { liquidityUsd: null, volume24hUsd: null, change1hPct: null, change6hPct: null, change24hPct: null, buys24h: null, sells24h: null, poolAgeHours: null },
  };
  assert.notEqual(evaluateSignal(allMissing).signal, "BUY_WATCHLIST");
  assert.equal(evaluateSignal(allMissing).missing.length, 4);
});

test("missing volume blocks BUY_WATCHLIST via rule 4 (not counted as met)", () => {
  const a = evaluateSignal(withMarket({ volume24hUsd: null }));
  assert.equal(a.signal, "WATCH");
  assert.equal(a.rule.id, "watch_conditions_not_met");
  assert.equal(reason(withMarket({ volume24hUsd: null }), "volume_24h").effect, "nodata");
  assert.equal(reason(withMarket({ volume24hUsd: null }), "volume_24h").decisive, true);
});

test("each blocking rule on its own => WATCH with that reason decisive", () => {
  const cases: Array<[Partial<SignalInput["market"]>, string]> = [
    [{ liquidityUsd: 100_000 }, "liquidity"],
    [{ volume24hUsd: 10_000 }, "volume_24h"],
    [{ change24hPct: 0 }, "change_24h"],
    [{ change24hPct: -15 }, "change_24h"],
    [{ change24hPct: 250 }, "change_24h"],
    [{ buys24h: 100, sells24h: 300 }, "buys_vs_sells"],
  ];
  for (const [over, id] of cases) {
    const a = evaluateSignal(withMarket(over));
    assert.equal(a.signal, "WATCH", id);
    assert.equal(a.rule.id, "watch_conditions_not_met", id);
    assert.deepEqual(a.reasons.filter((r) => r.decisive).map((r) => r.id), [id], id);
    assert.ok(a.rule.explanation.toLowerCase().includes(a.reasons.find((r) => r.id === id)!.label.toLowerCase()));
  }
});

test("boundary values are inclusive", () => {
  const at = withMarket({ liquidityUsd: T.minLiquidityUsd, volume24hUsd: T.minVolume24hUsd, change24hPct: T.change24hPct.min, buys24h: 10, sells24h: 10 });
  assert.equal(evaluateSignal(at).signal, "BUY_WATCHLIST");
  assert.equal(evaluateSignal(withMarket({ change24hPct: T.change24hPct.max })).signal, "BUY_WATCHLIST");

  assert.equal(evaluateSignal(withMarket({ liquidityUsd: T.minLiquidityUsd - 0.01 })).signal, "WATCH");
  assert.equal(evaluateSignal(withMarket({ volume24hUsd: T.minVolume24hUsd - 0.01 })).signal, "WATCH");
  assert.equal(evaluateSignal(withMarket({ change24hPct: T.change24hPct.min - 0.01 })).signal, "WATCH");
  assert.equal(evaluateSignal(withMarket({ change24hPct: T.change24hPct.max + 0.01 })).signal, "WATCH");
  assert.equal(evaluateSignal(withMarket({ buys24h: 9, sells24h: 10 })).signal, "WATCH");
});

test("string numbers as reported by CoinGecko are parsed", () => {
  assert.equal(evaluateSignal(withMarket({ liquidityUsd: "300000.5", volume24hUsd: "60000", change24hPct: "5.5" })).signal, "BUY_WATCHLIST");
});

test("unknown buys/sells: condition skipped, listed as missing, still BUY_WATCHLIST if everything else is met", () => {
  for (const over of [{ buys24h: null }, { sells24h: null }, { buys24h: null, sells24h: null }]) {
    const a = evaluateSignal(withMarket(over));
    assert.equal(a.signal, "BUY_WATCHLIST");
    assert.ok(a.missing.some((m) => m.id === "buys_vs_sells"));
    assert.equal(a.reasons.find((r) => r.id === "buys_vs_sells")!.effect, "nodata");
    assert.equal(a.reasons.find((r) => r.id === "buys_vs_sells")!.decisive, false);
    assert.ok(a.rule.explanation.includes("skipped"));
  }
});

test("context fields (1h, 6h, pool age) never change the signal", () => {
  const base = evaluateSignal(strong()).signal;
  assert.equal(evaluateSignal(withMarket({ change1hPct: -90, change6hPct: -90, poolAgeHours: 0.1 })).signal, base);
  assert.equal(evaluateSignal(withMarket({ change1hPct: null, change6hPct: null, poolAgeHours: null })).signal, base);
  for (const id of ["change_1h", "change_6h", "pool_age"]) assert.equal(reason(strong(), id).effect, "info");
});

test("every result names the rule that decided it", () => {
  const inputs = [strong(), strong("HIGH"), strong("MODERATE"), strong("INSUFFICIENT_DATA"), withMarket({ volume24hUsd: 1 })];
  for (const i of inputs) {
    const a = evaluateSignal(i);
    assert.match(a.rule.label, /^Rule [1-4]:/);
    assert.ok(a.rule.explanation.length > 10);
    assert.ok(a.reasons.some((r) => r.decisive));
  }
});

test("works end-to-end with the real risk engine output", () => {
  const ri: RiskInput = {
    liquidityUsd: null, volume24hUsd: null, fdvUsd: null, mainPool: null, info: null, topHolders: null, holdersTrend30dPct: null,
  };
  const a = evaluateSignal({ risk: evaluateRisk(ri), market: strong().market });
  assert.equal(a.riskLevel, "INSUFFICIENT_DATA");
  assert.equal(a.signal, "WATCH");
});

test("thresholds table and summary are generated from the constants", () => {
  const rows = signalThresholdRows();
  assert.equal(rows.length, 4);
  assert.ok(rows[2]!.condition.includes("$250K"));
  assert.ok(rows[2]!.condition.includes("$50K"));
  assert.ok(rows[0]!.condition.includes("CRITICAL"));
  const s = summarizeSignal(evaluateSignal(strong("HIGH")));
  assert.ok(s.startsWith("AVOID by rule 1."));
  assert.ok(s.length <= 280);
});
