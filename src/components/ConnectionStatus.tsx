import { Attribution } from "@/components/Attribution";
import type { ConnectionCheck } from "@/lib/connection";
import { fmtUtc } from "@/lib/format";

/** Result of a live CoinGecko check. Shows safe, fixed messages only; never the key or upstream text. */
export function ConnectionStatus({ check }: { check: ConnectionCheck }) {
  return (
    <div className="flex items-start gap-4" role="status">
      <span aria-hidden className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${check.ok ? "bg-accent" : "bg-caution"}`} />
      <div>
        <p className="text-sm text-ink-100">
          CoinGecko — {check.ok ? <>Connected ({check.plan === "pro" ? "Pro" : "Demo"} host)</> : <span className="text-caution">Not connected</span>}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-ink-500">
          {check.ok
            ? `Checked ${check.source === "live" ? "just now" : check.source === "cache" ? "within the last minute (cached)" : "earlier; CoinGecko is currently unreachable (stale)"} at ${fmtUtc(check.checkedAt)}. The API key stays on the server and never reaches the browser.`
            : check.message}
        </p>
        {check.ok && <Attribution compact className="mt-1" />}
      </div>
    </div>
  );
}

export function ConnectionStatusSkeleton() {
  return (
    <div className="flex items-start gap-4" aria-busy="true">
      <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-graphite-700" />
      <p role="status" className="text-sm text-ink-500">Checking the CoinGecko connection…</p>
    </div>
  );
}
