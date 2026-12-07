import type { DiscoverPool } from "@/lib/discover-normalize";
import { DASH, fmtAge, fmtChange, fmtInt, fmtPrice, fmtUsdCompact, shortAddress } from "@/lib/format";
import { CopyButton } from "./CopyButton";

export const THIN_LIQUIDITY_USD = 10_000;
const NEW_POOL_HOURS = 24;

const th = "px-3 py-2.5 text-left label-caps text-ink-500 whitespace-nowrap font-medium";
const thNum = `${th} text-right`;
const td = "px-3 py-3 align-top whitespace-nowrap";
const tdNum = `${td} text-right font-mono text-[14px] tabular-nums text-ink-100`;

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
  return (
    <td className={`${td} sticky left-0 z-10 bg-graphite-950 shadow-[1px_0_0_var(--color-graphite-800)]`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-ink-100">{t.symbol ?? DASH}</span>
        {pool.quoteSymbol && <span className="text-[13.5px] text-ink-500">/ {pool.quoteSymbol}</span>}
        {isNew && <Badge title={`Pool created less than ${NEW_POOL_HOURS} hours ago`}>New</Badge>}
        {thin && <Badge title={`Liquidity below $${THIN_LIQUIDITY_USD.toLocaleString("en-US")}`}>Thin liquidity</Badge>}
      </div>
      <div className="max-w-[16rem] truncate text-[13.5px] text-ink-300" title={t.name ?? undefined}>
        {t.name ?? DASH}
      </div>
      <div className="mt-0.5 flex items-center gap-2 text-[13px] text-ink-500">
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

export function PoolTable({ pools }: { pools: DiscoverPool[] }) {
  return (
    <div className="overflow-x-auto border-y border-graphite-800">
      <table className="w-full border-collapse text-[15px]">
        <caption className="sr-only">Solana pools from CoinGecko</caption>
        <thead className="border-b border-graphite-800">
          <tr>
            <th scope="col" className={`${th} sticky left-0 z-10 bg-graphite-950`}>Token</th>
            <th scope="col" className={thNum}>Price (USD)</th>
            <th scope="col" className={thNum}>1h</th>
            <th scope="col" className={thNum}>24h</th>
            <th scope="col" className={thNum}>Liquidity</th>
            <th scope="col" className={thNum}>Volume 24h</th>
            <th scope="col" className={thNum}>FDV</th>
            <th scope="col" className={thNum}>Age</th>
            <th scope="col" className={thNum}>Buys / Sells 24h</th>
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
  );
}
