// Tests for the /api/prices request handling: input validation and safe error mapping.
// Addresses and prices below are SYNTHETIC test data, NOT market data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CgError } from "../src/lib/coingecko/errors";
import { BAD_PRICE_REQUEST_MESSAGE, MAX_PRICE_ADDRESSES, handlePriceRequest, type FetchTokenPrices } from "../src/lib/prices";

const A = "So11111111111111111111111111111111111111112";
const B = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const ALPHA = "123456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const distinct = (n: number) => Array.from({ length: n }, (_, i) => A.slice(0, -1) + ALPHA[i]);
const FAKE_KEY = "CG-synthetic-test-key-0000";

/** A fetcher that records calls and must not be reached for invalid input. */
function spy(impl?: FetchTokenPrices) {
  const calls: string[][] = [];
  const fn: FetchTokenPrices = async (a) => {
    calls.push(a);
    if (impl) return impl(a);
    return { data: { data: { attributes: { token_prices: Object.fromEntries(a.map((x) => [x, "1.5"])) } } }, meta: { source: "live", fetchedAt: 0 } };
  };
  return { fn, calls };
}

const assertBadRequest = (r: Awaited<ReturnType<typeof handlePriceRequest>>) => {
  assert.equal(r.status, 400);
  assert.deepEqual(r.body, { error: { kind: "bad_request", message: BAD_PRICE_REQUEST_MESSAGE } });
};

test("empty list => 400, CoinGecko is not called", async () => {
  for (const param of [null, "", " ", ",,,"]) {
    const s = spy();
    assertBadRequest(await handlePriceRequest(param, s.fn));
    assert.equal(s.calls.length, 0, String(param));
  }
});

test("bad address => 400, CoinGecko is not called", async () => {
  for (const param of ["0x52908400098527886E0F7030069857D2E4169EE7", `${A},not-base58!`, "short", `${A},${"O".repeat(40)}`, "../../etc/passwd"]) {
    const s = spy();
    assertBadRequest(await handlePriceRequest(param, s.fn));
    assert.equal(s.calls.length, 0, param);
  }
});

test("too many addresses => 400; exactly the maximum is accepted", async () => {
  const s = spy();
  assertBadRequest(await handlePriceRequest(distinct(MAX_PRICE_ADDRESSES + 1).join(","), s.fn));
  assert.equal(s.calls.length, 0);
  const ok = await handlePriceRequest(distinct(MAX_PRICE_ADDRESSES).join(","), s.fn);
  assert.equal(ok.status, 200);
  assert.equal(s.calls[0]!.length, MAX_PRICE_ADDRESSES);
});

test("valid request returns only address, priceUsd, source, fetchedAt", async () => {
  const s = spy();
  const r = await handlePriceRequest(`${A},${B},${A}`, s.fn);
  assert.equal(r.status, 200);
  assert.deepEqual(s.calls, [[A, B]]);
  assert.ok("prices" in r.body);
  for (const row of r.body.prices) assert.deepEqual(Object.keys(row).sort(), ["address", "fetchedAt", "priceUsd", "source"]);
});

test("CoinGecko failures map to safe errors: no upstream text, key or stack", async () => {
  const cases: Array<[unknown, string, number]> = [
    [new CgError("auth", `CoinGecko 401: invalid key ${FAKE_KEY}`, { status: 401 }), "auth", 502],
    [new CgError("rate_limited", "CoinGecko 429: slow down", { status: 429 }), "rate_limit", 429],
    [new CgError("timeout", "Request timed out after 15000ms"), "network", 504],
    [new CgError("server", "CoinGecko 503: upstream body <html>", { status: 503 }), "upstream", 502],
    [new CgError("config", "COINGECKO_API_KEY is not set."), "config", 503],
    [new Error(`boom ${FAKE_KEY}`), "unknown", 500],
  ];
  for (const [err, kind, status] of cases) {
    const r = await handlePriceRequest(A, spy(async () => { throw err; }).fn);
    assert.equal(r.status, status, kind);
    assert.ok("error" in r.body);
    assert.equal(r.body.error.kind, kind);
    const json = JSON.stringify(r.body);
    assert.ok(!json.includes(FAKE_KEY), "key leaked");
    assert.ok(!json.includes((err as Error).message), "upstream message leaked");
    assert.ok(!/\bat \S+ \(|stack/i.test(json), "stack leaked");
    assert.deepEqual(Object.keys(r.body), ["error"]);
  }
});

test("a synchronous throw from the fetcher (e.g. missing key at construction) is also caught", async () => {
  const r = await handlePriceRequest(A, () => { throw new CgError("config", "COINGECKO_API_KEY is not set."); });
  assert.equal(r.status, 503);
});

test("unrecognized upstream body => 502 with a safe message", async () => {
  const r = await handlePriceRequest(A, spy(async () => ({ data: { surprise: true }, meta: { source: "live", fetchedAt: 0 } })).fn);
  assert.equal(r.status, 502);
  assert.ok("error" in r.body && r.body.error.kind === "upstream");
});
