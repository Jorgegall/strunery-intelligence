import type { DataSourceStatus } from "@/lib/env";

export function ConnectionStatus({ status }: { status: DataSourceStatus }) {
  const { configured, plan } = status;

  return (
    <div className="flex items-start gap-4">
      <span
        aria-hidden
        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
          configured ? "bg-caution" : "bg-graphite-600"
        }`}
      />
      <div>
        <p className="text-sm text-ink-100">
          CoinGecko —{" "}
          {configured ? "API key configured" : "Not configured"}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-ink-500">
          {configured
            ? `A ${plan} plan key was found on the server. No market data is requested yet; the connection will be verified once data features are enabled.`
            : "No API key found. Add COINGECKO_API_KEY to .env.local and restart the app."}
        </p>
      </div>
    </div>
  );
}
