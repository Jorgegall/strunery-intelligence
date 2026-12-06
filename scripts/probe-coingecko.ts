/**
 * Live CoinGecko connectivity + data-availability probe for Strunery Intelligence.
 *
 *   npm run cg:probe                 (reads COINGECKO_API_KEY from .env.local)
 *   PROBE_WALLET=<solana addr> npm run cg:probe   (optional: wallet to test; otherwise a top holder is used if available)
 *
 * Writes docs/coingecko-verification.json and docs/coingecko-verified-endpoints.md.
 * Records status, latency, response FIELD NAMES/TYPES and rate-limit headers only: no response values,
 * and a hard check aborts the write if the API key appears anywhere in the output.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { CoinGeckoClient } from "../src/lib/coingecko/client";
import { loadConfig } from "../src/lib/coingecko/config";
import { CgError } from "../src/lib/coingecko/errors";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

type Status = "ok" | "empty" | "plan_gated" | "unauthorized" | "bad_request" | "not_found" | "rate_limited" | "error" | "skipped";
interface Result {
  name: string; category: string; pathTemplate: string; params?: string; status: Status; http?: number;
  latencyMs?: number; items?: number; fields?: string[]; note?: string;
}
const results: Result[] = [];
const WSOL = "So11111111111111111111111111111111111111112";

/** Flatten JSON to field paths with types. Arrays use [0]; long dynamic keys (addresses) collapse to {key}. */
function schema(v: unknown, prefix = "", out = new Map<string, string>(), depth = 0): Map<string, string> {
  if (depth > 7) return out;
  const t = Array.isArray(v) ? "array" : v === null ? "null" : typeof v;
  if (prefix) out.set(prefix, t);
  if (Array.isArray(v)) { if (v.length) schema(v[0], `${prefix}[0]`, out, depth + 1); }
  else if (v && typeof v === "object") {
    for (const [k, val] of Object.entries(v as object)) {
      const key = k.length > 30 && /^[A-Za-z0-9_:-]+$/.test(k) ? "{key}" : k;
      schema(val, prefix ? `${prefix}.${key}` : key, out, depth + 1);
    }
  }
  return out;
}
const fieldsOf = (v: unknown) => [...schema(v)].map(([p, t]) => `${p}: ${t}`).sort();
const len = (v: any): number | undefined => (Array.isArray(v?.data) ? v.data.length : Array.isArray(v?.data?.attributes?.ohlcv_list) ? v.data.attributes.ohlcv_list.length : Array.isArray(v?.data?.attributes?.holders) ? v.data.attributes.holders.length : undefined);

let client: CoinGeckoClient;
async function probe(name: string, category: string, pathTemplate: string, path: string, query?: Record<string, any>, note?: string): Promise<any | undefined> {
  const t0 = Date.now();
  const base: Result = { name, category, pathTemplate, params: query ? Object.keys(query).filter((k) => query[k] !== undefined).join(",") : undefined, status: "error", note };
  try {
    const r = await client.get<any>(path, { query, ttlMs: 0 });
    const items = len(r.data);
    results.push({ ...base, status: items === 0 ? "empty" : "ok", http: r.meta.status, latencyMs: Date.now() - t0, items, fields: fieldsOf(r.data) });
    console.log(`  ${items === 0 ? "~" : "✓"} ${name}`);
    return r.data;
  } catch (e) {
    const err = e instanceof CgError ? e : new CgError("unknown", "unexpected error");
    const map: Record<string, Status> = { plan: "plan_gated", auth: "unauthorized", bad_request: "bad_request", not_found: "not_found", rate_limited: "rate_limited" };
    results.push({ ...base, status: map[err.kind] ?? "error", http: err.status, latencyMs: Date.now() - t0, note: `${note ? note + " | " : ""}${err.message}`.slice(0, 280) });
    console.log(`  ✗ ${name} → ${err.kind}${err.status ? ` (${err.status})` : ""}`);
    return undefined;
  }
}
const skip = (name: string, category: string, pathTemplate: string, why: string) => { results.push({ name, category, pathTemplate, status: "skipped", note: why }); console.log(`  - ${name} (skipped: ${why})`); };
const tail = (id?: string) => (id ?? "").replace(/^solana_/, "");

async function main() {
  console.log("Strunery CoinGecko probe\n");
  client = new CoinGeckoClient(loadConfig());
  const meta: Record<string, unknown> = { probedAt: new Date().toISOString() };

  // 1. Authentication + plan resolution (key goes only in a request header)
  let plan: string;
  try { plan = await client.getPlan(); } catch (e) { console.error(`\nAUTH FAILED: ${e instanceof CgError ? e.message : "unknown"}`); process.exitCode = 1; return; }
  meta.resolvedHost = plan === "pro" ? "pro-api.coingecko.com" : "api.coingecko.com (Demo)";
  console.log(`Authenticated. Host: ${meta.resolvedHost}\n`);

  // 2. Account info (whitelisted fields only)
  console.log("Account");
  const key = await probe("API key info", "account", "/key", "/key");
  if (key && typeof key === "object") {
    const wl = Object.fromEntries(Object.entries(key).filter(([k]) => /plan|rate|credit|call|limit|remaining/i.test(k)));
    meta.keyInfo = wl;
    const rpm = Number((wl as any).rate_limit_request_per_minute);
    if (rpm > 0) { client.setRpm(Math.max(1, Math.floor(rpm * 0.8))); meta.limiterRpmSet = Math.floor(rpm * 0.8); }
  }

  // 3. Network coverage
  console.log("\nNetworks");
  let solanaListed = false;
  for (let page = 1; page <= 6 && !solanaListed; page++) {
    const n = await probe(page === 1 ? "Supported networks" : `Supported networks p${page}`, "networks", "/onchain/networks", "/onchain/networks", { page });
    if (!n?.data?.length) break;
    solanaListed = n.data.some((x: any) => x?.id === "solana");
  }
  meta.solanaNetworkListed = solanaListed;

  // 4. Discovery
  console.log("\nSolana discovery");
  const inc = "base_token,quote_token,dex";
  const trending = await probe("Trending pools", "pools", "/onchain/networks/{network}/trending_pools", "/onchain/networks/solana/trending_pools", { include: inc, duration: "24h" });
  await probe("New pools", "pools", "/onchain/networks/{network}/new_pools", "/onchain/networks/solana/new_pools", { include: inc });
  await probe("Top pools", "pools", "/onchain/networks/{network}/pools", "/onchain/networks/solana/pools", { include: inc, sort: "h24_volume_usd_desc" });
  await probe("Megafilter (Analyst+ per docs)", "pools", "/onchain/pools/megafilter", "/onchain/pools/megafilter", { networks: "solana", sort: "h6_trending", page: 1 });
  await probe("Search pools", "pools", "/onchain/search/pools", "/onchain/search/pools", { query: "SOL", network: "solana" }, "path from docs overview; param names unconfirmed");

  const p0 = trending?.data?.[0];
  const pool = p0?.attributes?.address ?? tail(p0?.id);
  const baseTok = tail(p0?.relationships?.base_token?.data?.id);
  if (!pool || !baseTok) { console.error("\nNo pool/token discovered from trending_pools; dependent probes skipped."); }

  // 5. Pool + token data
  console.log("\nPool & token data");
  if (pool && baseTok) {
    await probe("Pool data (liquidity, volume, tx counts)", "pools", "/onchain/networks/{network}/pools/{address}", `/onchain/networks/solana/pools/${pool}`, { include: inc, include_volume_breakdown: true });
    await probe("Token data", "tokens", "/onchain/networks/{network}/tokens/{address}", `/onchain/networks/solana/tokens/${baseTok}`, { include: "top_pools" });
    await probe("Top pools for token", "tokens", "/onchain/networks/{network}/tokens/{address}/pools", `/onchain/networks/solana/tokens/${baseTok}/pools`);
    await probe("Token info (security + holders)", "security", "/onchain/networks/{network}/tokens/{address}/info", `/onchain/networks/solana/tokens/${baseTok}/info`);
    await probe("Token price (batch, wSOL + token)", "prices", "/onchain/simple/networks/{network}/token_price/{addresses}", `/onchain/simple/networks/solana/token_price/${WSOL},${baseTok}`, { include_market_cap: true, include_24hr_vol: true, include_24hr_price_change: true, include_total_reserve_in_usd: true });
  } else for (const n of ["Pool data", "Token data", "Top pools for token", "Token info", "Token price"]) skip(n, "pools", "-", "no discovered pool");

  // 6. History + trades
  console.log("\nHistory & trades");
  if (pool && baseTok) {
    for (const [tf, agg] of [["minute", 5], ["hour", 1], ["day", 1]] as const)
      await probe(`Pool OHLCV ${tf} (agg ${agg})`, "ohlcv", "/onchain/networks/{network}/pools/{pool}/ohlcv/{timeframe}", `/onchain/networks/solana/pools/${pool}/ohlcv/${tf}`, { aggregate: agg, limit: 100 });
    await probe("Pool OHLCV second (Analyst+ per docs)", "ohlcv", "/onchain/networks/{network}/pools/{pool}/ohlcv/second", `/onchain/networks/solana/pools/${pool}/ohlcv/second`, { aggregate: 15, limit: 50 });
    await probe("Token OHLCV hour (Analyst+ per docs)", "ohlcv", "/onchain/networks/{network}/tokens/{token}/ohlcv/{timeframe}", `/onchain/networks/solana/tokens/${baseTok}/ohlcv/hour`, { limit: 50 });
    await probe("Pool trades (last 24h)", "trades", "/onchain/networks/{network}/pools/{pool}/trades", `/onchain/networks/solana/pools/${pool}/trades`);
    await probe("Pool trades 7d lookback (Analyst+ per docs)", "trades", "/onchain/networks/{network}/pools/{pool}/trades", `/onchain/networks/solana/pools/${pool}/trades`, { trading_period: "7d", per_page: 50 });
    await probe("Token trades (Analyst+ per docs)", "trades", "/onchain/networks/{network}/tokens/{token}/trades", `/onchain/networks/solana/tokens/${baseTok}/trades`);
    await probe("Liquidity events (Analyst+ per docs)", "trades", "/onchain/networks/{network}/pools/{pool}/liquidity_events", `/onchain/networks/solana/pools/${pool}/liquidity_events`);
  }

  // 7. Holders + wallets
  console.log("\nHolders & wallets");
  let wallet = process.env.PROBE_WALLET?.trim();
  if (pool && baseTok) {
    const th = await probe("Top holders (Analyst+ per docs)", "security", "/onchain/networks/{network}/tokens/{address}/top_holders", `/onchain/networks/solana/tokens/${baseTok}/top_holders`, { holders: 10 });
    await probe("Holders chart (Analyst+ per docs)", "security", "/onchain/networks/{network}/tokens/{address}/holders_chart", `/onchain/networks/solana/tokens/${baseTok}/holders_chart`, { days: 30 }, "period param name unconfirmed");
    await probe("Top traders (Beta; Solana coverage unconfirmed)", "security", "/onchain/networks/{network}/tokens/{address}/top_traders", `/onchain/networks/solana/tokens/${baseTok}/top_traders`, { traders: 5 });
    wallet ||= th?.data?.attributes?.holders?.find((h: any) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(h?.address ?? "") && !h?.label)?.address;
  }
  if (wallet) {
    meta.walletSource = process.env.PROBE_WALLET ? "PROBE_WALLET env" : "a public top holder discovered via top_holders";
    await probe("Wallet balances (Analyst+; Solana added 2026-12-01)", "wallet", "/onchain/wallets/{address}/balances", `/onchain/wallets/${wallet}/balances`, { networks: "solana" }, "networks param unconfirmed");
    await probe("Wallet PnL (Analyst+)", "wallet", "/onchain/wallets/{address}/pnl", `/onchain/wallets/${wallet}/pnl`);
    await probe("Wallet trades (Analyst+)", "wallet", "/onchain/networks/{network}/wallets/{address}/trades", `/onchain/networks/solana/wallets/${wallet}/trades`);
    await probe("Wallet transfers (Analyst+)", "wallet", "/onchain/networks/{network}/wallets/{address}/transfers", `/onchain/networks/solana/wallets/${wallet}/transfers`);
  } else for (const n of ["Wallet balances", "Wallet PnL", "Wallet trades", "Wallet transfers"]) skip(n, "wallet", "/onchain/wallets/{address}/…", "no wallet: set PROBE_WALLET or ensure top_holders works");

  meta.rateLimitHeadersObserved = client.lastRateHeaders;
  meta.clientStats = client.stats;
  meta.effectiveLimiterRpm = client.getRpm();
  write(meta);
}

function write(meta: Record<string, unknown>) {
  const json = JSON.stringify({ meta, results }, null, 2);
  const secret = client.cfg.apiKey;
  const icon: Record<Status, string> = { ok: "✅ works", empty: "⚠️ works, empty", plan_gated: "🔒 plan-gated", unauthorized: "⛔ unauthorized", bad_request: "❓ bad request", not_found: "❓ not found", rate_limited: "⏳ rate-limited", error: "❌ error", skipped: "➖ skipped" };
  let md = `# CoinGecko verification (generated)\n\nProbed: ${meta.probedAt} · Host: ${meta.resolvedHost}\n\n`;
  md += `## Account / limits (from \`/key\`, whitelisted fields)\n\n\`\`\`json\n${JSON.stringify(meta.keyInfo ?? "unavailable on this plan/host", null, 2)}\n\`\`\`\n\nRate-limit headers observed: \`${JSON.stringify(meta.rateLimitHeadersObserved)}\`\n\n`;
  md += `## Endpoint results\n\n| Endpoint | Status | HTTP | ms | Items | Note |\n|---|---|---|---|---|---|\n`;
  for (const r of results) md += `| ${r.name}<br>\`${r.pathTemplate}\` | ${icon[r.status]} | ${r.http ?? ""} | ${r.latencyMs ?? ""} | ${r.items ?? ""} | ${(r.note ?? "").replace(/\|/g, "/")} |\n`;
  md += `\n## Response fields (verified endpoints only)\n`;
  for (const r of results.filter((x) => (x.status === "ok" || x.status === "empty") && x.fields?.length)) md += `\n### ${r.name}\n\`${r.pathTemplate}\`${r.params ? ` — params: \`${r.params}\`` : ""}\n\n\`\`\`\n${r.fields!.join("\n")}\n\`\`\`\n`;
  if (json.includes(secret) || md.includes(secret)) { console.error("ABORT: API key detected in output; nothing written."); process.exitCode = 2; return; }
  mkdirSync("docs", { recursive: true });
  writeFileSync("docs/coingecko-verification.json", json);
  writeFileSync("docs/coingecko-verified-endpoints.md", md);

  const c = (s: Status) => results.filter((r) => r.status === s).length;
  console.log(`\nSummary: ${c("ok")} ok · ${c("empty")} empty · ${c("plan_gated")} plan-gated · ${c("unauthorized")} unauthorized · ${c("bad_request") + c("not_found")} bad/not-found · ${c("rate_limited")} rate-limited · ${c("error")} error · ${c("skipped")} skipped`);
  console.log("Wrote docs/coingecko-verified-endpoints.md and docs/coingecko-verification.json");
}
main().catch((e) => { console.error("Probe crashed:", e instanceof Error ? client?.redact?.(e.message) ?? e.message : "unknown"); process.exitCode = 1; });
