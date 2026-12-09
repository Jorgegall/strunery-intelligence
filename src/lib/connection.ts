// Live CoinGecko connection check for the Overview page. Server only: the key never leaves this module,
// and the result carries fixed, safe messages instead of upstream text.
import "server-only";
import { CgError, getClient, type Plan } from "@/lib/coingecko/server";

export type ConnectionCheck =
  | { ok: true; plan: Plan; source: "live" | "cache" | "stale"; checkedAt: number }
  | { ok: false; reason: "config" | "auth" | "rate_limited" | "unreachable" | "unknown"; message: string };

const MESSAGES: Record<Exclude<ConnectionCheck, { ok: true }>["reason"], string> = {
  config: "No CoinGecko API key is configured on the server. Add COINGECKO_API_KEY to .env.local and restart the app.",
  auth: "CoinGecko rejected the configured API key.",
  rate_limited: "CoinGecko is rate limiting requests right now. Try again in a moment.",
  unreachable: "CoinGecko could not be reached (network error, timeout or server error).",
  unknown: "The connection check failed for an unknown reason.",
};

/** One cheap, cached (60s) authenticated request that the client already uses to detect the plan. */
export async function checkConnection(): Promise<ConnectionCheck> {
  try {
    const res = await getClient().get("/simple/price", { query: { ids: "bitcoin", vs_currencies: "usd" }, ttlMs: 60_000 });
    return { ok: true, plan: res.meta.plan, source: res.meta.source, checkedAt: res.meta.fetchedAt };
  } catch (e) {
    const kind = e instanceof CgError ? e.kind : "unknown";
    const reason =
      kind === "config" ? "config"
      : kind === "auth" || kind === "plan" ? "auth"
      : kind === "rate_limited" ? "rate_limited"
      : kind === "network" || kind === "timeout" || kind === "server" ? "unreachable"
      : "unknown";
    return { ok: false, reason, message: MESSAGES[reason] };
  }
}
