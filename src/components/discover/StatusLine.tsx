import { Attribution } from "@/components/Attribution";
import type { CgMeta } from "@/lib/coingecko/client";
import { fmtDuration, fmtUtc } from "@/lib/format";

/** Always states whether the data on screen is live, cached or stale, with the CoinGecko attribution. */
export function StatusLine({ meta, skipped = 0 }: { meta: CgMeta; skipped?: number }) {
  const { source, ageMs, fetchedAt } = meta;
  const label =
    source === "live" ? "Live"
    : source === "cache" ? `Cached (${fmtDuration(ageMs)} old)`
    : `Stale: CoinGecko was unreachable, showing data from ${fmtDuration(ageMs)} ago`;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px]" role="status">
      <span className="flex items-center gap-2">
        <span
          aria-hidden
          className={`h-1.5 w-1.5 rounded-full ${source === "live" ? "bg-accent" : source === "cache" ? "bg-ink-500" : "bg-caution"}`}
        />
        <span className={source === "stale" ? "text-caution" : "text-ink-300"}>{label}</span>
      </span>
      <span className="font-mono text-[13.5px] text-ink-500">Fetched {fmtUtc(fetchedAt)}</span>
      <Attribution compact />
      {skipped > 0 && (
        <span className="text-ink-500">
          {skipped} {skipped === 1 ? "row" : "rows"} skipped because of unexpected data
        </span>
      )}
    </div>
  );
}
