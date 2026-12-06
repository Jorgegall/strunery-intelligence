import Link from "next/link";
import { ConnectionStatus } from "@/components/ConnectionStatus";
import { getDataSourceStatus } from "@/lib/env";
import { NAV_ITEMS } from "@/lib/navigation";

// Read environment at request time so the status reflects the current config.
export const dynamic = "force-dynamic";

export default function OverviewPage() {
  const status = getDataSourceStatus();
  const features = NAV_ITEMS.filter((item) => item.href !== "/");

  return (
    <div>
      <header className="max-w-2xl">
        <p className="text-xs tracking-[0.24em] text-ink-500 uppercase">
          Overview
        </p>
        <h1 className="mt-5 text-2xl font-medium tracking-[0.28em] text-ink-100 md:text-3xl">
          STRUNERY INTELLIGENCE
        </h1>
        <p className="mt-4 font-display text-2xl text-accent md:text-3xl">
          Discover. Analyze. Decide.
        </p>
        <p className="mt-8 text-base leading-relaxed text-ink-300">
          A calm workspace for crypto market research. Find what deserves
          attention, study it with care, and keep a clear record of the
          decisions you make, so that each one can be reviewed later.
        </p>
      </header>

      <section className="mt-20 max-w-2xl">
        <h2 className="text-xs tracking-[0.24em] text-ink-500 uppercase">
          Data connection
        </h2>
        <div className="mt-6">
          <ConnectionStatus status={status} />
        </div>
      </section>

      <section className="mt-20">
        <h2 className="text-xs tracking-[0.24em] text-ink-500 uppercase">
          Workspace
        </h2>
        <ul className="mt-6 divide-y divide-graphite-800 border-y border-graphite-800">
          {features.map((item, index) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="group flex items-baseline gap-6 py-7 transition-colors"
              >
                <span className="w-6 text-xs text-ink-500 tabular-nums">
                  0{index + 1}
                </span>
                <span className="flex-1">
                  <span className="block font-display text-2xl text-ink-100 transition-colors group-hover:text-accent">
                    {item.label}
                  </span>
                  <span className="mt-1 block text-sm text-ink-500">
                    {item.description}
                  </span>
                </span>
                <span
                  aria-hidden
                  className="text-ink-500 transition-all group-hover:translate-x-1 group-hover:text-accent"
                >
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
