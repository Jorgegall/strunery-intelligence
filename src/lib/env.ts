import "server-only";

/**
 * Server-side configuration.
 * The "server-only" import makes the build fail if this file is ever
 * imported into client code, so the API key can never reach the browser.
 */

export type CoinGeckoPlan = "demo" | "pro";

export function getCoinGeckoConfig() {
  const apiKey = process.env.COINGECKO_API_KEY?.trim() || null;
  const plan: CoinGeckoPlan =
    process.env.COINGECKO_API_PLAN === "pro" ? "pro" : "demo";

  return {
    apiKey,
    plan,
    baseUrl:
      plan === "pro"
        ? "https://pro-api.coingecko.com/api/v3"
        : "https://api.coingecko.com/api/v3",
    headerName: plan === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key",
  };
}

/** Safe, public-facing status. Never includes the key itself. */
export type DataSourceStatus = {
  configured: boolean;
  plan: CoinGeckoPlan;
};

export function getDataSourceStatus(): DataSourceStatus {
  const { apiKey, plan } = getCoinGeckoConfig();
  return { configured: apiKey !== null, plan };
}
