// GET /api/prices?addresses=a,b,c — current USD prices for the Decision Log.
// Runs on the server only: the CoinGecko key never leaves this process, and the response carries
// only { address, priceUsd, source, fetchedAt } per address. Errors use fixed, safe messages.
import type { NextRequest } from "next/server";
import { coingecko } from "@/lib/coingecko/server";
import { mapError, upstreamFormatError } from "@/lib/discover-normalize";
import { MAX_PRICE_ADDRESSES, parsePriceQuery, parseTokenPrices } from "@/lib/prices";

const STATUS: Record<string, number> = { config: 503, auth: 502, rate_limit: 429, network: 504, upstream: 502, unknown: 500 };

export async function GET(request: NextRequest) {
  const parsed = parsePriceQuery(request.nextUrl.searchParams.get("addresses"));
  if (!parsed.success) {
    return Response.json(
      { error: { kind: "bad_request", message: `Send 1 to ${MAX_PRICE_ADDRESSES} comma-separated Solana token addresses (base58, 32–44 characters).` } },
      { status: 400 },
    );
  }
  const addresses = parsed.data;
  try {
    const res = await coingecko().tokenPrices(addresses);
    const prices = parseTokenPrices(res.data, addresses, res.meta.source, res.meta.fetchedAt);
    if (!prices) {
      const e = upstreamFormatError();
      return Response.json({ error: { kind: e.kind, message: e.message } }, { status: 502 });
    }
    return Response.json({ prices }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    const e = mapError(err);
    return Response.json({ error: { kind: e.kind, message: e.message } }, { status: STATUS[e.kind] ?? 500 });
  }
}
