// Server-only fetchers for the Analyze token page. The CoinGecko key never leaves the server.
// Each function returns a result object instead of throwing, so one failing block cannot break the page.
import "server-only";
import { coingecko, isSolanaAddress, type CgResult } from "@/lib/coingecko/server";
import {
  TIMEFRAMES, badAddressError, mapAnalyzeError, parseHoldersChart, parseOhlcv, parseToken, parseTokenInfo,
  parseTopHolders, selectMainPool, type AnalyzeResult, type CandleSet, type ChartTf, type HolderSeries,
  type HolderSet, type TokenInfo, type TokenOverview,
} from "./analyze-normalize";
import { parsePoolList, upstreamFormatError, type DiscoverPool } from "./discover-normalize";

export type * from "./analyze-normalize";

async function run<T>(address: string, call: () => Promise<CgResult<unknown>>, parse: (body: unknown) => T | null): Promise<AnalyzeResult<T>> {
  if (!isSolanaAddress(address)) return badAddressError();
  try {
    const res = await call();
    const data = parse(res.data);
    if (data === null) return upstreamFormatError();
    return { ok: true, data, meta: res.meta };
  } catch (e) {
    return mapAnalyzeError(e);
  }
}

export function getTokenOverview(address: string): Promise<AnalyzeResult<TokenOverview>> {
  return run(address, () => coingecko().token(address), parseToken);
}

export function getTokenInfo(address: string): Promise<AnalyzeResult<TokenInfo>> {
  return run(address, () => coingecko().tokenInfo(address), parseTokenInfo);
}

export interface MainPool { pool: DiscoverPool | null; poolCount: number; skipped: number }

export function getMainPool(address: string): Promise<AnalyzeResult<MainPool>> {
  return run(address, () => coingecko().tokenPools(address), (body) => {
    const r = parsePoolList(body);
    return r.ok ? { pool: selectMainPool(r.pools), poolCount: r.pools.length, skipped: r.skipped } : null;
  });
}

export function getCandles(poolAddress: string, view: ChartTf): Promise<AnalyzeResult<CandleSet>> {
  const tf = TIMEFRAMES[view];
  return run(poolAddress, () => coingecko().poolOhlcv(poolAddress, { timeframe: tf.timeframe, aggregate: tf.aggregate, limit: tf.limit }), parseOhlcv);
}

export function getTopHolders(address: string): Promise<AnalyzeResult<HolderSet>> {
  return run(address, () => coingecko().topHolders(address, { holders: 10 }), parseTopHolders);
}

export function getHoldersChart(address: string): Promise<AnalyzeResult<HolderSeries>> {
  return run(address, () => coingecko().holdersChart(address, 30), (body) => parseHoldersChart(body, 30));
}
