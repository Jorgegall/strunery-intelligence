import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { RiskCard } from "@/components/analyze/RiskCard";
import { SignalCard } from "@/components/decide/SignalCard";
import { HoldersBlock, PoolBlock, PriceChart, SecurityBlock, TokenHeader, type ChartData } from "@/components/analyze/sections";
import {
  getCandles, getHoldersChart, getMainPool, getTokenCandles, getTokenInfo, getTokenOverview, getTopHolders,
} from "@/lib/analyze";
import {
  BAD_ADDRESS_MESSAGE, NOT_FOUND_MESSAGE, decideChartSource, normalizeAddress, parseTf, seriesWorks, type ChartTf,
} from "@/lib/analyze-normalize";
import { evaluateSignal } from "@/lib/decide";
import { shortAddress } from "@/lib/format";
import { evaluateRisk } from "@/lib/risk";
import { buildRiskInput } from "@/lib/risk-input";

type Props = {
  params: Promise<{ address: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  const valid = normalizeAddress(address);
  return { title: valid ? `Analyze ${shortAddress(valid)}` : "Analyze" };
}

export default async function AnalyzeTokenPage({ params, searchParams }: Props) {
  const { address: rawAddress } = await params;
  const sp = await searchParams;
  const address = normalizeAddress(rawAddress);
  const tf = parseTf(sp.tf);

  // Invalid address: no CoinGecko call is made.
  if (!address) {
    return (
      <StatePanel eyebrow="02 — Analyze" title="Invalid address" description="Nothing was requested from CoinGecko.">
        {BAD_ADDRESS_MESSAGE} Check the address and try again.
      </StatePanel>
    );
  }

  const base = `/analyze/${address}`;
  const tfHref = (k: ChartTf) => (k === "1h" ? `${base}#chart` : `${base}?tf=${k}#chart`);
  const selfHref = tf === "1h" ? base : `${base}?tf=${tf}`;

  // Independent blocks run in parallel; each returns a result instead of throwing.
  const [overview, info, mainPool, holders, holdersChart, tokenCandles] = await Promise.all([
    getTokenOverview(address),
    getTokenInfo(address),
    getMainPool(address),
    getTopHolders(address),
    getHoldersChart(address),
    getTokenCandles(address, tf),
  ]);

  if (!overview.ok && overview.kind === "not_found") {
    return (
      <StatePanel eyebrow="02 — Analyze" title="Token not found" description="CoinGecko has no token data for this address on Solana.">
        {NOT_FOUND_MESSAGE} The address <span className="font-mono text-ink-300">{shortAddress(address)}</span> may belong to a wallet, a pool or a token on another network.
      </StatePanel>
    );
  }

  // Chart: the token's own aggregated series first. Pool OHLCV prices the pool's BASE token,
  // so the fallback only uses a pool where the analyzed token is the base (selectMainPool).
  const basePool = mainPool.ok ? mainPool.data.pool : null;
  const tokenWorks = seriesWorks(tokenCandles);
  const poolCandles = !tokenWorks && basePool ? await getCandles(basePool.poolAddress, tf) : null;
  const source = decideChartSource({ tokenWorks, hasBasePool: basePool !== null, poolWorks: seriesWorks(poolCandles) });
  const chart: ChartData =
    source === "token" && tokenCandles.ok ? { source, candles: tokenCandles }
    : source === "pool" && poolCandles?.ok && basePool ? { source, candles: poolCandles, pool: basePool }
    : { source: "none", tokenError: tokenCandles.ok ? null : tokenCandles };

  // Explainable risk indicators from the data already loaded; failed blocks become "no data".
  const risk = evaluateRisk(buildRiskInput({
    token: overview.ok ? overview.data : null,
    info: info.ok ? info.data : null,
    mainPool: basePool,
    topHolders: holders.ok ? holders.data : null,
    holdersChart: holdersChart.ok ? holdersChart.data : null,
  }));

  // Research signal from the risk level plus market data already loaded. Missing stays missing.
  const token = overview.ok ? overview.data : null;
  const signal = evaluateSignal({
    risk,
    market: {
      liquidityUsd: token?.totalReserveUsd ?? null,
      volume24hUsd: token?.volume24hUsd ?? null,
      change1hPct: basePool?.change.h1 ?? null,
      change6hPct: basePool?.change.h6 ?? null,
      change24hPct: basePool?.change.h24 ?? null,
      buys24h: basePool?.tx24.buys ?? null,
      sells24h: basePool?.tx24.sells ?? null,
      poolAgeHours: basePool?.ageHours ?? null,
    },
  });
  const signalDataErrors = [
    !overview.ok && "token data failed to load",
    !info.ok && "security and holder info failed to load",
    !mainPool.ok && "pools failed to load",
    mainPool.ok && !basePool && "no pool where this token is the base asset",
    !holders.ok && "top holders failed to load",
  ].filter((x): x is string => typeof x === "string");

  return (
    <div className="flex flex-col gap-14">
      <TokenHeader address={address} result={overview} retryHref={selfHref} />
      <RiskCard assessment={risk} priceUsd={overview.ok ? overview.data.priceUsd : null} />
      <SignalCard
        assessment={signal}
        token={{ address, symbol: token?.symbol ?? null, name: token?.name ?? null, priceUsd: token?.priceUsd ?? null }}
        dataErrors={signalDataErrors}
      />
      <PriceChart
        tf={tf}
        tfHref={tfHref}
        chart={chart}
        symbol={overview.ok ? overview.data.symbol : null}
        currentPrice={overview.ok ? overview.data.priceUsd : null}
      />
      <SecurityBlock result={info} retryHref={selfHref} />
      <HoldersBlock holders={holders} chart={holdersChart} retryHref={selfHref} />
      <PoolBlock result={mainPool} retryHref={selfHref} />
      <p className="border-t border-graphite-800 pt-8 text-[14px] text-ink-500">
        <Link href="/analyze" className="tap text-accent underline-offset-4 hover:underline">Analyze another token</Link>
        {" · "}
        <Link href="/discover" className="tap text-accent underline-offset-4 hover:underline">Back to Discover</Link>
      </p>
    </div>
  );
}

function StatePanel({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children: React.ReactNode }) {
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} description={description} />
      <section role="alert" className="mt-8 max-w-2xl border-l-2 border-caution py-1 pl-5">
        <p className="leading-relaxed text-ink-300">{children}</p>
        <p className="mt-4 text-[14px]">
          <Link href="/analyze" className="text-accent underline-offset-4 hover:underline">Enter another address</Link>
          {" · "}
          <Link href="/discover" className="text-accent underline-offset-4 hover:underline">Browse Discover</Link>
        </p>
      </section>
    </>
  );
}
