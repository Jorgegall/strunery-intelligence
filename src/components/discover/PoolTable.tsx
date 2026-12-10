import Link from "next/link";
import { discoverHref, nextSort, type DiscoverParams, type SortKey } from "@/lib/discover-filters";
import type { DiscoverPool } from "@/lib/discover-normalize";
import { DASH, fmtAge, fmtChange, fmtInt, fmtPrice, fmtUsdCompact, shortAddress } from "@/lib/format";
import { CopyButton } from "./CopyButton";

export const THIN_LIQUIDITY_USD = 10_000;
const NEW_POOL_HOURS = 24;

// Headers may wrap onto two lines so all nine columns fit at ~1366px windows.
const th = "px-2.5 py-2.5 text-left align-bottom label-caps tracking-[0.12em] text-ink-500 font-medium leading-snug";
const thNum = `${th} text-right`;
const td = "px-2.5 py-3 align-top whitespace-nowrap";
const tdNum = `${td} text-right font-mono text-[14px] tabular-nums text-ink-100`;

// Visible focus inside the sticky cell: inset outline so the scroll container cannot clip it.
const linkCls = "underline-offset-4 decoration-graphite-700 hover:text-accent hover:underline focus-visible:text-accent focus-visible:underline focus-visible:outline-offset-[-1px]";

/** Sortable column header: a link that cycles descending → ascending → default order. */
function SortHeader({ label, sortKey, params, title }: { label: string; sortKey: SortKey; params: DiscoverParams; title?: string }) {
  const active = params.sort === sortKey;
  const ariaSort = active ? (params.dir === "asc" ? "ascending" : "descending") : undefined;
  const next = nextSort(params, sortKey);
  const action = next.sort === null ? "restore default order" : `sort ${next.dir === "asc" ? "ascending" : "descending"}`;
  return (
    <th scope="col" aria-sort={ariaSort} className={thNum}>
      <Link
        href={discoverHref(params, next)}
        title={`${title ?? label}: ${action}`}
        className={`tap inline-flex items-baseline justify-end gap-1 transition-colors hover:text-accent ${active ? "text-ink-100" : ""}`}
      >
        <span>{label}</span>
        <span aria-hidden className={`w-[1ch] font-sans ${active ? "text-accent" : ""}`}>
          {active ? (params.dir === "asc" ? "▲" : "▼") : ""}
        </span>
      </Link>
    </th>
  );
}

function Badge({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <span title={title} className="rounded border border-graphite-700 px-1.5 text-[11.5px] uppercase tracking-[0.12em] text-ink-300">
      {children}
    </span>
  );
}

function ChangeCell({ value }: { value: number | null }) {
  const c = fmtChange(value);
  return <td className={`${tdNum} ${c.direction === "none" ? "text-ink-500" : ""}`}>{c.text}</td>;
}

function TokenCell({ pool }: { pool: DiscoverPool }) {
  const { baseToken: t } = pool;
  const isNew = pool.ageHours !== null && pool.ageHours < NEW_POOL_HOURS;
  const thin = pool.liquidityUsd !== null && pool.liquidityUsd < THIN_LIQUIDITY_USD;
  const analyzeHref = t.address ? `/analyze/${t.address}` : null;
  return (
    <td className={`${td} sticky left-0 z-10 w-[13rem] max-w-[13rem] whitespace-normal bg-graphite-950 shadow-[1px_0_0_var(--color-graphite-800)]`}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {analyzeHref ? (
          <Link href={analyzeHref} title={`Analyze ${t.symbol ?? t.name ?? "token"}`} className={`font-medium text-ink-100 ${linkCls}`}>
            {t.symbol ?? DASH}
          </Link>
        ) : (
          <span className="font-medium text-ink-100">{t.symbol ?? DASH}</span>
        )}
        {pool.quoteSymbol && <span className="text-[13px] text-ink-500">/ {pool.quoteSymbol}</span>}
        {isNew && <Badge title={`Pool created less than ${NEW_POOL_HOURS} hours ago`}>New</Badge>}
        {thin && <Badge title={`Liquidity below $${THIN_LIQUIDITY_USD.toLocaleString("en-US")}`}>Thin liquidity</Badge>}
      </div>
      <div className="max-w-[12rem] truncate text-[13px] text-ink-300" title={t.name ?? undefined}>
        {analyzeHref && t.name ? (
          // Same target as the symbol link: skipped by keyboard and screen readers to avoid a duplicate stop.
          <Link href={analyzeHref} tabIndex={-1} aria-hidden className={linkCls}>{t.name}</Link>
        ) : (
          t.name ?? DASH
        )}
      </div>
      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-ink-500">
        <span>{pool.dexId ?? DASH}</span>
        {t.address && (
          <>
            <span aria-hidden>·</span>
            <span className="font-mono" title={t.address}>{shortAddress(t.address)}</span>
            <CopyButton value={t.address} />
          </>
        )}
      </div>
    </td>
  );
}

export function PoolTable({ pools, params }: { pools: DiscoverPool[]; params: DiscoverParams }) {
  return (
    <>
    {/* Visible hint wherever the nine columns may not fit (below 1280px windows). */}
    <p className="text-[13px] text-ink-500 xl:hidden">
      <span aria-hidden>↔ </span>Scroll sideways inside the table to see every column. The token column stays in place.
    </p>
    {/* Wider than the text column so all nine columns fit next to the sidebar; scrolls inside its own frame on narrow screens. */}
    <div className="discover-wide overflow-x-auto border-y border-graphite-800" tabIndex={0} role="region" aria-label="Pools table, scrolls horizontally">
      <table className="w-full border-collapse text-[14px]">
        <caption className="sr-only">Solana pools from CoinGecko</caption>
        <thead className="border-b border-graphite-800">
          <tr>
            <th scope="col" className={`${th} sticky left-0 z-10 bg-graphite-950`}>Token</th>
            <SortHeader label="Price (USD)" sortKey="price" params={params} />
            <SortHeader label="1h" sortKey="h1" params={params} title="1h change" />
            <SortHeader label="24h" sortKey="h24" params={params} title="24h change" />
            <SortHeader label="Liquidity" sortKey="liq" params={params} />
            <SortHeader label="Volume 24h" sortKey="vol" params={params} />
            <SortHeader label="FDV" sortKey="fdv" params={params} />
            <SortHeader label="Age" sortKey="age" params={params} />
            <SortHeader label="Buys / Sells 24h" sortKey="buys" params={params} title="Buys (24h)" />
          </tr>
        </thead>
        <tbody className="divide-y divide-graphite-800">
          {pools.map((p) => (
            <tr key={p.poolAddress}>
              <TokenCell pool={p} />
              <td className={tdNum}>{fmtPrice(p.priceUsd)}</td>
              <ChangeCell value={p.change.h1} />
              <ChangeCell value={p.change.h24} />
              <td className={tdNum}>{fmtUsdCompact(p.liquidityUsd)}</td>
              <td className={tdNum}>{fmtUsdCompact(p.volumeUsd.h24)}</td>
              <td className={tdNum}>{fmtUsdCompact(p.fdvUsd)}</td>
              <td className={tdNum} title={p.createdAt ?? undefined}>{fmtAge(p.ageHours)}</td>
              <td className={tdNum}>
                {fmtInt(p.tx24.buys)} <span className="text-ink-500">/</span> {fmtInt(p.tx24.sells)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}
