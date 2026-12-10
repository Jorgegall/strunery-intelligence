import Link from "next/link";
import { DURATIONS, discoverHref, hasActiveFilters, type DiscoverParams, type View } from "@/lib/discover-filters";

const VIEW_LABELS: Record<View, string> = { trending: "Trending", new: "New pools", top: "Top by volume" };

export function ViewTabs({ params }: { params: DiscoverParams }) {
  return (
    <nav aria-label="Pool views" className="flex flex-wrap gap-x-8 gap-y-2 border-b border-graphite-800">
      {(Object.keys(VIEW_LABELS) as View[]).map((v) => {
        const active = v === params.view;
        return (
          <Link
            key={v}
            href={discoverHref(params, { view: v, page: 1 })}
            aria-current={active ? "page" : undefined}
            className={`-mb-px border-b py-3 text-[15px] transition-colors ${
              active ? "border-accent text-ink-100" : "border-transparent text-ink-500 hover:text-ink-300"
            }`}
          >
            {VIEW_LABELS[v]}
          </Link>
        );
      })}
    </nav>
  );
}

export function DurationPills({ params }: { params: DiscoverParams }) {
  if (params.view !== "trending") return null;
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Trending window">
      <span className="label-caps mr-2 text-ink-500">Window</span>
      {DURATIONS.map((d) => {
        const active = d === params.duration;
        return (
          <Link
            key={d}
            href={discoverHref(params, { duration: d, page: 1 })}
            aria-current={active ? "true" : undefined}
            className={`tap rounded-full border px-3 py-0.5 font-mono text-[13.5px] transition-colors ${
              active ? "border-accent text-accent" : "border-graphite-700 text-ink-500 hover:text-ink-300"
            }`}
          >
            {d}
          </Link>
        );
      })}
    </div>
  );
}

const selectCls =
  "rounded border border-graphite-700 bg-graphite-900 px-2 py-1.5 text-[14px] text-ink-100 focus:border-accent";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="label-caps text-ink-500">{label}</span>
      {children}
    </label>
  );
}

/** Plain GET form: works without client JavaScript. Submitting resets to page 1. */
export function FilterBar({ params }: { params: DiscoverParams }) {
  return (
    <form method="get" action="/discover" className="flex flex-wrap items-end gap-4" aria-label="Filters">
      <input type="hidden" name="view" value={params.view} />
      {params.view === "trending" && <input type="hidden" name="duration" value={params.duration} />}
      {params.sort && (
        <>
          <input type="hidden" name="sort" value={params.sort} />
          <input type="hidden" name="dir" value={params.dir} />
        </>
      )}
      <Field label="Search">
        <input
          type="search"
          name="q"
          defaultValue={params.q}
          placeholder="Name, symbol or address"
          maxLength={100}
          className={`${selectCls} w-56 placeholder:text-ink-500`}
        />
      </Field>
      <Field label="Min liquidity">
        <select name="minLiq" defaultValue={params.minLiq} className={selectCls}>
          <option value="any">Any</option>
          <option value="10000">$10K+</option>
          <option value="50000">$50K+</option>
          <option value="100000">$100K+</option>
        </select>
      </Field>
      <Field label="Min volume 24h">
        <select name="minVol" defaultValue={params.minVol} className={selectCls}>
          <option value="any">Any</option>
          <option value="10000">$10K+</option>
          <option value="100000">$100K+</option>
          <option value="1000000">$1M+</option>
        </select>
      </Field>
      <Field label="Max age">
        <select name="maxAge" defaultValue={params.maxAge} className={selectCls}>
          <option value="any">Any</option>
          <option value="24h">24 hours</option>
          <option value="7d">7 days</option>
        </select>
      </Field>
      <button
        type="submit"
        className="tap rounded border border-accent px-4 py-1.5 text-[14px] text-accent transition-colors hover:bg-accent hover:text-graphite-950"
      >
        Apply
      </button>
      {hasActiveFilters(params) && (
        <Link href={discoverHref(params, { minLiq: "any", minVol: "any", maxAge: "any", q: "", page: 1 })} className="tap py-1.5 text-[14px] text-ink-500 underline-offset-4 hover:text-ink-300 hover:underline">
          Clear filters
        </Link>
      )}
    </form>
  );
}

export function Pagination({ params, hasNext }: { params: DiscoverParams; hasNext: boolean }) {
  const prev = params.page > 1;
  const linkCls = "tap rounded border border-graphite-700 px-3 py-1 text-[14px] text-ink-300 transition-colors hover:border-accent hover:text-accent";
  const offCls = "tap rounded border border-graphite-800 px-3 py-1 text-[14px] text-ink-500 opacity-60";
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center gap-4">
      {prev ? <Link href={discoverHref(params, { page: params.page - 1 })} className={linkCls}>← Previous</Link> : <span aria-disabled className={offCls}>← Previous</span>}
      <span className="font-mono text-[13.5px] text-ink-500">Page {params.page}</span>
      {hasNext ? <Link href={discoverHref(params, { page: params.page + 1 })} className={linkCls}>Next →</Link> : <span aria-disabled className={offCls}>Next →</span>}
    </nav>
  );
}
