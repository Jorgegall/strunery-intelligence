// Pure search-param parsing and filtering for the Discover page (no server-only import, testable).
import type { DiscoverPool } from "./discover-normalize";

export const VIEWS = ["trending", "new", "top"] as const;
export const DURATIONS = ["5m", "1h", "6h", "24h"] as const;
export const MIN_LIQ = ["any", "10000", "50000", "100000"] as const;
export const MIN_VOL = ["any", "10000", "100000", "1000000"] as const;
export const MAX_AGE = ["any", "24h", "7d"] as const;
/** Sortable columns. Absent = CoinGecko's own order. */
export const SORT_KEYS = ["price", "h1", "h24", "liq", "vol", "fdv", "age", "buys"] as const;
export const SORT_DIRS = ["desc", "asc"] as const;

export type View = (typeof VIEWS)[number];
export type Duration = (typeof DURATIONS)[number];
export type MinLiq = (typeof MIN_LIQ)[number];
export type MinVol = (typeof MIN_VOL)[number];
export type MaxAge = (typeof MAX_AGE)[number];
export type SortKey = (typeof SORT_KEYS)[number];
export type SortDir = (typeof SORT_DIRS)[number];

export interface DiscoverParams {
  view: View;
  duration: Duration;
  page: number;
  minLiq: MinLiq;
  minVol: MinVol;
  maxAge: MaxAge;
  q: string;
  /** null = default order (as returned by CoinGecko). */
  sort: SortKey | null;
  dir: SortDir;
}

export const DEFAULT_PARAMS: DiscoverParams = {
  view: "trending", duration: "1h", page: 1, minLiq: "any", minVol: "any", maxAge: "any", q: "", sort: null, dir: "desc",
};

/** Upper bound on the page number we will request. */
export const MAX_PAGE = 100;

type RawParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
function pick<T extends string>(allowed: readonly T[], v: string | undefined, fallback: T): T {
  return v !== undefined && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

/** Validate raw search params; anything invalid falls back to its default. */
export function parseDiscoverParams(raw: RawParams): DiscoverParams {
  const pageNum = Number(first(raw.page));
  const page = Number.isInteger(pageNum) && pageNum >= 1 && pageNum <= MAX_PAGE ? pageNum : 1;
  // A valid sort with no dir defaults to descending; an unknown sort or dir falls back to the default order.
  const rawSort = first(raw.sort);
  const rawDir = first(raw.dir);
  const sortOk = rawSort !== undefined && (SORT_KEYS as readonly string[]).includes(rawSort);
  const dirOk = rawDir === undefined || (SORT_DIRS as readonly string[]).includes(rawDir);
  const sort = sortOk && dirOk ? (rawSort as SortKey) : null;
  const dir: SortDir = sort && rawDir === "asc" ? "asc" : "desc";
  return {
    view: pick(VIEWS, first(raw.view), DEFAULT_PARAMS.view),
    duration: pick(DURATIONS, first(raw.duration), DEFAULT_PARAMS.duration),
    page,
    minLiq: pick(MIN_LIQ, first(raw.minLiq), "any"),
    minVol: pick(MIN_VOL, first(raw.minVol), "any"),
    maxAge: pick(MAX_AGE, first(raw.maxAge), "any"),
    q: (first(raw.q) ?? "").trim().slice(0, 100),
    sort,
    dir,
  };
}

export function hasActiveFilters(p: DiscoverParams): boolean {
  return p.minLiq !== "any" || p.minVol !== "any" || p.maxAge !== "any" || p.q !== "";
}

const AGE_HOURS: Record<Exclude<MaxAge, "any">, number> = { "24h": 24, "7d": 168 };

/**
 * Apply filters to the pools of the current page. A pool whose value for an active
 * filter is missing is excluded, because we cannot show that it meets the threshold.
 */
export function applyFilters(pools: DiscoverPool[], p: DiscoverParams): DiscoverPool[] {
  const minLiq = p.minLiq === "any" ? null : Number(p.minLiq);
  const minVol = p.minVol === "any" ? null : Number(p.minVol);
  const maxAge = p.maxAge === "any" ? null : AGE_HOURS[p.maxAge];
  const q = p.q.toLowerCase();
  return pools.filter((pool) => {
    if (minLiq !== null && (pool.liquidityUsd === null || pool.liquidityUsd < minLiq)) return false;
    if (minVol !== null && (pool.volumeUsd.h24 === null || pool.volumeUsd.h24 < minVol)) return false;
    if (maxAge !== null && (pool.ageHours === null || pool.ageHours > maxAge)) return false;
    if (q) {
      const hay = [pool.name, pool.baseToken.name, pool.baseToken.symbol, pool.baseToken.address, pool.poolAddress]
        .filter((s): s is string => !!s)
        .map((s) => s.toLowerCase());
      if (!hay.some((s) => s.includes(q))) return false;
    }
    return true;
  });
}

const SORT_VALUE: Record<SortKey, (p: DiscoverPool) => number | null> = {
  price: (p) => p.priceUsd,
  h1: (p) => p.change.h1,
  h24: (p) => p.change.h24,
  liq: (p) => p.liquidityUsd,
  vol: (p) => p.volumeUsd.h24,
  fdv: (p) => p.fdvUsd,
  age: (p) => p.ageHours,
  buys: (p) => p.tx24.buys,
};

/**
 * Sort pools by one column. Rows with a missing value always go last, in both
 * directions. Ties keep CoinGecko's order (Array.prototype.sort is stable).
 * Returns a new array; with no sort key the input order is kept.
 */
export function sortPools(pools: DiscoverPool[], sort: SortKey | null, dir: SortDir): DiscoverPool[] {
  if (!sort) return pools.slice();
  const get = SORT_VALUE[sort];
  const sign = dir === "asc" ? 1 : -1;
  return pools.slice().sort((a, b) => {
    const va = get(a), vb = get(b);
    if (va === null && vb === null) return 0;
    if (va === null) return 1;
    if (vb === null) return -1;
    return (va - vb) * sign;
  });
}

/** Header link target: first click descending, second ascending, third clears. */
export function nextSort(p: DiscoverParams, key: SortKey): Pick<DiscoverParams, "sort" | "dir"> {
  if (p.sort !== key) return { sort: key, dir: "desc" };
  if (p.dir === "desc") return { sort: key, dir: "asc" };
  return { sort: null, dir: "desc" };
}

/** Build a /discover URL from params, omitting defaults. */
export function discoverHref(p: DiscoverParams, over: Partial<DiscoverParams> = {}): string {
  const m = { ...p, ...over };
  const sp = new URLSearchParams();
  if (m.view !== "trending") sp.set("view", m.view);
  if (m.view === "trending" && m.duration !== DEFAULT_PARAMS.duration) sp.set("duration", m.duration);
  if (m.page > 1) sp.set("page", String(m.page));
  if (m.minLiq !== "any") sp.set("minLiq", m.minLiq);
  if (m.minVol !== "any") sp.set("minVol", m.minVol);
  if (m.maxAge !== "any") sp.set("maxAge", m.maxAge);
  if (m.q) sp.set("q", m.q);
  if (m.sort) {
    sp.set("sort", m.sort);
    sp.set("dir", m.dir);
  }
  const s = sp.toString();
  return s ? `/discover?${s}` : "/discover";
}
