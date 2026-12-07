// Server-only fetcher for the Discover page. The CoinGecko key never leaves the server.
import "server-only";
import { coingecko, type CgMeta } from "@/lib/coingecko/server";
import { mapError, parsePoolList, upstreamFormatError, type DiscoverError, type DiscoverPool } from "./discover-normalize";
import type { Duration, View } from "./discover-filters";

export type { DiscoverPool, DiscoverError } from "./discover-normalize";

export interface DiscoverOk {
  ok: true;
  pools: DiscoverPool[];
  /** Items CoinGecko returned that failed validation and were left out. */
  skipped: number;
  meta: CgMeta;
}
export type DiscoverResult = DiscoverOk | DiscoverError;

export async function getDiscover({ view, duration = "1h", page = 1 }: { view: View; duration?: Duration; page?: number }): Promise<DiscoverResult> {
  try {
    const svc = coingecko();
    const res =
      view === "trending" ? await svc.trendingPools({ duration, page })
      : view === "new" ? await svc.newPools({ page })
      : await svc.topPools({ sort: "h24_volume_usd_desc", page });
    const parsed = parsePoolList(res.data);
    if (!parsed.ok) return upstreamFormatError();
    return { ok: true, pools: parsed.pools, skipped: parsed.skipped, meta: res.meta };
  } catch (e) {
    return mapError(e);
  }
}
