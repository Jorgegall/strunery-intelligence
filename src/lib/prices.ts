// Pure request validation and response parsing for /api/prices. No "server-only", so tests can load it.
import { z } from "zod";
import { SOLANA_ADDRESS_RE } from "./coingecko/address";
import { mapError, toNum, upstreamFormatError } from "./discover-normalize";

export const MAX_PRICE_ADDRESSES = 30;

export const PriceRequestSchema = z
  .array(z.string().trim().regex(SOLANA_ADDRESS_RE, "not a base58 Solana address"))
  .min(1, "at least one address is required")
  .max(MAX_PRICE_ADDRESSES, `at most ${MAX_PRICE_ADDRESSES} addresses`)
  .transform((a) => [...new Set(a)]);

/** Parse `?addresses=a,b,c`. */
export function parsePriceQuery(param: string | null) {
  const list = (param ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return PriceRequestSchema.safeParse(list);
}

export type PriceSource = "live" | "cache" | "stale";

export interface PriceRow {
  address: string;
  /** null = CoinGecko returned no usable price for this address. */
  priceUsd: number | null;
  source: PriceSource;
  /** ISO timestamp of the upstream fetch. */
  fetchedAt: string;
}

// Observed shape (docs/coingecko-verified-endpoints.md): data.attributes.token_prices.{address}: string.
const TokenPriceSchema = z.object({
  data: z.object({
    attributes: z.object({ token_prices: z.record(z.string(), z.union([z.string(), z.number()]).nullish()).nullish() }),
  }),
});

/**
 * Map the upstream body to one row per requested address. Keys are matched exactly first, then
 * case-insensitively (ASSUMPTION: CoinGecko may change key casing; not observed for Solana).
 * Returns null when the envelope itself is unrecognized.
 */
export function parseTokenPrices(body: unknown, addresses: string[], source: PriceSource, fetchedAtMs: number): PriceRow[] | null {
  const r = TokenPriceSchema.safeParse(body);
  if (!r.success) return null;
  const prices = r.data.data.attributes.token_prices ?? {};
  const lower = new Map(Object.entries(prices).map(([k, v]) => [k.toLowerCase(), v]));
  const fetchedAt = new Date(fetchedAtMs).toISOString();
  return addresses.map((address) => {
    const raw = address in prices ? prices[address] : lower.get(address.toLowerCase());
    const n = toNum(raw);
    return { address, priceUsd: n !== null && n >= 0 ? n : null, source, fetchedAt };
  });
}

/* ------------------------------------------------------------------ */
/* Request handling (pure: the route passes in the CoinGecko call)     */
/* ------------------------------------------------------------------ */

export type PriceResponse =
  | { status: 200; body: { prices: PriceRow[] } }
  | { status: number; body: { error: { kind: string; message: string } } };

export const BAD_PRICE_REQUEST_MESSAGE =
  `Send 1 to ${MAX_PRICE_ADDRESSES} comma-separated Solana token addresses (base58, 32–44 characters).`;

const ERROR_STATUS: Record<string, number> = { config: 503, auth: 502, rate_limit: 429, network: 504, upstream: 502, unknown: 500 };

/** What the route needs from the CoinGecko service. */
export type FetchTokenPrices = (addresses: string[]) => Promise<{ data: unknown; meta: { source: PriceSource; fetchedAt: number } }>;

/**
 * Validate `?addresses=`, call CoinGecko, and return only { address, priceUsd, source, fetchedAt }.
 * Errors carry fixed, safe messages: never the upstream text, a stack trace or the key.
 */
export async function handlePriceRequest(param: string | null, fetchPrices: FetchTokenPrices): Promise<PriceResponse> {
  const parsed = parsePriceQuery(param);
  if (!parsed.success) return { status: 400, body: { error: { kind: "bad_request", message: BAD_PRICE_REQUEST_MESSAGE } } };
  const addresses = parsed.data;
  try {
    const res = await fetchPrices(addresses);
    const prices = parseTokenPrices(res.data, addresses, res.meta.source, res.meta.fetchedAt);
    if (!prices) {
      const e = upstreamFormatError();
      return { status: 502, body: { error: { kind: e.kind, message: e.message } } };
    }
    return { status: 200, body: { prices } };
  } catch (err) {
    const e = mapError(err);
    return { status: ERROR_STATUS[e.kind] ?? 500, body: { error: { kind: e.kind, message: e.message } } };
  }
}
