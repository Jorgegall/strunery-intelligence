import Link from "next/link";
import type { DiscoverError } from "@/lib/discover-normalize";

const TITLES: Record<DiscoverError["kind"], string> = {
  config: "CoinGecko is not configured",
  auth: "CoinGecko rejected the request",
  rate_limit: "Rate limit reached",
  network: "CoinGecko is unreachable",
  upstream: "CoinGecko returned an error",
  unknown: "Market data could not be loaded",
};

/** Inline panel for the typed errors returned by getDiscover. No data is shown. */
export function ErrorPanel({ error, retryHref }: { error: DiscoverError; retryHref: string }) {
  return (
    <section role="alert" className="max-w-2xl border-l-2 border-caution py-2 pl-5">
      <p className="text-ink-100">{TITLES[error.kind]}</p>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-300">{error.message}</p>
      {error.kind === "config" && (
        <p className="mt-2 text-[14px] leading-relaxed text-ink-500">
          The key is read on the server only; do not give it a <code className="font-mono">NEXT_PUBLIC_</code> prefix.
        </p>
      )}
      {error.kind !== "config" && (
        <Link href={retryHref} className="tap mt-4 inline-block rounded border border-graphite-700 px-3 py-1 text-[14px] text-ink-300 hover:border-accent hover:text-accent">
          Try again
        </Link>
      )}
    </section>
  );
}

export function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="max-w-2xl border-t border-graphite-800 pt-8">
      <p className="text-ink-100">{title}</p>
      <div className="mt-2 text-[15px] leading-relaxed text-ink-500">{children}</div>
    </section>
  );
}
