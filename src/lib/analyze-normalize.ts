// Pure parsing and normalization for the Analyze token page.
// No "server-only" import so the node test runner can load it; the fetchers live in src/lib/analyze.ts.
import { z } from "zod";
import type { CgMeta } from "./coingecko/client";
import { CgError } from "./coingecko/errors";
import { isSolanaAddress } from "./coingecko/address";
import { mapError, toNum, type DiscoverErrorKind, type DiscoverPool } from "./discover-normalize";

/* ------------------------------------------------------------------ */
/* Lenient field schemas: a wrong type on one field becomes null       */
/* instead of failing the whole block.                                 */
/* ------------------------------------------------------------------ */

const Str = z.string().nullish().catch(null);
const NumLike = z.union([z.string(), z.number()]).nullish().catch(null);
const Bool = z.boolean().nullish().catch(null);
const StrArr = z.array(z.string()).nullish().catch(null);

const Launchpad = z
  .object({ completed: Bool, completed_at: Str, graduation_percentage: NumLike })
  .nullish()
  .catch(null);

export interface LaunchpadDetails {
  completed: boolean | null;
  completedAt: string | null;
  graduationPercentage: number | null;
}

function normLaunchpad(l: z.infer<typeof Launchpad>): LaunchpadDetails | null {
  if (!l) return null;
  const out = { completed: l.completed ?? null, completedAt: l.completed_at ?? null, graduationPercentage: toNum(l.graduation_percentage) };
  return out.completed === null && out.completedAt === null && out.graduationPercentage === null ? null : out;
}

/* ------------------------------------------------------------------ */
/* Token data (/tokens/{address})                                      */
/* ------------------------------------------------------------------ */

const TokenSchema = z.object({
  data: z.object({
    attributes: z.object({
      address: z.string().min(1),
      name: Str,
      symbol: Str,
      decimals: NumLike,
      image_url: Str,
      price_usd: NumLike,
      fdv_usd: NumLike,
      market_cap_usd: NumLike,
      total_supply: NumLike,
      normalized_total_supply: NumLike,
      total_reserve_in_usd: NumLike,
      volume_usd: z.object({ h24: NumLike }).partial().nullish().catch(null),
      launchpad_details: Launchpad,
    }),
  }),
});

export interface TokenOverview {
  address: string;
  name: string | null;
  symbol: string | null;
  decimals: number | null;
  imageUrl: string | null;
  priceUsd: number | null;
  fdvUsd: number | null;
  /** Often null. Never substituted with FDV. */
  marketCapUsd: number | null;
  /** Supply in whole tokens (normalized_total_supply). */
  supply: number | null;
  totalReserveUsd: number | null;
  volume24hUsd: number | null;
  launchpad: LaunchpadDetails | null;
}

export function parseToken(body: unknown): TokenOverview | null {
  const r = TokenSchema.safeParse(body);
  if (!r.success) return null;
  const a = r.data.data.attributes;
  return {
    address: a.address,
    name: a.name ?? null,
    symbol: a.symbol ?? null,
    decimals: toNum(a.decimals),
    imageUrl: a.image_url ?? null,
    priceUsd: toNum(a.price_usd),
    fdvUsd: toNum(a.fdv_usd),
    marketCapUsd: toNum(a.market_cap_usd),
    supply: toNum(a.normalized_total_supply),
    totalReserveUsd: toNum(a.total_reserve_in_usd),
    volume24hUsd: toNum(a.volume_usd?.h24),
    launchpad: normLaunchpad(a.launchpad_details),
  };
}

/* ------------------------------------------------------------------ */
/* Token info (/tokens/{address}/info)                                 */
/* ------------------------------------------------------------------ */

const TokenInfoSchema = z.object({
  data: z.object({
    attributes: z.object({
      gt_score: NumLike,
      gt_score_details: z
        .object({ creation: NumLike, holders: NumLike, info: NumLike, pool: NumLike, transaction: NumLike })
        .partial()
        .nullish()
        .catch(null),
      gt_verified: Bool,
      is_honeypot: z.union([z.string(), z.boolean()]).nullish().catch(null),
      // Kept as unknown: null and "missing/unexpected" must stay distinguishable.
      mint_authority: z.unknown().optional(),
      freeze_authority: z.unknown().optional(),
      developer_address: Str,
      developer_holding_percentage: NumLike,
      holders: z
        .object({
          count: NumLike,
          last_updated: Str,
          distribution_percentage: z
            .object({ top_10: NumLike, "11_20": NumLike, "21_40": NumLike, rest: NumLike })
            .partial()
            .nullish()
            .catch(null),
        })
        .partial()
        .nullish()
        .catch(null),
      categories: StrArr,
      description: Str,
      websites: StrArr,
      twitter_handle: Str,
      launchpad_details: Launchpad,
    }),
  }),
});

/**
 * Authority as reported:
 * - string: an authority address is reported
 * - null: CoinGecko reports no authority (not a guarantee)
 * - undefined: field missing or of an unexpected type
 */
export type Authority = string | null | undefined;

function normAuthority(v: unknown): Authority {
  if (v === null) return null;
  if (typeof v === "string" && v.trim() !== "") return v;
  return undefined;
}

export const GT_COMPONENTS = ["creation", "holders", "info", "pool", "transaction"] as const;
export type GtComponent = (typeof GT_COMPONENTS)[number];

export interface TokenInfo {
  gtScore: number | null;
  gtScoreDetails: Record<GtComponent, number | null>;
  gtVerified: boolean | null;
  /** Shown exactly as reported. */
  isHoneypot: string | null;
  mintAuthority: Authority;
  freezeAuthority: Authority;
  developerAddress: string | null;
  developerHoldingPct: number | null;
  holders: {
    count: number | null;
    lastUpdated: string | null;
    distribution: { top10: number | null; r11to20: number | null; r21to40: number | null; rest: number | null };
  };
  categories: string[] | null;
  description: string | null;
  websites: string[] | null;
  twitterHandle: string | null;
  launchpad: LaunchpadDetails | null;
}

export function parseTokenInfo(body: unknown): TokenInfo | null {
  const r = TokenInfoSchema.safeParse(body);
  if (!r.success) return null;
  const a = r.data.data.attributes;
  const d = a.gt_score_details ?? {};
  const h = a.holders ?? {};
  const dist = h.distribution_percentage ?? {};
  return {
    gtScore: toNum(a.gt_score),
    gtScoreDetails: {
      creation: toNum(d.creation), holders: toNum(d.holders), info: toNum(d.info), pool: toNum(d.pool), transaction: toNum(d.transaction),
    },
    gtVerified: a.gt_verified ?? null,
    isHoneypot: a.is_honeypot === null || a.is_honeypot === undefined ? null : String(a.is_honeypot),
    mintAuthority: normAuthority(a.mint_authority),
    freezeAuthority: normAuthority(a.freeze_authority),
    developerAddress: a.developer_address ?? null,
    developerHoldingPct: toNum(a.developer_holding_percentage),
    holders: {
      count: toNum(h.count),
      lastUpdated: h.last_updated ?? null,
      distribution: { top10: toNum(dist.top_10), r11to20: toNum(dist["11_20"]), r21to40: toNum(dist["21_40"]), rest: toNum(dist.rest) },
    },
    categories: a.categories ?? null,
    description: a.description ?? null,
    websites: a.websites ?? null,
    twitterHandle: a.twitter_handle ?? null,
    launchpad: normLaunchpad(a.launchpad_details),
  };
}

/* ------------------------------------------------------------------ */
/* Main pool                                                           */
/* ------------------------------------------------------------------ */

/** JSON:API token id ("solana_<address>", verified with a live check) to a plain address, or null. */
export function addressFromTokenId(id: string | null | undefined): string | null {
  if (!id) return null;
  const a = id.startsWith("solana_") ? id.slice("solana_".length) : id;
  return isSolanaAddress(a) ? a : null;
}

export interface MainPoolSelection {
  /** Highest-liquidity pool where the analyzed token is the BASE token, or null. */
  pool: DiscoverPool | null;
  /** Pools where the analyzed token is the base / quote token. */
  asBase: number;
  asQuote: number;
}

/**
 * Pool OHLCV prices a pool's BASE token, so only pools where the analyzed token is
 * the base token can describe it. Among those, the highest reported liquidity wins;
 * pools without a liquidity value are ignored.
 */
export function selectMainPool(pools: DiscoverPool[], tokenAddress: string): MainPoolSelection {
  let best: DiscoverPool | null = null;
  let asBase = 0, asQuote = 0;
  for (const p of pools) {
    const base = p.baseToken.address ?? addressFromTokenId(p.baseTokenId);
    const quote = p.quoteTokenId ? addressFromTokenId(p.quoteTokenId) : null;
    if (quote === tokenAddress) asQuote++;
    if (base !== tokenAddress) continue;
    asBase++;
    if (p.liquidityUsd === null) continue;
    if (best === null || p.liquidityUsd > (best.liquidityUsd as number)) best = p;
  }
  return { pool: best, asBase, asQuote };
}

/* ------------------------------------------------------------------ */
/* Chart source and consistency                                        */
/* ------------------------------------------------------------------ */

export type ChartSource = "token" | "pool" | "none";

/** A series "works" when the request succeeded and returned at least 2 valid candles. */
export function seriesWorks(r: { ok: boolean; data?: { candles: unknown[] } } | null | undefined): boolean {
  return !!r && r.ok && (r.data?.candles.length ?? 0) >= 2;
}

/**
 * Token-level OHLCV first. Pool OHLCV only as a fallback, and only from a pool where
 * the analyzed token is the base token. Otherwise no chart.
 */
export function decideChartSource(o: { tokenWorks: boolean; hasBasePool: boolean; poolWorks: boolean }): ChartSource {
  if (o.tokenWorks) return "token";
  if (o.hasBasePool && o.poolWorks) return "pool";
  return "none";
}

export const PRICE_MISMATCH_THRESHOLD = 0.5;

/**
 * Compare the last chart close with the current price_usd. "mismatch" when the
 * relative difference (against the current price) is above the threshold.
 */
export function priceConsistency(lastClose: number | null | undefined, currentPrice: number | null | undefined, threshold = PRICE_MISMATCH_THRESHOLD): "ok" | "mismatch" | "unknown" {
  if (lastClose == null || currentPrice == null || !Number.isFinite(lastClose) || !Number.isFinite(currentPrice) || currentPrice <= 0) return "unknown";
  return Math.abs(lastClose - currentPrice) / currentPrice > threshold ? "mismatch" : "ok";
}

/* ------------------------------------------------------------------ */
/* OHLCV                                                               */
/* ------------------------------------------------------------------ */

export const TIMEFRAMES = {
  "1h": { label: "1h candles", timeframe: "hour", aggregate: 1, limit: 168 },
  "5m": { label: "5m candles", timeframe: "minute", aggregate: 5, limit: 288 },
  "1d": { label: "1d candles", timeframe: "day", aggregate: 1, limit: 90 },
} as const;
export type ChartTf = keyof typeof TIMEFRAMES;

export function parseTf(v: string | string[] | undefined): ChartTf {
  const s = Array.isArray(v) ? v[0] : v;
  return s !== undefined && Object.hasOwn(TIMEFRAMES, s) ? (s as ChartTf) : "1h";
}

const OhlcvSchema = z.object({ data: z.object({ attributes: z.object({ ohlcv_list: z.array(z.unknown()) }) }) });

export interface Candle { t: number; open: number; high: number; low: number; close: number; volume: number }
export interface CandleSet { candles: Candle[]; skipped: number }

/** Candles are [timestamp(seconds), open, high, low, close, volume]. Anything else is skipped. Output is oldest first. */
export function parseOhlcv(body: unknown): CandleSet | null {
  const r = OhlcvSchema.safeParse(body);
  if (!r.success) return null;
  const candles: Candle[] = [];
  let skipped = 0;
  for (const row of r.data.data.attributes.ohlcv_list) {
    if (!Array.isArray(row) || row.length !== 6) { skipped++; continue; }
    const n = row.map(toNum);
    if (n.some((x) => x === null) || (n[0] as number) <= 0) { skipped++; continue; }
    const [t, open, high, low, close, volume] = n as number[];
    candles.push({ t: t! * 1000, open: open!, high: high!, low: low!, close: close!, volume: volume! });
  }
  candles.sort((a, b) => a.t - b.t);
  return { candles, skipped };
}

/* ------------------------------------------------------------------ */
/* Top holders                                                         */
/* ------------------------------------------------------------------ */

const HoldersEnvelope = z.object({
  data: z.object({ attributes: z.object({ holders: z.array(z.unknown()), last_updated_at: Str }) }),
});
const HolderItem = z.object({
  rank: NumLike,
  address: z.string().min(1),
  label: Str,
  percentage: NumLike,
  amount: NumLike,
  value: NumLike,
});

export interface Holder { rank: number | null; address: string; label: string | null; percentage: number | null; amount: number | null; valueUsd: number | null }
export interface HolderSet { holders: Holder[]; skipped: number; lastUpdatedAt: string | null }

export function parseTopHolders(body: unknown): HolderSet | null {
  const r = HoldersEnvelope.safeParse(body);
  if (!r.success) return null;
  const holders: Holder[] = [];
  let skipped = 0;
  for (const raw of r.data.data.attributes.holders) {
    const h = HolderItem.safeParse(raw);
    if (!h.success) { skipped++; continue; }
    const x = h.data;
    holders.push({
      rank: toNum(x.rank), address: x.address, label: x.label ?? null,
      percentage: toNum(x.percentage), amount: toNum(x.amount), valueUsd: toNum(x.value),
    });
  }
  return { holders, skipped, lastUpdatedAt: r.data.data.attributes.last_updated_at ?? null };
}

/* ------------------------------------------------------------------ */
/* Holders chart                                                       */
/* ------------------------------------------------------------------ */

const HoldersChartSchema = z.object({ data: z.object({ attributes: z.object({ token_holders_list: z.array(z.unknown()) }) }) });

export interface HolderPoint { t: number; count: number }
export interface HolderSeries { points: HolderPoint[]; skipped: number }

/** Timestamp in seconds, milliseconds, a numeric string, or a date string. Returns ms or null. */
export function parseTimestamp(v: unknown): number | null {
  if (typeof v === "string" && v.trim() !== "" && !Number.isFinite(Number(v))) {
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : null;
  }
  const n = toNum(v);
  if (n === null || n <= 0) return null;
  return n < 1e12 ? n * 1000 : n;
}

const DAY_MS = 86_400_000;

/** Pairs [timestamp-or-date, count]. Unparseable pairs are skipped. Keeps the last `days` days of data, oldest first. */
export function parseHoldersChart(body: unknown, days = 30): HolderSeries | null {
  const r = HoldersChartSchema.safeParse(body);
  if (!r.success) return null;
  const points: HolderPoint[] = [];
  let skipped = 0;
  for (const row of r.data.data.attributes.token_holders_list) {
    const t = Array.isArray(row) && row.length >= 2 ? parseTimestamp(row[0]) : null;
    const count = Array.isArray(row) && row.length >= 2 ? toNum(row[1]) : null;
    if (t === null || count === null) { skipped++; continue; }
    points.push({ t, count });
  }
  points.sort((a, b) => a.t - b.t);
  const latest = points.at(-1)?.t;
  const recent = latest === undefined ? points : points.filter((p) => p.t >= latest - days * DAY_MS);
  return { points: recent, skipped };
}

/* ------------------------------------------------------------------ */
/* Chart geometry (pure, for server-rendered SVG)                      */
/* ------------------------------------------------------------------ */

export interface ChartPoint { t: number; v: number }
export type Geometry =
  | { ok: false }
  | { ok: true; path: string; coords: Array<[number, number]>; min: number; max: number; first: number; last: number; flat: boolean };

/**
 * Scale points into an SVG box of width x height (y grows downward).
 * Fewer than 2 points: { ok: false }. A flat series is drawn at mid-height.
 * If all timestamps are equal, points are spaced evenly by index.
 * `pad` keeps the stroke inside the box.
 */
export function chartGeometry(points: ChartPoint[], width: number, height: number, pad = 0): Geometry {
  const pts = points.filter((p) => Number.isFinite(p.t) && Number.isFinite(p.v));
  if (pts.length < 2) return { ok: false };
  const ts = pts.map((p) => p.t), vs = pts.map((p) => p.v);
  const tMin = Math.min(...ts), tMax = Math.max(...ts);
  const min = Math.min(...vs), max = Math.max(...vs);
  const flat = max === min;
  const w = Math.max(0, width - 2 * pad), h = Math.max(0, height - 2 * pad);
  const round = (n: number) => Math.round(n * 100) / 100;
  const coords = pts.map((p, i): [number, number] => {
    const xr = tMax === tMin ? i / (pts.length - 1) : (p.t - tMin) / (tMax - tMin);
    const yr = flat ? 0.5 : (p.v - min) / (max - min);
    return [round(pad + xr * w), round(pad + (1 - yr) * h)];
  });
  const path = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join(" ");
  return { ok: true, path, coords, min, max, first: tMin, last: tMax, flat };
}

/* ------------------------------------------------------------------ */
/* Results and errors                                                  */
/* ------------------------------------------------------------------ */

export type AnalyzeErrorKind = DiscoverErrorKind | "not_found" | "bad_address";
export interface AnalyzeError { ok: false; kind: AnalyzeErrorKind; message: string }
export type AnalyzeResult<T> = { ok: true; data: T; meta: CgMeta } | AnalyzeError;

export const NOT_FOUND_MESSAGE = "This token was not found on CoinGecko for Solana.";
export const BAD_ADDRESS_MESSAGE = "This is not a valid Solana address (base58, 32–44 characters).";

export function badAddressError(): AnalyzeError {
  return { ok: false, kind: "bad_address", message: BAD_ADDRESS_MESSAGE };
}

/** Typed, UI-safe error. Never echoes upstream bodies, headers or keys. */
export function mapAnalyzeError(e: unknown): AnalyzeError {
  if (e instanceof CgError && (e.kind === "not_found" || e.status === 404)) return { ok: false, kind: "not_found", message: NOT_FOUND_MESSAGE };
  if (e instanceof CgError && e.kind === "bad_request" && !e.status) return badAddressError(); // raised locally by the service's address check
  return mapError(e);
}

/** Validate a user-supplied address: trimmed, base58, 32–44 characters. */
export function normalizeAddress(v: unknown): string | null {
  const s = (Array.isArray(v) ? v[0] : v);
  if (typeof s !== "string") return null;
  const t = s.trim();
  return isSolanaAddress(t) ? t : null;
}
