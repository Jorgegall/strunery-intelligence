import { CgError } from "./errors";

export type Plan = "demo" | "pro";
export type PlanMode = Plan | "auto";

// Hosts and header names as documented at docs.coingecko.com (Demo vs Pro specs).
export const HOSTS: Record<Plan, { baseUrl: string; header: string }> = {
  pro: { baseUrl: "https://pro-api.coingecko.com/api/v3", header: "x-cg-pro-api-key" },
  demo: { baseUrl: "https://api.coingecko.com/api/v3", header: "x-cg-demo-api-key" },
};

export interface CgConfig {
  apiKey: string;
  planMode: PlanMode;
  /** Test-only escape hatch (mock server). Never set in production. */
  baseUrlOverride?: string;
  rpm?: number;
  timeoutMs: number;
  maxRetries: number;
  debug: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env, over: Partial<CgConfig> = {}): CgConfig {
  // Hard guard: a NEXT_PUBLIC_ var is inlined into the browser bundle.
  const leaky = Object.keys(env).find((k) => k.startsWith("NEXT_PUBLIC_") && /coingecko|gecko|cg_/i.test(k) && /key|secret|token/i.test(k));
  if (leaky) {
    throw new CgError("config", `Refusing to start: ${leaky} would be exposed to the browser. Rename it without the NEXT_PUBLIC_ prefix.`);
  }
  const varName = env.COINGECKO_API_KEY_VAR?.trim() || "COINGECKO_API_KEY";
  const apiKey = (over.apiKey ?? env[varName])?.trim();
  if (!apiKey) throw new CgError("config", `${varName} is not set. Add it to .env.local (server-side only).`);
  if (/\s/.test(apiKey) || apiKey.length < 10) throw new CgError("config", `${varName} looks malformed (whitespace or too short).`);

  const mode = (env.COINGECKO_PLAN ?? env.COINGECKO_API_PLAN ?? "auto").toLowerCase();
  if (!["auto", "demo", "pro"].includes(mode)) throw new CgError("config", "COINGECKO_PLAN (or COINGECKO_API_PLAN) must be auto, demo or pro.");
  const rpmEnv = env.COINGECKO_RPM ? Number(env.COINGECKO_RPM) : undefined;
  return {
    apiKey,
    planMode: mode as PlanMode,
    rpm: rpmEnv && rpmEnv > 0 ? rpmEnv : undefined,
    timeoutMs: 15_000,
    maxRetries: 3,
    debug: env.COINGECKO_DEBUG === "1",
    ...over,
  };
}

/** Conservative defaults. Docs and third-party pages disagree on Demo limits, so we start low and calibrate from /key. */
export const DEFAULT_RPM: Record<Plan, number> = { demo: 30, pro: 200 };
