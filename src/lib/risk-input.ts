// Builds the risk engine input from data the Analyze page already loads. Pure (no server-only).
// A block that failed to load is passed as null, so its checks become "no data".
import type { HolderSeries, HolderSet, TokenInfo, TokenOverview } from "./analyze-normalize";
import type { DiscoverPool } from "./discover-normalize";
import { holdersTrendPct, type RiskInput } from "./risk";

export function buildRiskInput(d: {
  token: TokenOverview | null;
  info: TokenInfo | null;
  mainPool: DiscoverPool | null;
  topHolders: HolderSet | null;
  holdersChart: HolderSeries | null;
}): RiskInput {
  const { token, info, mainPool: p, topHolders, holdersChart } = d;
  return {
    liquidityUsd: token?.totalReserveUsd ?? null,
    volume24hUsd: token?.volume24hUsd ?? null,
    fdvUsd: token?.fdvUsd ?? null,
    mainPool: p
      ? {
          liquidityUsd: p.liquidityUsd,
          volume24hUsd: p.volumeUsd.h24,
          ageHours: p.ageHours,
          change24hPct: p.change.h24,
          buys24h: p.tx24.buys,
          sells24h: p.tx24.sells,
        }
      : null,
    info: info
      ? {
          gtScore: info.gtScore,
          gtVerified: info.gtVerified,
          isHoneypot: info.isHoneypot,
          // undefined (missing/unexpected) is kept distinct from null (reported as no authority).
          mintAuthority: info.mintAuthority,
          freezeAuthority: info.freezeAuthority,
          developerHoldingPct: info.developerHoldingPct,
          holdersCount: info.holders.count,
          top10Pct: info.holders.distribution.top10,
        }
      : null,
    topHolders: topHolders ? topHolders.holders.map((h) => ({ rank: h.rank, label: h.label, percentage: h.percentage })) : null,
    holdersTrend30dPct: holdersChart ? holdersTrendPct(holdersChart.points) : null,
  };
}
