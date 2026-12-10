"use client"; // Error boundaries must be Client Components

// Fallback for unexpected errors. Expected CoinGecko failures are shown inline, per block.
export default function AnalyzeTokenError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <section role="alert" className="max-w-2xl">
      <p className="label-caps">02 — Analyze</p>
      <h1 className="mt-5 text-2xl font-medium text-ink-100">Something went wrong.</h1>
      <p className="mt-4 text-ink-300">
        This token page could not be displayed. No data is shown rather than incomplete data.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="tap mt-6 rounded border border-accent px-4 py-1.5 text-[14px] text-accent transition-colors hover:bg-accent hover:text-graphite-950"
      >
        Retry
      </button>
    </section>
  );
}
