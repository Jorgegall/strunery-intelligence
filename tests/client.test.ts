// Mock-server tests of the client's *behaviour* (headers, cache, retry, limiter, redaction).
// Payloads are synthetic test fixtures, NOT market data.
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { CoinGeckoClient } from "../src/lib/coingecko/client";
import { loadConfig } from "../src/lib/coingecko/config";
import { CgError } from "../src/lib/coingecko/errors";

const KEY = "TESTKEY_abcdefghijklmnop123456";
type Handler = (req: http.IncomingMessage, res: http.ServerResponse, n: number) => void;

async function withServer(handler: Handler, fn: (base: string, seen: { n: number; headers: http.IncomingHttpHeaders[]; urls: string[] }) => Promise<void>) {
  const seen = { n: 0, headers: [] as http.IncomingHttpHeaders[], urls: [] as string[] };
  const srv = http.createServer((req, res) => { seen.n++; seen.headers.push(req.headers); seen.urls.push(req.url ?? ""); handler(req, res, seen.n); });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
  try { await fn(`http://127.0.0.1:${(srv.address() as AddressInfo).port}`, seen); } finally { srv.close(); }
}
const json = (res: http.ServerResponse, code: number, body: unknown, h: Record<string, string> = {}) => { res.writeHead(code, { "content-type": "application/json", ...h }); res.end(JSON.stringify(body)); };
const mk = (base: string, extra: object = {}) => new CoinGeckoClient(loadConfig({} as NodeJS.ProcessEnv, { apiKey: KEY, planMode: "pro", baseUrlOverride: base, rpm: 6000, maxRetries: 2, timeoutMs: 2000, ...extra } as any));

test("sends key only as header (pro header name), never in URL", async () => {
  await withServer((_q, res) => json(res, 200, { ok: 1 }), async (base, seen) => {
    await mk(base).get("/x", { query: { a: 1 } });
    assert.equal(seen.headers[0]!["x-cg-pro-api-key"], KEY);
    assert.ok(!seen.urls[0]!.includes(KEY));
  });
});

test("demo plan uses the demo header", async () => {
  await withServer((_q, res) => json(res, 200, {}), async (base, seen) => {
    await mk(base, { planMode: "demo" }).get("/x");
    assert.equal(seen.headers[0]!["x-cg-demo-api-key"], KEY);
    assert.equal(seen.headers[0]!["x-cg-pro-api-key"], undefined);
  });
});

test("cache: second call within TTL is served from cache; force bypasses", async () => {
  await withServer((_q, res) => json(res, 200, { v: 1 }), async (base, seen) => {
    const c = mk(base);
    const a = await c.get("/c", { ttlMs: 5000 });
    const b = await c.get("/c", { ttlMs: 5000 });
    assert.equal(a.meta.source, "live"); assert.equal(b.meta.source, "cache"); assert.equal(seen.n, 1);
    await c.get("/c", { ttlMs: 5000, force: true }); assert.equal(seen.n, 2);
  });
});

test("in-flight dedup: concurrent identical calls hit network once", async () => {
  await withServer((_q, res) => setTimeout(() => json(res, 200, {}), 80), async (base, seen) => {
    const c = mk(base);
    await Promise.all([c.get("/d"), c.get("/d"), c.get("/d")]);
    assert.equal(seen.n, 1);
  });
});

test("429 honours Retry-After then succeeds", async () => {
  await withServer((_q, res, n) => (n === 1 ? json(res, 429, { status: { error_message: "slow down" } }, { "retry-after": "1" }) : json(res, 200, { ok: 1 })), async (base, seen) => {
    const t0 = Date.now();
    const r = await mk(base).get("/r");
    assert.equal(r.meta.status, 200); assert.equal(seen.n, 2); assert.ok(Date.now() - t0 >= 900);
  });
});

test("5xx retries then throws typed error after max retries", async () => {
  await withServer((_q, res) => json(res, 503, { error: "down" }), async (base, seen) => {
    await assert.rejects(mk(base, { maxRetries: 1 }).get("/s"), (e: CgError) => e.kind === "server" && e.status === 503);
    assert.equal(seen.n, 2);
  });
});

test("stale-if-error serves old data and labels it stale", async () => {
  await withServer((_q, res, n) => (n === 1 ? json(res, 200, { v: "old" }) : json(res, 500, { error: "boom" })), async (base) => {
    const c = mk(base, { maxRetries: 0 });
    await c.get("/st", { ttlMs: 1 });
    await new Promise((r) => setTimeout(r, 10));
    const r = await c.get("/st", { ttlMs: 1 });
    assert.equal(r.meta.source, "stale"); assert.deepEqual(r.data, { v: "old" });
  });
});

test("401 -> auth, plan-gated message -> plan, 404 -> not_found; none retried", async () => {
  const cases: Array<[number, unknown, string]> = [[401, { error: "invalid key" }, "auth"], [403, { status: { error_message: "exclusive to Analyst plan" } }, "plan"], [404, { error: "nope" }, "not_found"]];
  for (const [code, body, kind] of cases) {
    await withServer((_q, res) => json(res, code, body), async (base, seen) => {
      await assert.rejects(mk(base).get("/e"), (e: CgError) => e.kind === kind);
      assert.equal(seen.n, 1);
    });
  }
});

test("redaction: key echoed by upstream error never appears in thrown error or JSON", async () => {
  await withServer((_q, res) => json(res, 400, { error: `bad request for key ${KEY}` }), async (base) => {
    try { await mk(base).get("/leak"); assert.fail("should throw"); }
    catch (e) { const s = String((e as Error).message) + JSON.stringify(e); assert.ok(!s.includes(KEY)); assert.ok(s.includes("[REDACTED]")); }
  });
});

test("rate limiter spaces requests (~600 rpm => >=100ms apart after burst)", async () => {
  await withServer((_q, res) => json(res, 200, {}), async (base, seen) => {
    const c = mk(base, { rpm: 600 });
    const t0 = Date.now();
    await Promise.all(Array.from({ length: 9 }, (_, i) => c.get(`/l${i}`)));
    assert.equal(seen.n, 9);
    assert.ok(Date.now() - t0 >= 350, `took ${Date.now() - t0}ms`); // 5 burst + 4 more at 100ms
  });
});

test("auto plan: pro host rejects, demo host accepts -> demo header used afterwards", async () => {
  // Simulated by a single mock that only accepts the demo header.
  await withServer((req, res) => (req.headers["x-cg-demo-api-key"] ? json(res, 200, {}) : json(res, 401, { error: "invalid key" })), async (base) => {
    const c = mk(base, { planMode: "auto" });
    assert.equal(await c.getPlan(), "demo");
  });
});

test("config: refuses NEXT_PUBLIC_ key vars and missing key", () => {
  assert.throws(() => loadConfig({ COINGECKO_API_KEY: KEY, NEXT_PUBLIC_COINGECKO_API_KEY: KEY } as any), /exposed to the browser/);
  assert.throws(() => loadConfig({} as any), /not set/);
});
