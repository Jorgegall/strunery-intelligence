import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { DurationPills, FilterBar, Pagination, ViewTabs } from "@/components/discover/DiscoverControls";
import { ErrorPanel, Notice } from "@/components/discover/Panels";
import { PoolTable } from "@/components/discover/PoolTable";
import { StatusLine } from "@/components/discover/StatusLine";
import { getDiscover } from "@/lib/discover";
import { applyFilters, discoverHref, hasActiveFilters, parseDiscoverParams, sortPools } from "@/lib/discover-filters";

export const metadata: Metadata = { title: "Discover" };

/** Page size observed in the live probe for these endpoints. A full page suggests there is a next one. */
const PAGE_SIZE = 20;

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseDiscoverParams(await searchParams);
  const result = await getDiscover({ view: params.view, duration: params.duration, page: params.page });

  return (
    <>
      <PageHeader
        eyebrow="01 — Discover"
        title="Find what deserves attention."
        description="A market scanner for Solana pools: trending, newly created and top by volume, with live CoinGecko data. Numbers are shown as reported; anything missing stays blank."
      />

      <div className="mt-12 flex flex-col gap-6">
        <ViewTabs params={params} />
        <DurationPills params={params} />
        <FilterBar params={params} />
      </div>

      <div className="mt-10">
        {!result.ok ? (
          <ErrorPanel error={result} retryHref={discoverHref(params)} />
        ) : (
          <Results result={result} params={params} />
        )}
      </div>
    </>
  );
}

function Results({
  result,
  params,
}: {
  result: Extract<Awaited<ReturnType<typeof getDiscover>>, { ok: true }>;
  params: ReturnType<typeof parseDiscoverParams>;
}) {
  const { pools, skipped, meta } = result;
  // Filters first, then sorting, both on the pools of this page only.
  const shown = sortPools(applyFilters(pools, params), params.sort, params.dir);
  const rawCount = pools.length + skipped;
  const hasNext = rawCount >= PAGE_SIZE;
  const filtered = hasActiveFilters(params);
  const clearHref = discoverHref(params, { minLiq: "any", minVol: "any", maxAge: "any", q: "", page: 1 });

  return (
    <div className="flex flex-col gap-5">
      <StatusLine meta={meta} skipped={skipped} />

      {pools.length === 0 ? (
        <Notice title="No pools returned">
          CoinGecko returned no pools for this view and page.
          {params.page > 1 && (
            <>
              {" "}
              <Link href={discoverHref(params, { page: 1 })} className="text-accent underline-offset-4 hover:underline">Back to page 1</Link>
            </>
          )}
        </Notice>
      ) : (
        <>
          <p className="text-[14px] text-ink-500">
            Sorting and filters apply to the {pools.length} pools returned for this page.
            {filtered && ` Showing ${shown.length} that match.`}
          </p>
          {shown.length === 0 ? (
            <Notice title="No pools match the filters">
              None of the {pools.length} pools on this page meet the current filters. Pools with a missing value for an active filter are excluded.{" "}
              <Link href={clearHref} className="text-accent underline-offset-4 hover:underline">Clear filters</Link>
            </Notice>
          ) : (
            <PoolTable pools={shown} params={params} />
          )}
        </>
      )}

      <Pagination params={params} hasNext={hasNext} />
    </div>
  );
}
