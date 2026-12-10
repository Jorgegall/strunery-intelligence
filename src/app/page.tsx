import Link from "next/link";
import { Suspense } from "react";
import { Attribution } from "@/components/Attribution";
import { ConnectionStatus, ConnectionStatusSkeleton } from "@/components/ConnectionStatus";
import { DecisionLogCount } from "@/components/overview/DecisionLogCount";
import { checkConnection } from "@/lib/connection";

// The connection check runs at request time.
export const dynamic = "force-dynamic";

const MODULES = [
  { n: "01", title: "Discover", href: "/discover", cta: "Open Discover", text: "Trending, new and top Solana pools from CoinGecko, with filters and sorting, to find what deserves a closer look." },
  { n: "02", title: "Analyze", href: "/analyze", cta: "Analyze a token", text: "One token in depth: price chart, security, holders, main pool and explainable risk indicators with their thresholds." },
  { n: "03", title: "Decide", href: "/decision-log", cta: "Open the Decision Log", text: "An explainable signal (BUY WATCHLIST, WATCH or AVOID) on each analyzed token, and a log of the decisions you record." },
] as const;

async function LiveConnection() {
  return <ConnectionStatus check={await checkConnection()} />;
}

export default function OverviewPage() {
  return (
    <div>
      <header className="max-w-2xl">
        <p className="label-caps">Overview</p>
        <h1 className="mt-5 text-2xl font-medium tracking-[0.12em] text-ink-100 md:text-3xl">STRUNERY INTELLIGENCE</h1>
        <p className="mt-4 text-[22px] font-normal tracking-[0.03em] text-accent-light md:text-2xl">Discover. Analyze. Decide.</p>
        <p className="mt-8 text-ink-300">
          A read-only research workspace for Solana tokens, built on CoinGecko data. No custody, no signing, no trades.
          Signals and risk indicators are research aids, not investment advice.
        </p>
      </header>

      <section className="mt-16" aria-labelledby="modules-title">
        <h2 id="modules-title" className="label-caps">Modules</h2>
        <ul className="mt-6 grid gap-px border border-graphite-800 bg-graphite-800 md:grid-cols-3">
          {MODULES.map((m) => (
            <li key={m.href} className="flex flex-col bg-graphite-950 p-6">
              <span className="font-mono text-[13.5px] text-accent tabular-nums">{m.n}</span>
              <h3 className="mt-3 text-xl text-ink-100">{m.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-500">{m.text}</p>
              {m.title === "Decide" && (
                <p className="mt-4 text-sm text-ink-300"><DecisionLogCount /></p>
              )}
              <Link href={m.href} className="group tap mt-5 inline-flex items-center gap-2 text-sm text-accent underline-offset-4 hover:underline">
                {m.cta}
                <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16 max-w-2xl" aria-labelledby="connection-title">
        <h2 id="connection-title" className="label-caps">Data connection</h2>
        <div className="mt-6">
          <Suspense fallback={<ConnectionStatusSkeleton />}>
            <LiveConnection />
          </Suspense>
          <Attribution className="mt-4" />
        </div>
      </section>
    </div>
  );
}
