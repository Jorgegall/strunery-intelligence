import Link from "next/link";
import { CopyButton } from "@/components/discover/CopyButton";
import { StatusLine } from "@/components/discover/StatusLine";
import type { MainPool } from "@/lib/analyze";
import {
  GT_COMPONENTS, TIMEFRAMES, priceConsistency, type AnalyzeError, type AnalyzeResult, type Authority, type CandleSet, type ChartTf, type HolderSeries,
  type HolderSet, type LaunchpadDetails, type TokenInfo, type TokenOverview,
} from "@/lib/analyze-normalize";
import {
  DASH, fmtAge, fmtAxisTime, fmtChange, fmtDateString, fmtInt, fmtNumCompact, fmtPct, fmtPrice, fmtUsdCompact, shortAddress,
} from "@/lib/format";
import { BlockEmpty, BlockError, LineChart, ScoreBar, Section, Stat, StatGrid } from "./blocks";

function Address({ value }: { value: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-mono text-[14px] text-ink-300" title={value}>{shortAddress(value)}</span>
      <CopyButton value={value} />
    </span>
  );
}

function launchpadText(l: LaunchpadDetails): string {
  if (l.completed === true) return l.completedAt ? `Completed ${fmtDateString(l.completedAt)}` : "Completed";
  if (l.graduationPercentage !== null) return `Not completed · ${fmtPct(l.graduationPercentage, 1)} graduated`;
  if (l.completed === false) return "Not completed";
  return DASH;
}

/* ------------------------------------------------------------------ */
/* 1. Header                                                           */
/* ------------------------------------------------------------------ */

export function TokenHeader({ address, result, retryHref }: { address: string; result: AnalyzeResult<TokenOverview>; retryHref: string }) {
  const t = result.ok ? result.data : null;
  const letter = (t?.symbol ?? t?.name ?? "?").trim().charAt(0).toUpperCase() || "?";
  return (
    <header className="flex flex-col gap-6">
      <p className="label-caps">02 — Analyze</p>
      <div className="flex items-center gap-4">
        {t?.imageUrl ? (
          // Plain <img>: CoinGecko image hosts vary, so next/image remote patterns are not configured.
          <img src={t.imageUrl} alt={`${t.symbol ?? t.name ?? "Token"} logo`} width={48} height={48} className="h-12 w-12 shrink-0 rounded-full bg-graphite-900 object-cover" />
        ) : (
          <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-graphite-700 font-medium text-ink-300">
            {letter}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-medium break-words text-ink-100 md:text-3xl">
            {t?.name ?? "Token"} {t?.symbol && <span className="text-ink-500">{t.symbol}</span>}
          </h1>
          <div className="mt-1"><Address value={address} /></div>
        </div>
      </div>

      {!result.ok ? (
        <BlockError error={result} retryHref={retryHref} />
      ) : (
        <>
          <StatusLine meta={result.meta} />
          <StatGrid>
            <Stat label="Price (USD)">{fmtPrice(t!.priceUsd)}</Stat>
            <Stat label="Volume 24h">{fmtUsdCompact(t!.volume24hUsd)}</Stat>
            <Stat label="FDV">{fmtUsdCompact(t!.fdvUsd)}</Stat>
            <Stat label="Market cap" hint="Shown only when CoinGecko reports it; never estimated from FDV">{fmtUsdCompact(t!.marketCapUsd)}</Stat>
            <Stat label="Total reserve" hint="Total liquidity across pools, in USD">{fmtUsdCompact(t!.totalReserveUsd)}</Stat>
            <Stat label="Supply">{fmtNumCompact(t!.supply)}</Stat>
            {t!.launchpad && <Stat label="Launchpad" mono={false}>{launchpadText(t!.launchpad)}</Stat>}
          </StatGrid>
        </>
      )}
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Price chart                                                      */
/* ------------------------------------------------------------------ */

/** What the page resolved for the chart. Built in the page from decideChartSource(). */
export type ChartData =
  | { source: "token"; candles: Extract<AnalyzeResult<CandleSet>, { ok: true }> }
  | { source: "pool"; candles: Extract<AnalyzeResult<CandleSet>, { ok: true }>; pool: NonNullable<MainPool["pool"]> }
  | { source: "none"; tokenError: AnalyzeError | null };

export function PriceChart({
  tf, tfHref, chart, symbol, currentPrice,
}: {
  tf: ChartTf;
  tfHref: (tf: ChartTf) => string;
  chart: ChartData;
  symbol: string | null;
  currentPrice: number | null;
}) {
  const name = symbol ?? "this token";
  return (
    <Section id="chart" label="Price" title="Price chart">
      <nav aria-label="Candle size" className="flex flex-wrap gap-2">
        {(Object.keys(TIMEFRAMES) as ChartTf[]).map((k) => (
          <Link
            key={k}
            href={tfHref(k)}
            aria-current={k === tf ? "true" : undefined}
            scroll={false}
            className={`tap rounded-full border px-3 py-0.5 text-[14px] transition-colors ${k === tf ? "border-accent text-accent" : "border-graphite-700 text-ink-500 hover:text-ink-300"}`}
          >
            {TIMEFRAMES[k].label}
          </Link>
        ))}
      </nav>
      {chart.source === "none" ? (
        <BlockEmpty title="Chart not available for this timeframe">
          CoinGecko returned no usable price series for {name} at this candle size, and no pool where {name} is the base asset could be used instead.
          {chart.tokenError ? ` ${chart.tokenError.message}` : ""}
        </BlockEmpty>
      ) : (
        <>
          <StatusLine meta={chart.candles.meta} skipped={chart.candles.data.skipped} />
          <p className="text-[14px] text-ink-500">
            {chart.source === "token" ? (
              <>Close prices (USD) of <span className="text-ink-300">{name}</span>, aggregated across pools.</>
            ) : (
              <>
                Close prices (USD) of <span className="text-ink-300">{name}</span> from the pool{" "}
                <span className="text-ink-300">{chart.pool.name ?? shortAddress(chart.pool.poolAddress)}</span> on{" "}
                <span className="text-ink-300">{chart.pool.dexId ?? DASH}</span>, where {name} is the base token. The aggregated token series was not available.
              </>
            )}
          </p>
          <ChartBody candles={chart.candles.data} label={TIMEFRAMES[tf].label} currentPrice={currentPrice} />
        </>
      )}
    </Section>
  );
}

function ChartBody({ candles, label, currentPrice }: { candles: CandleSet; label: string; currentPrice: number | null }) {
  const pts = candles.candles.map((c) => ({ t: c.t, v: c.close }));
  if (pts.length < 2) {
    return <BlockEmpty title="Not enough price data">CoinGecko returned fewer than 2 valid candles for this candle size.</BlockEmpty>;
  }
  const closes = pts.map((p) => p.v);
  const min = Math.min(...closes), max = Math.max(...closes);
  const first = pts[0]!.t, last = pts.at(-1)!.t;
  const aria = `Line chart of ${pts.length} ${label} close prices from ${fmtAxisTime(first)} to ${fmtAxisTime(last)}, ranging from ${fmtPrice(min)} to ${fmtPrice(max)}. First close ${fmtPrice(pts[0]!.v)}, last close ${fmtPrice(pts.at(-1)!.v)}.`;
  return (
    <>
      <LineChart points={pts} ariaLabel={aria} topLabel={fmtPrice(max)} bottomLabel={fmtPrice(min)} startLabel={fmtAxisTime(first)} endLabel={fmtAxisTime(last)} />
      {priceConsistency(pts.at(-1)!.v, currentPrice) === "mismatch" && (
        <p role="alert" className="border-l-2 border-caution pl-4 text-[14px] leading-relaxed text-caution">
          The last chart price differs a lot from the current price. Treat the chart with caution.
          <span className="block text-ink-500">Last close {fmtPrice(pts.at(-1)!.v)} · current price {fmtPrice(currentPrice)}</span>
        </p>
      )}
      <StatGrid>
        <Stat label="Low">{fmtPrice(min)}</Stat>
        <Stat label="High">{fmtPrice(max)}</Stat>
        <Stat label="Candles">{fmtInt(pts.length)}</Stat>
        <Stat label="First">{fmtAxisTime(first)}</Stat>
        <Stat label="Last">{fmtAxisTime(last)}</Stat>
      </StatGrid>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Security and holders (token info)                                */
/* ------------------------------------------------------------------ */

function authorityText(a: Authority): string {
  if (a === null) return "None reported";
  if (a === undefined) return DASH;
  return shortAddress(a);
}

const DIST = [
  { key: "top10", label: "Top 10", cls: "bg-accent" },
  { key: "r11to20", label: "11–20", cls: "bg-accent-light" },
  { key: "r21to40", label: "21–40", cls: "bg-ink-500" },
  { key: "rest", label: "Rest", cls: "bg-graphite-700" },
] as const;

function Distribution({ d }: { d: TokenInfo["holders"]["distribution"] }) {
  const vals = DIST.map((s) => d[s.key]);
  if (vals.every((v) => v === null)) return <BlockEmpty title="No holder distribution reported" />;
  const total = Math.max(100, vals.reduce<number>((s, v) => s + Math.max(0, v ?? 0), 0));
  const summary = DIST.map((s, i) => `${s.label} ${fmtPct(vals[i] ?? null)}`).join(", ");
  return (
    <div>
      <p className="label-caps text-ink-500">Holder distribution</p>
      <div role="img" aria-label={`Share of supply held: ${summary}`} className="mt-3 flex h-3 overflow-hidden rounded-full bg-graphite-900">
        {DIST.map((s, i) => (
          <span key={s.key} className={`${s.cls} h-full border-r border-graphite-950 last:border-r-0`} style={{ width: `${(Math.max(0, vals[i] ?? 0) / total) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        {DIST.map((s, i) => (
          <li key={s.key} className="flex items-center gap-2 text-[14px]">
            <span aria-hidden className={`h-2.5 w-2.5 rounded-sm ${s.cls}`} />
            <span className="text-ink-300">{s.label}</span>
            <span className="font-mono text-ink-100 tabular-nums">{fmtPct(vals[i] ?? null)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SecurityBlock({ result, retryHref }: { result: AnalyzeResult<TokenInfo>; retryHref: string }) {
  return (
    <Section id="security" label="Token info" title="Security and holders">
      {!result.ok ? (
        <BlockError error={result} retryHref={retryHref} />
      ) : (
        <SecurityBody info={result.data} meta={result.meta} />
      )}
    </Section>
  );
}

function SecurityBody({ info, meta }: { info: TokenInfo; meta: Extract<AnalyzeResult<TokenInfo>, { ok: true }>["meta"] }) {
  const hasScoreParts = GT_COMPONENTS.some((k) => info.gtScoreDetails[k] !== null);
  return (
    <>
      <StatusLine meta={meta} />
      <p className="text-[14px] text-ink-500">Values as reported by CoinGecko. The risk indicators above are derived from these fields.</p>

      <div className="grid gap-8 md:grid-cols-[12rem_1fr]">
        <div>
          <p className="label-caps text-ink-500">GT score</p>
          <p className="mt-1 font-mono text-3xl text-ink-100 tabular-nums">{info.gtScore === null ? DASH : info.gtScore.toFixed(1).replace(/\.0$/, "")}</p>
        </div>
        <div className="flex flex-col gap-2.5">
          {hasScoreParts ? (
            <>
              {GT_COMPONENTS.map((k) => <ScoreBar key={k} label={k} value={info.gtScoreDetails[k]} />)}
              <p className="text-[13px] text-ink-500">Bars are drawn on a 0–100 scale; numbers are shown as reported.</p>
            </>
          ) : (
            <BlockEmpty title="No GT score components reported" />
          )}
        </div>
      </div>

      <StatGrid>
        <Stat label="GT verified" mono={false}>{info.gtVerified === null ? DASH : info.gtVerified ? "Yes" : "No"}</Stat>
        <Stat label="Honeypot (as reported)" mono={false}>{info.isHoneypot ?? DASH}</Stat>
        <Stat label="Mint authority" mono={info.mintAuthority !== null}>{authorityText(info.mintAuthority)}</Stat>
        <Stat label="Freeze authority" mono={info.freezeAuthority !== null}>{authorityText(info.freezeAuthority)}</Stat>
        <Stat label="Developer holding">{fmtPct(info.developerHoldingPct)}</Stat>
        <Stat label="Developer address">{info.developerAddress ? shortAddress(info.developerAddress) : DASH}</Stat>
        <Stat label="Holders">{fmtInt(info.holders.count)}</Stat>
        <Stat label="Holders updated" mono={false}>{fmtDateString(info.holders.lastUpdated)}</Stat>
        {info.launchpad && <Stat label="Launchpad" mono={false}>{launchpadText(info.launchpad)}</Stat>}
      </StatGrid>
      {(info.mintAuthority === null || info.freezeAuthority === null) && (
        <p className="text-[13px] leading-relaxed text-ink-500">
          “None reported” means CoinGecko returned no authority address. It is not a guarantee that no authority exists.
        </p>
      )}

      <Distribution d={info.holders.distribution} />

      <StatGrid>
        <Stat label="Categories" mono={false}>{info.categories && info.categories.length ? info.categories.join(", ") : DASH}</Stat>
        {/* Plain text on purpose: links from token metadata are not opened from here. */}
        <Stat label="Websites" mono={false}>
          {info.websites && info.websites.length ? info.websites.map((w) => <span key={w} className="block break-all">{w}</span>) : DASH}
        </Stat>
        <Stat label="Twitter" mono={false}>{info.twitterHandle ? `@${info.twitterHandle.replace(/^@/, "")}` : DASH}</Stat>
      </StatGrid>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Top holders                                                      */
/* ------------------------------------------------------------------ */

export function HoldersBlock({ holders, chart, retryHref }: { holders: AnalyzeResult<HolderSet>; chart: AnalyzeResult<HolderSeries>; retryHref: string }) {
  return (
    <Section id="holders" label="Holders" title="Top holders">
      {!holders.ok ? (
        <BlockError error={holders} retryHref={retryHref} />
      ) : (
        <>
          <StatusLine meta={holders.meta} skipped={holders.data.skipped} />
          {holders.data.lastUpdatedAt && <p className="text-[14px] text-ink-500">Holder list updated {fmtDateString(holders.data.lastUpdatedAt)}.</p>}
          {holders.data.holders.length === 0 ? (
            <BlockEmpty title="No holders returned" />
          ) : (
            <HoldersTable rows={holders.data.holders.slice(0, 10)} />
          )}
        </>
      )}
      <HoldersSparkline chart={chart} />
    </Section>
  );
}

function HoldersTable({ rows }: { rows: HolderSet["holders"] }) {
  const th = "px-2.5 py-2 text-left label-caps text-ink-500 font-medium whitespace-nowrap";
  const td = "px-2.5 py-2.5 whitespace-nowrap";
  const num = `${td} text-right font-mono text-[14px] tabular-nums text-ink-100`;
  return (
    <div className="overflow-x-auto border-y border-graphite-800">
      <table className="w-full border-collapse text-[14px]">
        <caption className="sr-only">Top 10 holders</caption>
        <thead className="border-b border-graphite-800">
          <tr>
            <th scope="col" className={`${th} text-right`}>#</th>
            <th scope="col" className={th}>Address</th>
            <th scope="col" className={th}>Label</th>
            <th scope="col" className={`${th} text-right`}>Share</th>
            <th scope="col" className={`${th} text-right`}>Value (USD)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-graphite-800">
          {rows.map((h, i) => (
            <tr key={`${h.address}-${i}`}>
              <td className={`${num} text-ink-500`}>{h.rank === null ? DASH : fmtInt(h.rank)}</td>
              <td className={td}><Address value={h.address} /></td>
              <td className={`${td} max-w-[14rem] truncate text-ink-300`} title={h.label ?? undefined}>{h.label ?? DASH}</td>
              <td className={num}>{fmtPct(h.percentage)}</td>
              <td className={num}>{fmtUsdCompact(h.valueUsd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HoldersSparkline({ chart }: { chart: AnalyzeResult<HolderSeries> }) {
  const pts = chart.ok ? chart.data.points.map((p) => ({ t: p.t, v: p.count })) : [];
  if (!chart.ok || pts.length < 2) {
    return <p className="text-[14px] text-ink-500">Holder count history is not available for this token{chart.ok ? "" : ` (${chart.message.replace(/\.$/, "")})`}.</p>;
  }
  const counts = pts.map((p) => p.v);
  const min = Math.min(...counts), max = Math.max(...counts);
  const first = pts[0]!, last = pts.at(-1)!;
  return (
    <div className="flex flex-col gap-3">
      <p className="label-caps text-ink-500">Holder count, last 30 days</p>
      <StatusLine meta={chart.meta} skipped={chart.data.skipped} />
      <LineChart
        compact
        height={60}
        points={pts}
        ariaLabel={`Holder count from ${fmtInt(first.v)} on ${fmtAxisTime(first.t, false)} to ${fmtInt(last.v)} on ${fmtAxisTime(last.t, false)}, ranging from ${fmtInt(min)} to ${fmtInt(max)}.`}
        topLabel={fmtNumCompact(max)}
        bottomLabel={fmtNumCompact(min)}
        startLabel={fmtAxisTime(first.t, false)}
        endLabel={fmtAxisTime(last.t, false)}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Main pool snapshot                                               */
/* ------------------------------------------------------------------ */

export function PoolBlock({ result, retryHref }: { result: AnalyzeResult<MainPool>; retryHref: string }) {
  return (
    <Section id="pool" label="Liquidity" title="Main pool snapshot">
      {!result.ok ? (
        <BlockError error={result} retryHref={retryHref} />
      ) : (
        <>
          <StatusLine meta={result.meta} skipped={result.data.skipped} />
          {!result.data.pool ? (
            <BlockEmpty title="No pool where this token is the base asset was found">
              {result.data.asBase > 0
                ? `This token is the base asset in ${result.data.asBase} of the ${result.data.poolCount} pools returned, but none of them reports a liquidity value.`
                : result.data.asQuote > 0
                  ? `In the ${result.data.poolCount} pools returned, this token only appears as the quote asset.`
                  : `CoinGecko returned ${result.data.poolCount} ${result.data.poolCount === 1 ? "pool" : "pools"} for this token.`}
            </BlockEmpty>
          ) : (
            <>
              <p className="text-[14px] text-ink-500">
                The main pool is the one with the highest reported liquidity among the {result.data.asBase} pools (of {result.data.poolCount} returned) where this token is the base asset.
              </p>
              <PoolStats pool={result.data.pool} />
            </>
          )}
        </>
      )}
    </Section>
  );
}

function PoolStats({ pool: p }: { pool: NonNullable<MainPool["pool"]> }) {
  return (
    <StatGrid>
      <Stat label="Pool" mono={false}>{p.name ?? DASH}</Stat>
      <Stat label="DEX" mono={false}>{p.dexId ?? DASH}</Stat>
      <Stat label="Pool address"><Address value={p.poolAddress} /></Stat>
      <Stat label="Liquidity">{fmtUsdCompact(p.liquidityUsd)}</Stat>
      <Stat label="Volume 24h">{fmtUsdCompact(p.volumeUsd.h24)}</Stat>
      <Stat label="Buys / Sells 24h">{fmtInt(p.tx24.buys)} / {fmtInt(p.tx24.sells)}</Stat>
      <Stat label="Change 1h">{fmtChange(p.change.h1).text}</Stat>
      <Stat label="Change 24h">{fmtChange(p.change.h24).text}</Stat>
      <Stat label="Pool age">{fmtAge(p.ageHours)}</Stat>
    </StatGrid>
  );
}
