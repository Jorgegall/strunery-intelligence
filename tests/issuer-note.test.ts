// Tests for the issuer-controls and dollar-peg explanatory notes.
// All inputs below are SYNTHETIC test data, NOT market data.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DOLLAR_PEG_SIGNAL_NOTE, ISSUER_CONTROL_NOTE, PEG_PRICE_MAX_USD, PEG_PRICE_MIN_USD,
  dollarPegSignalNote, isDollarPegged, issuerControlNote,
} from "../src/lib/issuerNote";
import { SIGNAL_THRESHOLDS, evaluateSignal, type SignalInput } from "../src/lib/decide";
import { evaluateRisk, type RiskInput } from "../src/lib/risk";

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
    ],
    holdersTrend30dPct: 10,
  };
}
const withInfo = (over: Partial<NonNullable<RiskInput["info"]>>): RiskInput => {
  const i = healthy();
  return { ...i, info: { ...i.info!, ...over } };
};
const MINT = "SyntheticMintAuthority1111111111111111111111";
const FREEZE = "SyntheticFreezeAuthority111111111111111111111";

test("thresholds are exported as named constants", () => {
  assert.equal(PEG_PRICE_MIN_USD, 0.95);
  assert.equal(PEG_PRICE_MAX_USD, 1.05);
});

test("synthetic inputs flag the expected authorities", () => {
  const ids = (i: RiskInput) => evaluateRisk(i).findings.filter((f) => f.status === "flag").map((f) => f.id);
  assert.deepEqual(ids(withInfo({ mintAuthority: MINT })), ["mint_authority"]);
  assert.deepEqual(ids(withInfo({ freezeAuthority: FREEZE })), ["freeze_authority"]);
  assert.deepEqual(ids(healthy()), []);
});

test("note shown for price 1.00 with mint flag", () => {
  const r = evaluateRisk(withInfo({ mintAuthority: MINT }));
  assert.equal(issuerControlNote(r.findings, 1.0), ISSUER_CONTROL_NOTE);
});

test("note shown with freeze flag only", () => {
  const r = evaluateRisk(withInfo({ freezeAuthority: FREEZE }));
  assert.equal(issuerControlNote(r.findings, 1.0), ISSUER_CONTROL_NOTE);
});

test("note shown with both flags", () => {
  const r = evaluateRisk(withInfo({ mintAuthority: MINT, freezeAuthority: FREEZE }));
  assert.equal(issuerControlNote(r.findings, 0.999), ISSUER_CONTROL_NOTE);
});

test("note not shown when price is 0.40", () => {
  const r = evaluateRisk(withInfo({ mintAuthority: MINT, freezeAuthority: FREEZE }));
  assert.equal(issuerControlNote(r.findings, 0.4), null);
});

test("note not shown when price is missing", () => {
  const r = evaluateRisk(withInfo({ mintAuthority: MINT, freezeAuthority: FREEZE }));
  assert.equal(issuerControlNote(r.findings, null), null);
  assert.equal(issuerControlNote(r.findings, undefined), null);
  assert.equal(issuerControlNote(r.findings, Number.NaN), null);
});

test("note not shown when neither flag exists", () => {
  assert.equal(issuerControlNote(evaluateRisk(healthy()).findings, 1.0), null);
  // Authority unknown (no data) is not a flag either.
  const noData = evaluateRisk({ ...healthy(), info: null });
  assert.equal(issuerControlNote(noData.findings, 1.0), null);
});

test("boundaries: 0.95 and 1.05 included, 0.949 and 1.051 excluded", () => {
  const r = evaluateRisk(withInfo({ mintAuthority: MINT }));
  assert.equal(issuerControlNote(r.findings, 0.95), ISSUER_CONTROL_NOTE);
  assert.equal(issuerControlNote(r.findings, 1.05), ISSUER_CONTROL_NOTE);
  assert.equal(issuerControlNote(r.findings, 0.949), null);
  assert.equal(issuerControlNote(r.findings, 1.051), null);
  assert.equal(isDollarPegged(0.95), true);
  assert.equal(isDollarPegged(1.05), true);
  assert.equal(isDollarPegged(0.949), false);
  assert.equal(isDollarPegged(1.051), false);
});

test("overall level, flags and coverage are unchanged by the note logic", () => {
  const input = withInfo({ mintAuthority: MINT, freezeAuthority: FREEZE });
  const before = evaluateRisk(input);
  const snapshot = structuredClone(before);
  assert.equal(before.level, "HIGH");
  assert.equal(issuerControlNote(before.findings, 1.0), ISSUER_CONTROL_NOTE);
  assert.deepEqual(before, snapshot, "note logic must not mutate the assessment");
  assert.deepEqual(evaluateRisk(input), snapshot);
  assert.equal(evaluateRisk(input).level, "HIGH");
});

test("Signal note: shown only for a dollar-pegged price, using the same constants", () => {
  assert.equal(dollarPegSignalNote(1.0), DOLLAR_PEG_SIGNAL_NOTE);
  assert.equal(dollarPegSignalNote(PEG_PRICE_MIN_USD), DOLLAR_PEG_SIGNAL_NOTE);
  assert.equal(dollarPegSignalNote(PEG_PRICE_MAX_USD), DOLLAR_PEG_SIGNAL_NOTE);
  assert.equal(dollarPegSignalNote(0.949), null);
  assert.equal(dollarPegSignalNote(1.051), null);
  assert.equal(dollarPegSignalNote(0.4), null);
  assert.equal(dollarPegSignalNote(null), null);
  const { min, max } = SIGNAL_THRESHOLDS.change24hPct;
  assert.ok(DOLLAR_PEG_SIGNAL_NOTE.includes(`+${min}% to +${max}%`));
});

test("Signal result is identical with and without the Signal note logic", () => {
  const input: SignalInput = {
    risk: evaluateRisk(withInfo({ mintAuthority: MINT, freezeAuthority: FREEZE })),
    market: {
      liquidityUsd: 1_000_000, volume24hUsd: 400_000,
      change1hPct: 0, change6hPct: 0, change24hPct: 0.01,
      buys24h: 500, sells24h: 400, poolAgeHours: 2000,
    },
  };
  const without = evaluateSignal(input);
  const note = dollarPegSignalNote(1.0);
  const withNote = evaluateSignal(input);
  assert.equal(note, DOLLAR_PEG_SIGNAL_NOTE);
  assert.deepEqual(withNote, without);
  assert.equal(withNote.signal, "AVOID");
});
