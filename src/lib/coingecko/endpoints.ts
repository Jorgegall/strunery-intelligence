import { CoinGeckoClient, getClient, type CgResult, type QueryValue } from "./client";
import type { Plan } from "./config";
import { CgError } from "./errors";
import { isSolanaAddress } from "./address";

export const NETWORK = "solana";
const addr = (a: string) => { if (!isSolanaAddress(a)) throw new CgError("bad_request", "Invalid Solana address"); return a; };

// TTLs follow CoinGecko's documented cache windows (30s paid / 60s keyless-demo for pool lists; trades >=10s polling advice).
const s = (n: number) => n * 1000;
const TTL = {
  discovery: (p: Plan) => (p === "demo" ? s(60) : s(30)),
  pool: s(30), token: s(30), price: s(15), trades: s(15),
  tokenInfo: s(300), holders: s(600), wallet: s(60), networks: s(86_400),
  ohlcv: (tf: string) => (tf === "day" ? s(300) : tf === "hour" ? s(120) : s(45)),
};

type Q = Record<string, QueryValue>;
export type JsonApi = any; // Narrow with Zod once the probe has recorded real response shapes.

export class CoinGeckoService {
  constructor(private c: CoinGeckoClient = getClient()) {}
  private async disc() { return TTL.discovery(await this.c.getPlan()); }
  private on<T = JsonApi>(path: string, q?: Q, ttlMs?: number): Promise<CgResult<T>> { return this.c.get<T>(path, { query: q, ttlMs }); }

  /** Account/plan/limits. Pro host only per docs; may fail on Demo. */
  keyInfo() { return this.on("/key", undefined, s(60)); }
  networks(page = 1) { return this.on("/onchain/networks", { page }, TTL.networks); }

  // ---- Discovery ----
  async trendingPools(o: { duration?: "5m" | "1h" | "6h" | "24h"; page?: number; include?: string } = {}) {
    return this.on(`/onchain/networks/${NETWORK}/trending_pools`, { include: o.include ?? "base_token,quote_token,dex", ...o }, await this.disc());
  }
  async newPools(o: { page?: number; include?: string } = {}) {
    return this.on(`/onchain/networks/${NETWORK}/new_pools`, { include: o.include ?? "base_token,quote_token,dex", ...o }, await this.disc());
  }
  async topPools(o: { sort?: "h24_tx_count_desc" | "h24_volume_usd_desc"; page?: number; include?: string } = {}) {
    return this.on(`/onchain/networks/${NETWORK}/pools`, { include: o.include ?? "base_token,quote_token,dex", ...o }, await this.disc());
  }
  /** Analyst+ per docs. Param names must follow the OpenAPI spec (some guide pages differ). */
  async megafilter(q: Q = {}) { return this.on("/onchain/pools/megafilter", { networks: NETWORK, ...q }, await this.disc()); }
  searchPools(query: string, page = 1) { return this.on("/onchain/search/pools", { query, network: NETWORK, page }, s(30)); }

  // ---- Pools & tokens ----
  pool(address: string, o: { volumeBreakdown?: boolean; composition?: boolean } = {}) {
    return this.on(`/onchain/networks/${NETWORK}/pools/${addr(address)}`, {
      include: "base_token,quote_token,dex",
      include_volume_breakdown: o.volumeBreakdown ?? true,
      include_composition: o.composition ?? false,
    }, TTL.pool);
  }
  token(address: string) { return this.on(`/onchain/networks/${NETWORK}/tokens/${addr(address)}`, { include: "top_pools" }, TTL.token); }
  tokenPools(address: string) { return this.on(`/onchain/networks/${NETWORK}/tokens/${addr(address)}/pools`, { page: 1 }, TTL.token); }
  /** Security (mint/freeze/honeypot/GT score) + holder count and distribution (Beta). */
  tokenInfo(address: string) { return this.on(`/onchain/networks/${NETWORK}/tokens/${addr(address)}/info`, undefined, TTL.tokenInfo); }
  tokenPrices(addresses: string[]) {
    return this.on(`/onchain/simple/networks/${NETWORK}/token_price/${addresses.map(addr).join(",")}`, {
      include_market_cap: true, include_24hr_vol: true, include_24hr_price_change: true, include_total_reserve_in_usd: true,
    }, TTL.price);
  }

  // ---- Market history / flow ----
  poolOhlcv(pool: string, o: { timeframe?: "day" | "hour" | "minute" | "second"; aggregate?: number; limit?: number; beforeTimestamp?: number } = {}) {
    const tf = o.timeframe ?? "hour";
    return this.on(`/onchain/networks/${NETWORK}/pools/${addr(pool)}/ohlcv/${tf}`, { aggregate: o.aggregate, limit: o.limit ?? 200, before_timestamp: o.beforeTimestamp }, TTL.ohlcv(tf));
  }
  /** Token-level OHLCV aggregated across pools (Analyst+ per docs; "hour" verified by the probe). */
  tokenOhlcv(token: string, o: { timeframe?: "day" | "hour" | "minute"; aggregate?: number; limit?: number; beforeTimestamp?: number } = {}) {
    const tf = o.timeframe ?? "hour";
    return this.on(`/onchain/networks/${NETWORK}/tokens/${addr(token)}/ohlcv/${tf}`, { aggregate: o.aggregate, limit: o.limit ?? 200, before_timestamp: o.beforeTimestamp }, TTL.ohlcv(tf));
  }
  poolTrades(pool: string, o: { minUsd?: number; tradingPeriod?: "1d" | "7d" | "30d" } = {}) {
    return this.on(`/onchain/networks/${NETWORK}/pools/${addr(pool)}/trades`, { trade_volume_in_usd_greater_than: o.minUsd, trading_period: o.tradingPeriod }, TTL.trades);
  }

  // ---- Holders / wallets (paid-only per docs; availability confirmed by the probe) ----
  topHolders(token: string, o: { holders?: number; pnl?: boolean } = {}) {
    return this.on(`/onchain/networks/${NETWORK}/tokens/${addr(token)}/top_holders`, { holders: o.holders ?? 20, include_pnl_details: o.pnl }, TTL.holders);
  }
  holdersChart(token: string, days: string | number = 30) {
    return this.on(`/onchain/networks/${NETWORK}/tokens/${addr(token)}/holders_chart`, { days }, TTL.holders);
  }
  walletBalances(wallet: string) { return this.on(`/onchain/wallets/${addr(wallet)}/balances`, { networks: NETWORK }, TTL.wallet); }
  walletPnl(wallet: string) { return this.on(`/onchain/wallets/${addr(wallet)}/pnl`, undefined, TTL.wallet); }
}

let svc: CoinGeckoService | undefined;
export const coingecko = () => (svc ??= new CoinGeckoService());
