// Pure parsing and normalization for the Discover page.
// No "server-only" import here so the node test runner can load it; the
// fetcher that talks to CoinGecko lives in src/lib/discover.ts.
import { z } from "zod";
import { CgError } from "./coingecko/errors";

/* ------------------------------------------------------------------ */
/* Zod schemas (lenient: unknown keys are stripped, numbers optional) */
/* ------------------------------------------------------------------ */

/** CoinGecko sends most numbers as strings; accept string, number or null. */
const NumLike = z.union([z.string(), z.number()]).nullish();

const Windowed = z
  .object({ m5: NumLike, m15: NumLike, m30: NumLike, h1: NumLike, h6: NumLike, h24: NumLike })
  .partial()
  .nullish();

const TxWindow = z
  .object({ buys: NumLike, sells: NumLike, buyers: NumLike, sellers: NumLike, unique_traders: NumLike })
  .partial()
  .nullish();

const RelRef = z
  .object({ data: z.object({ id: z.string(), type: z.string().nullish() }).nullish() })
  .nullish();

export const PoolItemSchema = z.object({
  id: z.string().nullish(),
  type: z.string().nullish(),
  attributes: z.object({
    address: z.string().min(1),
    name: z.string().nullish(),
    base_token_price_usd: NumLike,
    fdv_usd: NumLike,
    market_cap_usd: NumLike,
    reserve_in_usd: NumLike,
    pool_created_at: z.string().nullish(),
    price_change_percentage: Windowed,
    volume_usd: Windowed,
    transactions: z.object({ h24: TxWindow }).partial().nullish(),
  }),
  relationships: z
    .object({ base_token: RelRef, quote_token: RelRef, dex: RelRef })
    .partial()
    .nullish(),
});

const IncludedSchema = z.object({
  id: z.string(),
  type: z.string(),
  attributes: z
    .object({
      address: z.string().nullish(),
      name: z.string().nullish(),
      symbol: z.string().nullish(),
      image_url: z.string().nullish(),
    })
    .nullish(),
});

/** Envelope only. Items are validated one by one so a single bad row cannot sink the page. */
export const PoolListSchema = z.object({
  data: z.array(z.unknown()),
  included: z.array(z.unknown()).nullish(),
});

/* ------------------------------------------------------------------ */
/* Normalized type                                                     */
/* ------------------------------------------------------------------ */

export interface DiscoverPool {
  poolAddress: string;
  name: string | null;
  baseToken: { address: string | null; name: string | null; symbol: string | null; imageUrl: string | null };
  quoteSymbol: string | null;
  /** Raw JSON:API relationship ids (e.g. "solana_<address>"); present even when included[] is not requested. */
  baseTokenId: string | null;
  quoteTokenId: string | null;
  dexId: string | null;
  priceUsd: number | null;
  change: { m5: number | null; h1: number | null; h6: number | null; h24: number | null };
  liquidityUsd: number | null;
  volumeUsd: { h1: number | null; h6: number | null; h24: number | null };
  fdvUsd: number | null;
  /** CoinGecko often returns null here. Never substituted with FDV. */
  marketCapUsd: number | null;
  createdAt: string | null;
  ageHours: number | null;
  tx24: { buys: number | null; sells: number | null; buyers: number | null; sellers: number | null };
}

/** Defensive number parse: null/undefined/""/NaN/Infinity all become null. */
export function toNum(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "string" && v.trim() === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function ageHoursFrom(createdAt: string | null | undefined, now: number): number | null {
  if (!createdAt) return null;
  const t = Date.parse(createdAt);
  if (!Number.isFinite(t)) return null;
  return Math.max(0, (now - t) / 3_600_000);
}

type Included = z.infer<typeof IncludedSchema>;

function indexIncluded(included: unknown[] | null | undefined): Map<string, Included> {
  const map = new Map<string, Included>();
  for (const raw of included ?? []) {
    const r = IncludedSchema.safeParse(raw);
    if (r.success) map.set(`${r.data.type}:${r.data.id}`, r.data);
  }
  return map;
}

export function normalizePool(item: z.infer<typeof PoolItemSchema>, inc: Map<string, Included>, now: number): DiscoverPool {
  const a = item.attributes;
  const rel = item.relationships ?? {};
  const baseId = rel.base_token?.data?.id;
  const quoteId = rel.quote_token?.data?.id;
  const base = baseId ? inc.get(`token:${baseId}`)?.attributes : undefined;
  const quote = quoteId ? inc.get(`token:${quoteId}`)?.attributes : undefined;
  const pc = a.price_change_percentage ?? {};
  const vol = a.volume_usd ?? {};
  const tx = a.transactions?.h24 ?? {};

  return {
    poolAddress: a.address,
    name: a.name ?? null,
    baseToken: {
      address: base?.address ?? null,
      name: base?.name ?? null,
      symbol: base?.symbol ?? null,
      imageUrl: base?.image_url ?? null,
    },
    quoteSymbol: quote?.symbol ?? null,
    baseTokenId: baseId ?? null,
    quoteTokenId: quoteId ?? null,
    dexId: rel.dex?.data?.id ?? null,
    priceUsd: toNum(a.base_token_price_usd),
    change: { m5: toNum(pc.m5), h1: toNum(pc.h1), h6: toNum(pc.h6), h24: toNum(pc.h24) },
    liquidityUsd: toNum(a.reserve_in_usd),
    volumeUsd: { h1: toNum(vol.h1), h6: toNum(vol.h6), h24: toNum(vol.h24) },
    fdvUsd: toNum(a.fdv_usd),
    marketCapUsd: toNum(a.market_cap_usd),
    createdAt: a.pool_created_at ?? null,
    ageHours: ageHoursFrom(a.pool_created_at, now),
    tx24: { buys: toNum(tx.buys), sells: toNum(tx.sells), buyers: toNum(tx.buyers), sellers: toNum(tx.sellers) },
  };
}

export type ParsedPools = { ok: true; pools: DiscoverPool[]; skipped: number } | { ok: false };

/** Validate the envelope, then each item. Invalid items are skipped and counted. */
export function parsePoolList(body: unknown, now: number = Date.now()): ParsedPools {
  const env = PoolListSchema.safeParse(body);
  if (!env.success) return { ok: false };
  const inc = indexIncluded(env.data.included);
  const pools: DiscoverPool[] = [];
  let skipped = 0;
  for (const raw of env.data.data) {
    const r = PoolItemSchema.safeParse(raw);
    if (r.success) pools.push(normalizePool(r.data, inc, now));
    else skipped++;
  }
  return { ok: true, pools, skipped };
}

/* ------------------------------------------------------------------ */
/* Error mapping                                                       */
/* ------------------------------------------------------------------ */

export type DiscoverErrorKind = "config" | "auth" | "rate_limit" | "network" | "upstream" | "unknown";
export interface DiscoverError { ok: false; kind: DiscoverErrorKind; message: string }

const SAFE_MESSAGES: Record<DiscoverErrorKind, string> = {
  config: "The CoinGecko API key is not configured on the server. Set COINGECKO_API_KEY in .env.local and restart the app.",
  auth: "CoinGecko rejected the API key or this plan does not include the requested data (401/403).",
  rate_limit: "CoinGecko rate limit reached (429). Wait a moment and try again.",
  network: "CoinGecko could not be reached (network error or timeout). Try again shortly.",
  upstream: "CoinGecko returned an error or data in an unexpected format. Try again shortly.",
  unknown: "Something went wrong while loading market data.",
};

/** Map any thrown value to a typed, UI-safe error. Never echoes upstream bodies, headers or keys. */
export function mapError(e: unknown): DiscoverError {
  let kind: DiscoverErrorKind = "unknown";
  if (e instanceof CgError) {
    if (e.kind === "config") kind = "config";
    else if (e.kind === "auth" || e.kind === "plan" || e.status === 401 || e.status === 403) kind = "auth";
    else if (e.kind === "rate_limited" || e.status === 429) kind = "rate_limit";
    else if (e.kind === "network" || e.kind === "timeout") kind = "network";
    else if (e.kind === "server" || e.kind === "not_found" || e.kind === "bad_request") kind = "upstream";
  }
  return { ok: false, kind, message: SAFE_MESSAGES[kind] };
}

export function upstreamFormatError(): DiscoverError {
  return { ok: false, kind: "upstream", message: SAFE_MESSAGES.upstream };
}
