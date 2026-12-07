// Skeleton shown while CoinGecko data is requested. Shows no numbers.
export default function DiscoverLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <p className="label-caps">01 — Discover</p>
      <h1 className="mt-5 text-3xl leading-tight font-medium text-ink-100 md:text-4xl">Find what deserves attention.</h1>
      <p className="mt-5 text-ink-500">Loading pools from CoinGecko…</p>

      <div className="mt-12 overflow-hidden border-y border-graphite-800">
        <div className="flex gap-6 border-b border-graphite-800 px-3 py-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-3 flex-1 animate-pulse rounded bg-graphite-800" />
          ))}
        </div>
        {Array.from({ length: 8 }, (_, r) => (
          <div key={r} className="flex items-center gap-6 border-b border-graphite-800 px-3 py-4 last:border-b-0">
            <div className="w-40 shrink-0 space-y-2">
              <div className="h-3.5 w-20 animate-pulse rounded bg-graphite-800" />
              <div className="h-3 w-32 animate-pulse rounded bg-graphite-900" />
            </div>
            {Array.from({ length: 5 }, (_, c) => (
              <div key={c} className="h-3.5 flex-1 animate-pulse rounded bg-graphite-900" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
