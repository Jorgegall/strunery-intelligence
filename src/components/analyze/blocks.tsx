import Link from "next/link";
import type { AnalyzeError } from "@/lib/analyze-normalize";
import { chartGeometry, type ChartPoint } from "@/lib/analyze-normalize";

/** A page section separated by a thin line (no heavy cards). */
export function Section({ id, label, title, children }: { id: string; label: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} className="border-t border-graphite-800 pt-10">
      <p className="label-caps">{label}</p>
      <h2 id={`${id}-title`} className="mt-3 text-xl font-medium text-ink-100">{title}</h2>
      <div className="mt-6 flex flex-col gap-6">{children}</div>
    </section>
  );
}

const ERROR_TITLES: Record<AnalyzeError["kind"], string> = {
  config: "CoinGecko is not configured",
  auth: "CoinGecko rejected the request",
  rate_limit: "Rate limit reached",
  network: "CoinGecko is unreachable",
  upstream: "CoinGecko returned an error",
  unknown: "This block could not be loaded",
  not_found: "Not found on CoinGecko",
  bad_address: "Invalid address",
};

/** Inline error for one block. The rest of the page keeps working. */
export function BlockError({ error, retryHref }: { error: AnalyzeError; retryHref?: string }) {
  return (
    <div role="alert" className="border-l-2 border-caution py-1 pl-4">
      <p className="text-[15px] text-ink-100">{ERROR_TITLES[error.kind]}</p>
      <p className="mt-1 text-[14px] leading-relaxed text-ink-300">{error.message}</p>
      {retryHref && error.kind !== "config" && error.kind !== "bad_address" && error.kind !== "not_found" && (
        <Link href={retryHref} className="tap mt-3 inline-block rounded border border-graphite-700 px-3 py-1 text-[14px] text-ink-300 hover:border-accent hover:text-accent">
          Try again
        </Link>
      )}
    </div>
  );
}

export function BlockEmpty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="py-1">
      <p className="text-[15px] text-ink-300">{title}</p>
      {children && <p className="mt-1 text-[14px] leading-relaxed text-ink-500">{children}</p>}
    </div>
  );
}

/** Label/value grid. Values use the mono face for numbers. */
export function StatGrid({ children }: { children: React.ReactNode }) {
  return <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">{children}</dl>;
}

export function Stat({ label, children, mono = true, hint }: { label: string; children: React.ReactNode; mono?: boolean; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="label-caps text-ink-500" title={hint}>{label}</dt>
      <dd className={`mt-1 break-words text-ink-100 ${mono ? "font-mono text-[15px] tabular-nums" : "text-[15px]"}`}>{children}</dd>
    </div>
  );
}

/**
 * Server-rendered line chart. Text lives outside the SVG so labels never shrink
 * below 13px when the SVG scales down on small screens.
 */
export function LineChart({
  points, ariaLabel, height = 200, topLabel, bottomLabel, startLabel, endLabel, compact = false,
}: {
  points: ChartPoint[];
  ariaLabel: string;
  height?: number;
  topLabel: string;
  bottomLabel: string;
  startLabel: string;
  endLabel: string;
  compact?: boolean;
}) {
  const W = 600;
  const g = chartGeometry(points, W, height, 4);
  if (!g.ok) return null;
  return (
    <figure className="m-0">
      <div className="flex gap-3">
        <div className="flex w-24 shrink-0 flex-col justify-between py-0.5 text-right font-mono text-[13px] text-ink-500 tabular-nums">
          <span>{topLabel}</span>
          <span>{bottomLabel}</span>
        </div>
        <svg
          role="img"
          aria-label={ariaLabel}
          viewBox={`0 0 ${W} ${height}`}
          preserveAspectRatio="none"
          className={`min-w-0 flex-1 ${compact ? "h-16" : "h-48 md:h-56"}`}
        >
          <line x1="0" x2={W} y1="4" y2="4" className="stroke-graphite-800" vectorEffect="non-scaling-stroke" strokeWidth="1" />
          <line x1="0" x2={W} y1={height - 4} y2={height - 4} className="stroke-graphite-800" vectorEffect="non-scaling-stroke" strokeWidth="1" />
          <path d={g.path} fill="none" className="stroke-accent" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <figcaption className="mt-2 flex justify-between gap-4 pl-[6.75rem] font-mono text-[13px] text-ink-500">
        <span>{startLabel}</span>
        <span className="text-right">{endLabel}</span>
      </figcaption>
    </figure>
  );
}

/** Horizontal bar on a 0–100 scale, neutral colour. */
export function ScoreBar({ label, value }: { label: string; value: number | null }) {
  const w = value === null ? 0 : Math.min(100, Math.max(0, value));
  return (
    <div className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-3">
      <span className="text-[14px] text-ink-300 capitalize">{label}</span>
      <span className="h-1.5 rounded-full bg-graphite-800" aria-hidden>
        <span className="block h-full rounded-full bg-ink-500" style={{ width: `${w}%` }} />
      </span>
      <span className="text-right font-mono text-[14px] text-ink-100 tabular-nums">{value === null ? "—" : value.toFixed(1).replace(/\.0$/, "")}</span>
    </div>
  );
}
