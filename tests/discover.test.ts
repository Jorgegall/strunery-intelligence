// Tests for Discover parsing, normalization, filters and error mapping.
// The fixture is SYNTHETIC test data (tests/fixtures/pools.synthetic.json), NOT market data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CgError } from "../src/lib/coingecko/errors";
import { ageHoursFrom, mapError, parsePoolList, toNum } from "../src/lib/discover-normalize";
import { applyFilters, discoverHref, nextSort, parseDiscoverParams, sortPools } from "../src/lib/discover-filters";
import type { DiscoverPool } from "../src/lib/discover-normalize";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/pools.synthetic.json", import.meta.url), "utf8"));
const NOW = Date.parse("2026-01-02T06:00:00Z"); // 30h after pool A was created

function parsed() {
  const r = parsePoolList(fixture, NOW);
  assert.ok(r.ok);
  return r;
}

test("toNum: strings to numbers; null, empty and NaN become null", () => {
  assert.equal(toNum("0.00001234"), 0.00001234);
  assert.equal(toNum(42), 42);
  assert.equal(toNum(null), null);
  assert.equal(toNum(undefined), null);
  assert.equal(toNum(""), null);
  assert.equal(toNum("not-a-number"), null);
  assert.equal(toNum("Infinity"), null);
});

test("malformed item is skipped and counted, valid items kept", () => {
  const r = parsed();
  assert.equal(r.pools.length, 2);
  assert.equal(r.skipped, 1);
});

test("envelope without data array is rejected", () => {
  assert.deepEqual(parsePoolList({ nope: [] }), { ok: false });
  assert.deepEqual(parsePoolList(null), { ok: false });
});

test("numeric string fields are parsed into numbers", () => {
  const a = parsed().pools[0]!;
  assert.equal(a.poolAddress, "PoolAAAA1111111111111111111111111111111");
  assert.equal(a.priceUsd, 0.00001234);
  assert.equal(a.fdvUsd, 1234567.89);
  assert.equal(a.liquidityUsd, 8500.5);
  assert.deepEqual(a.change, { m5: 0.5, h1: -3.25, h6: 10, h24: 42.1 });
  assert.deepEqual(a.volumeUsd, { h1: 100.5, h6: 600, h24: 2500 });
  assert.deepEqual(a.tx24, { buys: 120, sells: 80, buyers: 60, sellers: 40 });
});

test("null and invalid values stay null; market cap is never replaced by FDV", () => {
  const [a, b] = parsed().pools;
  assert.equal(a!.marketCapUsd, null);
  assert.equal(b!.priceUsd, null);
  assert.equal(b!.fdvUsd, null);
  assert.equal(b!.marketCapUsd, null);
  assert.equal(b!.change.h1, null);
  assert.equal(b!.change.h24, null);
  assert.equal(b!.volumeUsd.h1, null);
  assert.deepEqual(b!.tx24, { buys: null, sells: null, buyers: null, sellers: null });
  assert.equal(b!.createdAt, null);
  assert.equal(b!.ageHours, null);
});

test("included[] lookup resolves base token, quote symbol and dex id", () => {
  const [a, b] = parsed().pools;
  assert.deepEqual(a!.baseToken, {
    address: "TokA111111111111111111111111111111111",
    name: "Test Token A",
    symbol: "TESTA",
    imageUrl: "https://example.invalid/a.png",
  });
  assert.equal(a!.quoteSymbol, "SOL");
  assert.equal(a!.dexId, "test-dex");
  // Base token missing from included[]: fields are null, not guessed from the id.
  assert.deepEqual(b!.baseToken, { address: null, name: null, symbol: null, imageUrl: null });
  assert.equal(b!.quoteSymbol, null);
  assert.equal(b!.dexId, "other-dex");
});

test("age is computed from pool_created_at", () => {
  assert.equal(parsed().pools[0]!.ageHours, 30);
  assert.equal(ageHoursFrom("garbage", NOW), null);
  assert.equal(ageHoursFrom(null, NOW), null);
  assert.equal(ageHoursFrom("2026-01-02T05:30:00Z", NOW), 0.5);
});

test("error mapping returns safe, typed messages without upstream details", () => {
  const secret = "TESTKEY_should_never_show_123";
  const cases: Array<[unknown, string]> = [
    [new CgError("config", `COINGECKO_API_KEY is not set ${secret}`), "config"],
    [new CgError("auth", `CoinGecko 401: invalid key ${secret}`, { status: 401 }), "auth"],
    [new CgError("plan", "CoinGecko 403: plan", { status: 403 }), "auth"],
    [new CgError("rate_limited", "CoinGecko 429: slow down", { status: 429 }), "rate_limit"],
    [new CgError("network", "Network error"), "network"],
    [new CgError("timeout", "timed out"), "network"],
    [new CgError("server", `CoinGecko 503: <html>${secret}</html>`, { status: 503 }), "upstream"],
    [new Error(`boom ${secret}`), "unknown"],
    ["string thrown", "unknown"],
  ];
  for (const [err, kind] of cases) {
    const m = mapError(err);
    assert.equal(m.ok, false);
    assert.equal(m.kind, kind);
    assert.ok(!m.message.includes(secret), `message for ${kind} leaked input`);
    assert.ok(!/<html>|503|invalid key/.test(m.message));
  }
  assert.match(mapError(new CgError("config", "x")).message, /COINGECKO_API_KEY.*\.env\.local.*restart/);
});

test("search params: invalid values fall back to defaults", () => {
  assert.deepEqual(parseDiscoverParams({}), { view: "trending", duration: "1h", page: 1, minLiq: "any", minVol: "any", maxAge: "any", q: "", sort: null, dir: "desc" });
  const p = parseDiscoverParams({ view: "bogus", duration: "2h", page: "-3", minLiq: "5", minVol: ["100000", "x"], maxAge: "7d", q: "  tes  " });
  assert.deepEqual(p, { view: "trending", duration: "1h", page: 1, minLiq: "any", minVol: "100000", maxAge: "7d", q: "tes", sort: null, dir: "desc" });
  assert.equal(parseDiscoverParams({ page: "2.5" }).page, 1);
  assert.equal(parseDiscoverParams({ page: "3" }).page, 3);
});

test("filters: thresholds, age, text search; missing values excluded", () => {
  const pools = parsed().pools;
  const base = parseDiscoverParams({});
  assert.equal(applyFilters(pools, base).length, 2);
  assert.deepEqual(applyFilters(pools, { ...base, minLiq: "10000" }).map((p) => p.name), ["TESTB / SOL"]);
  assert.deepEqual(applyFilters(pools, { ...base, minVol: "1000000" }).map((p) => p.name), ["TESTB / SOL"]);
  // Pool A is 30h old, pool B has no creation date: neither passes 24h, only A passes 7d.
  assert.equal(applyFilters(pools, { ...base, maxAge: "24h" }).length, 0);
  assert.deepEqual(applyFilters(pools, { ...base, maxAge: "7d" }).map((p) => p.name), ["TESTA / SOL"]);
  assert.equal(applyFilters(pools, { ...base, q: "test token a" }).length, 1);
  assert.equal(applyFilters(pools, { ...base, q: "toka111" }).length, 1);
  assert.equal(applyFilters(pools, { ...base, q: "poolbbbb" }).length, 1);
});

test("discoverHref omits defaults and keeps active params", () => {
  const p = parseDiscoverParams({});
  assert.equal(discoverHref(p), "/discover");
  assert.equal(discoverHref(p, { view: "top", page: 2, minLiq: "50000" }), "/discover?view=top&page=2&minLiq=50000");
  assert.equal(discoverHref(p, { duration: "5m" }), "/discover?duration=5m");
});

// ---- Sorting (synthetic pools derived from the fixture) ----

/** Clone fixture pool A with selected values replaced. Synthetic test data only. */
function poolWith(id: string, v: { price?: number | null; age?: number | null; buys?: number | null }): DiscoverPool {
  const a = parsed().pools[0]!;
  return {
    ...a,
    poolAddress: id,
    priceUsd: v.price === undefined ? a.priceUsd : v.price,
    ageHours: v.age === undefined ? a.ageHours : v.age,
    tx24: { ...a.tx24, buys: v.buys === undefined ? a.tx24.buys : v.buys },
  };
}
const ids = (ps: DiscoverPool[]) => ps.map((p) => p.poolAddress);
const SAMPLE = [
  poolWith("p1", { price: 2, age: 5, buys: 10 }),
  poolWith("p2", { price: null, age: 1, buys: null }),
  poolWith("p3", { price: 0.5, age: null, buys: 30 }),
  poolWith("p4", { price: 10, age: 50, buys: 20 }),
];

test("sort: descending puts largest first, nulls last", () => {
  assert.deepEqual(ids(sortPools(SAMPLE, "price", "desc")), ["p4", "p1", "p3", "p2"]);
  assert.deepEqual(ids(sortPools(SAMPLE, "buys", "desc")), ["p3", "p4", "p1", "p2"]);
});

test("sort: ascending puts smallest first, nulls still last", () => {
  assert.deepEqual(ids(sortPools(SAMPLE, "price", "asc")), ["p3", "p1", "p4", "p2"]);
  assert.deepEqual(ids(sortPools(SAMPLE, "age", "asc")), ["p2", "p1", "p4", "p3"]);
  assert.deepEqual(ids(sortPools(SAMPLE, "age", "desc")), ["p4", "p1", "p2", "p3"]);
});

test("sort: no key keeps CoinGecko order, ties are stable, input is not mutated", () => {
  assert.deepEqual(ids(sortPools(SAMPLE, null, "desc")), ["p1", "p2", "p3", "p4"]);
  const tied = [poolWith("a", { price: 1 }), poolWith("b", { price: 1 }), poolWith("c", { price: null }), poolWith("d", { price: null })];
  assert.deepEqual(ids(sortPools(tied, "price", "asc")), ["a", "b", "c", "d"]);
  assert.deepEqual(ids(sortPools(tied, "price", "desc")), ["a", "b", "c", "d"]);
  assert.deepEqual(ids(SAMPLE), ["p1", "p2", "p3", "p4"]);
});

test("sort params: valid values parsed, invalid fall back to default order", () => {
  assert.deepEqual(pickSort({ sort: "liq", dir: "asc" }), { sort: "liq", dir: "asc" });
  assert.deepEqual(pickSort({ sort: "vol" }), { sort: "vol", dir: "desc" });
  assert.deepEqual(pickSort({ sort: "name", dir: "asc" }), { sort: null, dir: "desc" });
  assert.deepEqual(pickSort({ sort: "fdv", dir: "sideways" }), { sort: null, dir: "desc" });
  assert.deepEqual(pickSort({ dir: "asc" }), { sort: null, dir: "desc" });
});
function pickSort(raw: Record<string, string>) {
  const { sort, dir } = parseDiscoverParams(raw);
  return { sort, dir };
}

test("header toggle cycles desc -> asc -> default and links keep other params", () => {
  const base = parseDiscoverParams({ view: "top", page: "3", minLiq: "50000" });
  assert.deepEqual(nextSort(base, "price"), { sort: "price", dir: "desc" });
  assert.deepEqual(nextSort({ ...base, sort: "price", dir: "desc" }, "price"), { sort: "price", dir: "asc" });
  assert.deepEqual(nextSort({ ...base, sort: "price", dir: "asc" }, "price"), { sort: null, dir: "desc" });
  assert.deepEqual(nextSort({ ...base, sort: "price", dir: "asc" }, "age"), { sort: "age", dir: "desc" });
  assert.equal(discoverHref(base, nextSort(base, "h24")), "/discover?view=top&page=3&minLiq=50000&sort=h24&dir=desc");
});
