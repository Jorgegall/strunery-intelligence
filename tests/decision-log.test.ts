// Tests for the Decision Log parser/serializer and the /api/prices request and response parsing.
// All entries and prices below are SYNTHETIC test data, NOT market data.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NOTE_MAX, changeSinceDecision, createDecisionEntry, parseDecisionLog, serializeDecisionLog, type NewDecision,
} from "../src/lib/decision-log";
import { MAX_PRICE_ADDRESSES, parsePriceQuery, parseTokenPrices } from "../src/lib/prices";

// Syntactically valid base58 strings (synthetic, not real tokens).
const A = "So11111111111111111111111111111111111111112";
const B = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";

const base: NewDecision = {
  tokenAddress: A, symbol: "SYN", name: "Synthetic", signal: "WATCH", riskLevel: "MODERATE",
  priceUsdAtDecision: 1.25, reasonsSummary: "WATCH by rule 4.", riskModelVersion: "1", signalModelVersion: "1",
};

test("create -> serialize -> parse round-trips, newest first", () => {
  const e1 = createDecisionEntry(base, new Date("2026-12-01T10:00:00Z"), "a");
  const e2 = createDecisionEntry({ ...base, tokenAddress: B, signal: "BUY_WATCHLIST", riskLevel: "LOW", note: "  watch the pool  " }, new Date("2026-12-02T10:00:00Z"), "b");
  const raw = serializeDecisionLog([e1, e2]);
  assert.deepEqual(JSON.parse(raw).version, 1);
  const r = parseDecisionLog(raw);
  assert.equal(r.ignored, 0);
  assert.deepEqual(r.entries.map((e) => e.id), ["b", "a"]);
  assert.equal(r.entries[0]!.note, "  watch the pool  ");
  assert.equal(r.entries[1]!.note, undefined);
});

test("empty or missing storage => empty log", () => {
  assert.deepEqual(parseDecisionLog(null), { entries: [], ignored: 0 });
  assert.deepEqual(parseDecisionLog(""), { entries: [], ignored: 0 });
});

test("corrupt JSON or wrong envelope is ignored, never thrown", () => {
  assert.deepEqual(parseDecisionLog("{not json"), { entries: [], ignored: 1 });
  assert.deepEqual(parseDecisionLog('{"version":1}'), { entries: [], ignored: 1 });
  assert.deepEqual(parseDecisionLog("42"), { entries: [], ignored: 1 });
});

test("corrupt entries are skipped, valid ones kept", () => {
  const good = createDecisionEntry(base, new Date("2026-12-01T10:00:00Z"), "good");
  const raw = JSON.stringify({
    version: 1,
    entries: [
      good,
      { ...good, id: "bad-signal", signal: "BUY NOW" },
      { ...good, id: "bad-address", tokenAddress: "0xabc" },
      { ...good, id: "bad-date", loggedAt: "yesterday" },
      { ...good, id: "bad-risk", riskLevel: "SAFE" },
      { ...good, id: "neg-price", priceUsdAtDecision: -1 },
      { ...good }, // duplicate id
      null,
      "string",
    ],
  });
  const r = parseDecisionLog(raw);
  assert.deepEqual(r.entries.map((e) => e.id), ["good"]);
  assert.equal(r.ignored, 8);
});

test("legacy entries: bare array, spaced labels, missing optional fields", () => {
  const legacy = [{
    id: "legacy-1", loggedAt: "2026-11-01T00:00:00.000Z", tokenAddress: A, symbol: "OLD", name: null,
    signal: "BUY WATCHLIST", riskLevel: "insufficient data",
  }, {
    id: "legacy-2", loggedAt: "2026-11-02T00:00:00.000Z", tokenAddress: B, symbol: null, name: "Old two",
    signal: "watch", riskLevel: "low", priceUsdAtDecision: "0.0042", note: "",
  }];
  const r = parseDecisionLog(JSON.stringify(legacy));
  assert.equal(r.ignored, 0);
  const [two, one] = r.entries;
  assert.equal(one!.signal, "BUY_WATCHLIST");
  assert.equal(one!.riskLevel, "INSUFFICIENT_DATA");
  assert.equal(one!.priceUsdAtDecision, null);
  assert.equal(one!.reasonsSummary, "");
  assert.equal(one!.riskModelVersion, "unknown");
  assert.equal(one!.signalModelVersion, "unknown");
  assert.equal(two!.signal, "WATCH");
  assert.equal(two!.priceUsdAtDecision, 0.0042);
  assert.equal(two!.note, undefined);
});

test("notes are capped at 280 characters", () => {
  const e = createDecisionEntry({ ...base, note: "x".repeat(400) }, new Date(), "n");
  assert.equal(e.note!.length, NOTE_MAX);
  const parsed = parseDecisionLog(JSON.stringify([{ ...e, note: "y".repeat(1000) }]));
  assert.equal(parsed.entries[0]!.note!.length, NOTE_MAX);
});

test("createDecisionEntry rejects invalid fields", () => {
  assert.throws(() => createDecisionEntry({ ...base, tokenAddress: "not-an-address" }));
});

test("changeSinceDecision", () => {
  assert.equal(changeSinceDecision(2, 3), 50);
  assert.equal(changeSinceDecision(2, 1), -50);
  assert.equal(changeSinceDecision(null, 1), null);
  assert.equal(changeSinceDecision(1, null), null);
  assert.equal(changeSinceDecision(0, 1), null);
});

test("price query validation: base58 only, 1..30, deduplicated", () => {
  assert.equal(parsePriceQuery(null).success, false);
  assert.equal(parsePriceQuery("").success, false);
  assert.equal(parsePriceQuery("0xdeadbeef").success, false);
  assert.equal(parsePriceQuery(`${A},../../key`).success, false);
  const ok = parsePriceQuery(`${A}, ${B},${A}`);
  assert.ok(ok.success);
  assert.deepEqual(ok.data, [A, B]);
  const alpha = "123456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const distinct = (n: number) => Array.from({ length: n }, (_, i) => A.slice(0, -1) + alpha[i]);
  assert.ok(parsePriceQuery(distinct(MAX_PRICE_ADDRESSES).join(",")).success);
  assert.equal(parsePriceQuery(distinct(MAX_PRICE_ADDRESSES + 1).join(",")).success, false);
});

test("token price response parsing: observed shape, missing and bad values", () => {
  const body = { data: { id: "x", type: "simple_token_price", attributes: { token_prices: { [A]: "1.5", [B.toLowerCase()]: "2" } } } };
  const rows = parseTokenPrices(body, [A, B, "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin"], "live", Date.UTC(2026, 11, 9))!;
  assert.deepEqual(rows.map((r) => r.priceUsd), [1.5, 2, null]);
  assert.ok(rows.every((r) => r.source === "live" && r.fetchedAt === "2026-12-09T00:00:00.000Z"));
  assert.deepEqual(Object.keys(rows[0]!).sort(), ["address", "fetchedAt", "priceUsd", "source"]);
  assert.equal(parseTokenPrices({ unexpected: true }, [A], "live", 0), null);
  const bad = parseTokenPrices({ data: { attributes: { token_prices: { [A]: "abc" } } } }, [A], "cache", 0)!;
  assert.equal(bad[0]!.priceUsd, null);
});
