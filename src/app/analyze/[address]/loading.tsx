// Skeleton for every Analyze section while CoinGecko data is requested. Shows no numbers.
function Bar({ w, h = "h-3.5" }: { w: string; h?: string }) {
  return <div className={`${h} ${w} animate-pulse rounded bg-graphite-800`} />;
}

function SectionSkeleton({ children }: { children: React.ReactNode }) {
  return (
    <section className="border-t border-graphite-800 pt-10">
      <Bar w="w-24" h="h-3" />
      <div className="mt-4"><Bar w="w-48" h="h-5" /></div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Grid() {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="space-y-2"><Bar w="w-20" h="h-3" /><Bar w="w-28" /></div>
      ))}
    </div>
  );
}

export default function AnalyzeTokenLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-14">
      <p className="sr-only" role="status">Loading token data from CoinGecko…</p>
      <header className="flex flex-col gap-6">
        <p className="label-caps">02 — Analyze</p>
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 animate-pulse rounded-full bg-graphite-800" />
          <div className="space-y-2"><Bar w="w-48" h="h-6" /><Bar w="w-32" h="h-3" /></div>
        </div>
        <Grid />
      </header>
      <SectionSkeleton>
        <p className="text-[14px] text-ink-500">Computing risk indicators and the research signal…</p>
      </SectionSkeleton>
      <SectionSkeleton><div className="h-48 animate-pulse rounded bg-graphite-900 md:h-56" /></SectionSkeleton>
      <SectionSkeleton><Grid /></SectionSkeleton>
      <SectionSkeleton>
        <div className="space-y-3">{Array.from({ length: 6 }, (_, i) => <Bar key={i} w="w-full" />)}</div>
      </SectionSkeleton>
      <SectionSkeleton><Grid /></SectionSkeleton>
    </div>
  );
}
