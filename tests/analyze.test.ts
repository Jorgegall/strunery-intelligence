// Tests for Analyze parsing, normalization, chart geometry and address/error handling.
// The fixture is SYNTHETIC test data (tests/fixtures/analyze.synthetic.json), NOT market data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CgError } from "../src/lib/coingecko/errors";
import { isSolanaAddress } from "../src/lib/coingecko/address";
import {
  chartGeometry, mapAnalyzeError, normalizeAddress, parseHoldersChart, parseOhlcv, parseTf, parseTimestamp,
  parseToken, parseTokenInfo, parseTopHolders, selectMainPool,
} from "../src/lib/analyze-normalize";
import { parsePoolList, type DiscoverPool } from "../src/lib/discover-normalize";

const fx = JSON.parse(readFileSync(new URL("./fixtures/analyze.synthetic.json", import.meta.url), "utf8"));
const poolsFx = JSON.parse(readFileSync(new URL("./fixtures/pools.synthetic.json", import.meta.url), "utf8"));

test("token: strings parsed, nulls and bad numbers stay null, market cap never from FDV", () => {
  const t = parseToken(fx.token)!;
  assert.equal(t.address, "TokA111111111111111111111111111111111");
  assert.equal(t.symbol, "TESTA");
  assert.equal(t.priceUsd, 0.00012345);
  assert.equal(t.fdvUsd, 123450.5);
  assert.equal(t.marketCapUsd, null);
  assert.equal(t.supply, 1_000_000_000);
  assert.equal(t.totalReserveUsd, 45000.25);
  assert.equal(t.volume24hUsd, null);
  assert.deepEqual(t.launchpad, { completed: true, completedAt: "2026-01-01T12:00:00Z", graduationPercentage: 100 });
  assert.equal(parseToken({ data: { attributes: { name: "no address" } } }), null);
  assert.equal(parseToken(null), null);
});

test("token info: score parts, authorities, holders and distribution", () => {
  const i = parseTokenInfo(fx.tokenInfo)!;
  assert.equal(i.gtScore, 61.5);
  assert.deepEqual(i.gtScoreDetails, { creation: 50, holders: 70.25, info: 0, pool: null, transaction: 80 });
  assert.equal(i.gtVerified, false);
  assert.equal(i.isHoneypot, "unknown");
  assert.equal(i.mintAuthority, null); // reported as null
  assert.equal(i.freezeAuthority, "Frz1111111111111111111111111111111111111");
  assert.equal(i.developerHoldingPct, 1.5);
  assert.deepEqual(i.holders, {
    count: 1234,
    lastUpdated: "2026-01-02T00:00:00Z",
    distribution: { top10: 40.1, r11to20: 10.2, r21to40: 9.7, rest: 40 },
  });
  assert.deepEqual(i.categories, ["Test Category"]);
  assert.deepEqual(i.websites, ["https://example.invalid"]);
  assert.equal(i.twitterHandle, "example_test");
  assert.equal(i.launchpad, null);
});

test("token info: missing or wrong-typed fields become null/undefined without failing the block", () => {
  const i = parseTokenInfo({ data: { attributes: { gt_score: "abc", gt_verified: "yes", categories: "x", mint_authority: 42 } } })!;
  assert.equal(i.gtScore, null);
  assert.equal(i.gtVerified, null);
  assert.equal(i.categories, null);
  assert.equal(i.mintAuthority, undefined); // unexpected type: not shown as "None reported"
  assert.equal(i.freezeAuthority, undefined); // missing
  assert.equal(i.holders.count, null);
  assert.equal(parseTokenInfo({ data: {} }), null);
});

test("main pool: highest liquidity wins, null liquidity ignored", () => {
  const r = parsePoolList(poolsFx);
  assert.ok(r.ok);
  assert.equal(selectMainPool(r.pools)?.name, "TESTB / SOL"); // 250000 > 8500.5
  const p = r.pools[0]!;
  const mk = (id: string, liq: number | null): DiscoverPool => ({ ...p, poolAddress: id, liquidityUsd: liq });
  assert.equal(selectMainPool([mk("a", null), mk("b", 5), mk("c", 9), mk("d", null)])?.poolAddress, "c");
  assert.equal(selectMainPool([mk("a", null)]), null);
  assert.equal(selectMainPool([]), null);
});

test("ohlcv: malformed candles skipped and counted, output oldest first, seconds to ms", () => {
  const r = parseOhlcv(fx.ohlcv)!;
  assert.equal(r.skipped, 3);
  assert.deepEqual(r.candles.map((c) => c.t), [1767254400000, 1767265200000, 1767268800000]);
  assert.deepEqual(r.candles[1], { t: 1767265200000, open: 1, high: 1.3, low: 0.9, close: 1.2, volume: 900 });
  assert.equal(parseOhlcv({ data: { attributes: {} } }), null);
});

test("top holders: items parsed, item without address skipped", () => {
  const r = parseTopHolders(fx.topHolders)!;
  assert.equal(r.skipped, 1);
  assert.equal(r.lastUpdatedAt, "2026-01-02T00:00:00Z");
  assert.deepEqual(r.holders[0], {
    rank: 1, address: "Hold1111111111111111111111111111111111111", label: "Test Pool", percentage: 12.5, amount: 125000000, valueUsd: 15431.25,
  });
  assert.equal(r.holders[1]!.label, null);
  assert.equal(r.holders[1]!.valueUsd, null);
});

test("holders chart: unparseable pairs skipped, sorted, limited to the last 30 days", () => {
  const r = parseHoldersChart(fx.holdersChart, 30)!;
  assert.equal(r.skipped, 3);
  assert.deepEqual(r.points.map((p) => p.count), [1200, 1250, 1300]);
  assert.equal(r.points[0]!.t, Date.parse("2026-01-01T00:00:00.000Z"));
  assert.equal(parseHoldersChart({ data: { attributes: { token_holders_list: "x" } } }), null);
});

test("timestamps: seconds, milliseconds, numeric strings and dates", () => {
  assert.equal(parseTimestamp(1767312000), 1767312000000);
  assert.equal(parseTimestamp(1767312000000), 1767312000000);
  assert.equal(parseTimestamp("1767312000"), 1767312000000);
  assert.equal(parseTimestamp("2026-01-02T00:00:00Z"), Date.parse("2026-01-02T00:00:00Z"));
  assert.equal(parseTimestamp("nope"), null);
  assert.equal(parseTimestamp(null), null);
  assert.equal(parseTimestamp(-5), null);
});

test("chartGeometry: 0 and 1 points are empty", () => {
  assert.deepEqual(chartGeometry([], 100, 50), { ok: false });
  assert.deepEqual(chartGeometry([{ t: 1, v: 2 }], 100, 50), { ok: false });
  assert.deepEqual(chartGeometry([{ t: 1, v: 2 }, { t: 2, v: Number.NaN }], 100, 50), { ok: false });
});

test("chartGeometry: scales to the box, y grows downward", () => {
  const g = chartGeometry([{ t: 0, v: 0 }, { t: 5, v: 5 }, { t: 10, v: 10 }], 100, 50);
  assert.ok(g.ok);
  assert.deepEqual(g.coords, [[0, 50], [50, 25], [100, 0]]);
  assert.equal(g.path, "M0 50 L50 25 L100 0");
  assert.equal(g.min, 0); assert.equal(g.max, 10); assert.equal(g.flat, false);
  const padded = chartGeometry([{ t: 0, v: 0 }, { t: 10, v: 10 }], 100, 50, 5);
  assert.ok(padded.ok);
  assert.deepEqual(padded.coords, [[5, 45], [95, 5]]);
});

test("chartGeometry: flat series drawn at mid-height; equal timestamps spaced by index", () => {
  const flat = chartGeometry([{ t: 0, v: 3 }, { t: 1, v: 3 }, { t: 2, v: 3 }], 100, 40);
  assert.ok(flat.ok);
  assert.equal(flat.flat, true);
  assert.deepEqual(flat.coords.map(([, y]) => y), [20, 20, 20]);
  const sameT = chartGeometry([{ t: 7, v: 1 }, { t: 7, v: 2 }, { t: 7, v: 3 }], 100, 40);
  assert.ok(sameT.ok);
  assert.deepEqual(sameT.coords.map(([x]) => x), [0, 50, 100]);
});

test("address validation: base58 only, trimmed, length 32–44", () => {
  const good = "So11111111111111111111111111111111111111112";
  assert.equal(normalizeAddress(`  ${good} `), good);
  assert.equal(normalizeAddress([good, "x"]), good);
  assert.equal(normalizeAddress("0x1234567890abcdef1234567890abcdef12345678"), null); // 0 and x are not base58
  assert.equal(normalizeAddress("short"), null);
  assert.equal(normalizeAddress("O".repeat(40)), null); // O is not base58
  assert.equal(normalizeAddress(undefined), null);
  assert.equal(normalizeAddress("../../etc/passwd"), null);
  assert.equal(isSolanaAddress(good), true);
});

test("errors: 404 is not_found, local bad address is bad_address, others safe and typed", () => {
  const secret = "TESTKEY_should_never_show_123";
  const nf = mapAnalyzeError(new CgError("not_found", `CoinGecko 404: ${secret}`, { status: 404 }));
  assert.equal(nf.kind, "not_found");
  assert.match(nf.message, /not found on CoinGecko for Solana/);
  assert.equal(mapAnalyzeError(new CgError("bad_request", "Invalid Solana address")).kind, "bad_address");
  assert.equal(mapAnalyzeError(new CgError("bad_request", "CoinGecko 400: x", { status: 400 })).kind, "upstream");
  assert.equal(mapAnalyzeError(new CgError("plan", `CoinGecko 403: ${secret}`, { status: 403 })).kind, "auth");
  assert.equal(mapAnalyzeError(new CgError("rate_limited", "429", { status: 429 })).kind, "rate_limit");
  for (const e of [nf, mapAnalyzeError(new Error(secret)), mapAnalyzeError(new CgError("server", `<html>${secret}`, { status: 500 }))]) {
    assert.ok(!e.message.includes(secret));
  }
});

test("chart timeframe param: valid values kept, anything else defaults to 1h", () => {
  assert.equal(parseTf("5m"), "5m");
  assert.equal(parseTf(["1d"]), "1d");
  assert.equal(parseTf("15m"), "1h");
  assert.equal(parseTf("toString"), "1h");
  assert.equal(parseTf(undefined), "1h");
});
