// GET /api/prices?addresses=a,b,c — current USD prices for the Decision Log.
// Runs on the server only: the CoinGecko key never leaves this process, and the response carries
// only { address, priceUsd, source, fetchedAt } per address. Errors use fixed, safe messages.
// The logic lives in handlePriceRequest (src/lib/prices.ts) so it can be unit-tested.
import type { NextRequest } from "next/server";
import { coingecko } from "@/lib/coingecko/server";
import { handlePriceRequest } from "@/lib/prices";

export async function GET(request: NextRequest) {
  const { status, body } = await handlePriceRequest(
    request.nextUrl.searchParams.get("addresses"),
    (addresses) => coingecko().tokenPrices(addresses),
  );
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}
