import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { HoldersBlock, PoolBlock, PriceChart, SecurityBlock, TokenHeader } from "@/components/analyze/sections";
import {
  getCandles, getHoldersChart, getMainPool, getTokenInfo, getTokenOverview, getTopHolders,
} from "@/lib/analyze";
import { BAD_ADDRESS_MESSAGE, NOT_FOUND_MESSAGE, normalizeAddress, parseTf, type ChartTf } from "@/lib/analyze-normalize";
import { shortAddress } from "@/lib/format";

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
  const [overview, info, mainPool, holders, holdersChart] = await Promise.all([
    getTokenOverview(address),
    getTokenInfo(address),
    getMainPool(address),
    getTopHolders(address),
    getHoldersChart(address),
  ]);

  if (!overview.ok && overview.kind === "not_found") {
    return (
      <StatePanel eyebrow="02 — Analyze" title="Token not found" description="CoinGecko has no token data for this address on Solana.">
        {NOT_FOUND_MESSAGE} The address <span className="font-mono text-ink-300">{shortAddress(address)}</span> may belong to a wallet, a pool or a token on another network.
      </StatePanel>
    );
  }

  // The chart depends on the main pool.
  const pool = mainPool.ok ? mainPool.data.pool : null;
  const candles = pool ? await getCandles(pool.poolAddress, tf) : null;

  return (
    <div className="flex flex-col gap-14">
      <TokenHeader address={address} result={overview} retryHref={selfHref} />
      <PriceChart tf={tf} tfHref={tfHref} mainPool={mainPool} candles={candles} retryHref={selfHref} />
      <SecurityBlock result={info} retryHref={selfHref} />
      <HoldersBlock holders={holders} chart={holdersChart} retryHref={selfHref} />
      <PoolBlock result={mainPool} retryHref={selfHref} />
      <p className="border-t border-graphite-800 pt-8 text-[14px] text-ink-500">
        <Link href="/analyze" className="text-accent underline-offset-4 hover:underline">Analyze another token</Link>
        {" · "}
        <Link href="/discover" className="text-accent underline-offset-4 hover:underline">Back to Discover</Link>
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
