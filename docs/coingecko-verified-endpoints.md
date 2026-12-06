# CoinGecko verification (generated)

Probed: 2026-12-06T23:32:28.096Z · Host: pro-api.coingecko.com

## Account / limits (from `/key`, whitelisted fields)

```json
{
  "plan": "Other",
  "rate_limit_request_per_minute": 500,
  "monthly_call_credit": 500000,
  "current_total_monthly_calls": 0,
  "current_remaining_monthly_calls": 500000,
  "api_key_rate_limit_request_per_minute": 500,
  "api_key_monthly_call_credit": 500000,
  "api_key_current_total_monthly_calls": 0
}
```

Rate-limit headers observed: `{}`

## Endpoint results

| Endpoint | Status | HTTP | ms | Items | Note |
|---|---|---|---|---|---|
| API key info<br>`/key` | ✅ works | 200 | 673 |  |  |
| Supported networks<br>`/onchain/networks` | ✅ works | 200 | 254 | 100 |  |
| Trending pools<br>`/onchain/networks/{network}/trending_pools` | ✅ works | 200 | 310 | 20 |  |
| New pools<br>`/onchain/networks/{network}/new_pools` | ✅ works | 200 | 454 | 20 |  |
| Top pools<br>`/onchain/networks/{network}/pools` | ✅ works | 200 | 292 | 20 |  |
| Megafilter (Analyst+ per docs)<br>`/onchain/pools/megafilter` | ✅ works | 200 | 240 | 20 |  |
| Search pools<br>`/onchain/search/pools` | ✅ works | 200 | 3372 | 20 | path from docs overview; param names unconfirmed |
| Pool data (liquidity, volume, tx counts)<br>`/onchain/networks/{network}/pools/{address}` | ✅ works | 200 | 187 |  |  |
| Token data<br>`/onchain/networks/{network}/tokens/{address}` | ✅ works | 200 | 326 |  |  |
| Top pools for token<br>`/onchain/networks/{network}/tokens/{address}/pools` | ✅ works | 200 | 326 | 20 |  |
| Token info (security + holders)<br>`/onchain/networks/{network}/tokens/{address}/info` | ✅ works | 200 | 184 |  |  |
| Token price (batch, wSOL + token)<br>`/onchain/simple/networks/{network}/token_price/{addresses}` | ✅ works | 200 | 187 |  |  |
| Pool OHLCV minute (agg 5)<br>`/onchain/networks/{network}/pools/{pool}/ohlcv/{timeframe}` | ✅ works | 200 | 210 | 100 |  |
| Pool OHLCV hour (agg 1)<br>`/onchain/networks/{network}/pools/{pool}/ohlcv/{timeframe}` | ✅ works | 200 | 189 | 12 |  |
| Pool OHLCV day (agg 1)<br>`/onchain/networks/{network}/pools/{pool}/ohlcv/{timeframe}` | ✅ works | 200 | 181 | 1 |  |
| Pool OHLCV second (Analyst+ per docs)<br>`/onchain/networks/{network}/pools/{pool}/ohlcv/second` | ✅ works | 200 | 433 | 50 |  |
| Token OHLCV hour (Analyst+ per docs)<br>`/onchain/networks/{network}/tokens/{token}/ohlcv/{timeframe}` | ✅ works | 200 | 186 | 12 |  |
| Pool trades (last 24h)<br>`/onchain/networks/{network}/pools/{pool}/trades` | ✅ works | 200 | 706 | 300 |  |
| Pool trades 7d lookback (Analyst+ per docs)<br>`/onchain/networks/{network}/pools/{pool}/trades` | ✅ works | 200 | 218 | 50 |  |
| Token trades (Analyst+ per docs)<br>`/onchain/networks/{network}/tokens/{token}/trades` | ✅ works | 200 | 919 | 300 |  |
| Liquidity events (Analyst+ per docs)<br>`/onchain/networks/{network}/pools/{pool}/liquidity_events` | ⚠️ works, empty | 200 | 171 | 0 |  |
| Top holders (Analyst+ per docs)<br>`/onchain/networks/{network}/tokens/{address}/top_holders` | ✅ works | 200 | 177 | 10 |  |
| Holders chart (Analyst+ per docs)<br>`/onchain/networks/{network}/tokens/{address}/holders_chart` | ✅ works | 200 | 151 |  | period param name unconfirmed |
| Top traders (Beta; Solana coverage unconfirmed)<br>`/onchain/networks/{network}/tokens/{address}/top_traders` | ✅ works | 200 | 768 |  |  |
| Wallet balances (Analyst+; Solana added 2026-12-01)<br>`/onchain/wallets/{address}/balances` | ✅ works | 200 | 868 |  | networks param unconfirmed |
| Wallet PnL (Analyst+)<br>`/onchain/wallets/{address}/pnl` | ❓ bad request | 400 | 128 |  | CoinGecko 400: Missing required parameter: networks. Provide comma-separated network IDs, e.g. networks=eth,base. See /onchain/networks for supported IDs. |
| Wallet trades (Analyst+)<br>`/onchain/networks/{network}/wallets/{address}/trades` | ✅ works | 200 | 158 | 2 |  |
| Wallet transfers (Analyst+)<br>`/onchain/networks/{network}/wallets/{address}/transfers` | ✅ works | 200 | 458 | 100 |  |

## Response fields (verified endpoints only)

### API key info
`/key`

```
api_key_monthly_call_credit: number
current_total_monthly_calls: number
monthly_call_credit: number
plan: string
rate_limit_request_per_minute: number
{key}: number
```

### Supported networks
`/onchain/networks` — params: `page`

```
data: array
data[0].attributes.coingecko_asset_platform_id: string
data[0].attributes.name: string
data[0].attributes: object
data[0].id: string
data[0].type: string
data[0]: object
links.first: string
links.last: string
links.next: string
links.prev: null
links: object
```

### Trending pools
`/onchain/networks/{network}/trending_pools` — params: `include,duration`

```
data: array
data[0].attributes.address: string
data[0].attributes.base_token_price_quote_token: string
data[0].attributes.base_token_price_usd: string
data[0].attributes.fdv_usd: string
data[0].attributes.market_cap_usd: null
data[0].attributes.name: string
data[0].attributes.pool_created_at: string
data[0].attributes.price_change_percentage.h1: string
data[0].attributes.price_change_percentage.h24: string
data[0].attributes.price_change_percentage.h6: string
data[0].attributes.price_change_percentage.m15: string
data[0].attributes.price_change_percentage.m30: string
data[0].attributes.price_change_percentage.m5: string
data[0].attributes.price_change_percentage: object
data[0].attributes.quote_token_price_base_token: string
data[0].attributes.quote_token_price_usd: string
data[0].attributes.reserve_in_usd: string
data[0].attributes.transactions.h1.buyers: number
data[0].attributes.transactions.h1.buys: number
data[0].attributes.transactions.h1.sellers: number
data[0].attributes.transactions.h1.sells: number
data[0].attributes.transactions.h1.unique_traders: number
data[0].attributes.transactions.h1: object
data[0].attributes.transactions.h24.buyers: number
data[0].attributes.transactions.h24.buys: number
data[0].attributes.transactions.h24.sellers: number
data[0].attributes.transactions.h24.sells: number
data[0].attributes.transactions.h24.unique_traders: number
data[0].attributes.transactions.h24: object
data[0].attributes.transactions.h6.buyers: number
data[0].attributes.transactions.h6.buys: number
data[0].attributes.transactions.h6.sellers: number
data[0].attributes.transactions.h6.sells: number
data[0].attributes.transactions.h6.unique_traders: number
data[0].attributes.transactions.h6: object
data[0].attributes.transactions.m15.buyers: number
data[0].attributes.transactions.m15.buys: number
data[0].attributes.transactions.m15.sellers: number
data[0].attributes.transactions.m15.sells: number
data[0].attributes.transactions.m15.unique_traders: number
data[0].attributes.transactions.m15: object
data[0].attributes.transactions.m30.buyers: number
data[0].attributes.transactions.m30.buys: number
data[0].attributes.transactions.m30.sellers: number
data[0].attributes.transactions.m30.sells: number
data[0].attributes.transactions.m30.unique_traders: number
data[0].attributes.transactions.m30: object
data[0].attributes.transactions.m5.buyers: number
data[0].attributes.transactions.m5.buys: number
data[0].attributes.transactions.m5.sellers: number
data[0].attributes.transactions.m5.sells: number
data[0].attributes.transactions.m5.unique_traders: number
data[0].attributes.transactions.m5: object
data[0].attributes.transactions: object
data[0].attributes.volume_usd.h1: string
data[0].attributes.volume_usd.h24: string
data[0].attributes.volume_usd.h6: string
data[0].attributes.volume_usd.m15: string
data[0].attributes.volume_usd.m30: string
data[0].attributes.volume_usd.m5: string
data[0].attributes.volume_usd: object
data[0].attributes.{key}: string
data[0].attributes: object
data[0].id: string
data[0].relationships.base_token.data.id: string
data[0].relationships.base_token.data.type: string
data[0].relationships.base_token.data: object
data[0].relationships.base_token: object
data[0].relationships.dex.data.id: string
data[0].relationships.dex.data.type: string
data[0].relationships.dex.data: object
data[0].relationships.dex: object
data[0].relationships.quote_token.data.id: string
data[0].relationships.quote_token.data.type: string
data[0].relationships.quote_token.data: object
data[0].relationships.quote_token: object
data[0].relationships: object
data[0].type: string
data[0]: object
included: array
included[0].attributes.address: string
included[0].attributes.coingecko_coin_id: null
included[0].attributes.decimals: number
included[0].attributes.image_url: string
included[0].attributes.name: string
included[0].attributes.symbol: string
included[0].attributes: object
included[0].id: string
included[0].type: string
included[0]: object
```

### New pools
`/onchain/networks/{network}/new_pools` — params: `include`

```
data: array
data[0].attributes.address: string
data[0].attributes.base_token_price_quote_token: string
data[0].attributes.base_token_price_usd: string
data[0].attributes.fdv_usd: string
data[0].attributes.market_cap_usd: null
data[0].attributes.name: string
data[0].attributes.pool_created_at: string
data[0].attributes.price_change_percentage.h1: string
data[0].attributes.price_change_percentage.h24: string
data[0].attributes.price_change_percentage.h6: string
data[0].attributes.price_change_percentage.m15: string
data[0].attributes.price_change_percentage.m30: string
data[0].attributes.price_change_percentage.m5: string
data[0].attributes.price_change_percentage: object
data[0].attributes.quote_token_price_base_token: string
data[0].attributes.quote_token_price_usd: string
data[0].attributes.reserve_in_usd: string
data[0].attributes.transactions.h1.buyers: number
data[0].attributes.transactions.h1.buys: number
data[0].attributes.transactions.h1.sellers: number
data[0].attributes.transactions.h1.sells: number
data[0].attributes.transactions.h1.unique_traders: number
data[0].attributes.transactions.h1: object
data[0].attributes.transactions.h24.buyers: number
data[0].attributes.transactions.h24.buys: number
data[0].attributes.transactions.h24.sellers: number
data[0].attributes.transactions.h24.sells: number
data[0].attributes.transactions.h24.unique_traders: number
data[0].attributes.transactions.h24: object
data[0].attributes.transactions.h6.buyers: number
data[0].attributes.transactions.h6.buys: number
data[0].attributes.transactions.h6.sellers: number
data[0].attributes.transactions.h6.sells: number
data[0].attributes.transactions.h6.unique_traders: number
data[0].attributes.transactions.h6: object
data[0].attributes.transactions.m15.buyers: number
data[0].attributes.transactions.m15.buys: number
data[0].attributes.transactions.m15.sellers: number
data[0].attributes.transactions.m15.sells: number
data[0].attributes.transactions.m15.unique_traders: number
data[0].attributes.transactions.m15: object
data[0].attributes.transactions.m30.buyers: number
data[0].attributes.transactions.m30.buys: number
data[0].attributes.transactions.m30.sellers: number
data[0].attributes.transactions.m30.sells: number
data[0].attributes.transactions.m30.unique_traders: number
data[0].attributes.transactions.m30: object
data[0].attributes.transactions.m5.buyers: number
data[0].attributes.transactions.m5.buys: number
data[0].attributes.transactions.m5.sellers: number
data[0].attributes.transactions.m5.sells: number
data[0].attributes.transactions.m5.unique_traders: number
data[0].attributes.transactions.m5: object
data[0].attributes.transactions: object
data[0].attributes.volume_usd.h1: string
data[0].attributes.volume_usd.h24: string
data[0].attributes.volume_usd.h6: string
data[0].attributes.volume_usd.m15: string
data[0].attributes.volume_usd.m30: string
data[0].attributes.volume_usd.m5: string
data[0].attributes.volume_usd: object
data[0].attributes.{key}: string
data[0].attributes: object
data[0].id: string
data[0].relationships.base_token.data.id: string
data[0].relationships.base_token.data.type: string
data[0].relationships.base_token.data: object
data[0].relationships.base_token: object
data[0].relationships.dex.data.id: string
data[0].relationships.dex.data.type: string
data[0].relationships.dex.data: object
data[0].relationships.dex: object
data[0].relationships.quote_token.data.id: string
data[0].relationships.quote_token.data.type: string
data[0].relationships.quote_token.data: object
data[0].relationships.quote_token: object
data[0].relationships: object
data[0].type: string
data[0]: object
included: array
included[0].attributes.address: string
included[0].attributes.coingecko_coin_id: null
included[0].attributes.decimals: number
included[0].attributes.image_url: string
included[0].attributes.name: string
included[0].attributes.symbol: string
included[0].attributes: object
included[0].id: string
included[0].type: string
included[0]: object
```

### Top pools
`/onchain/networks/{network}/pools` — params: `include,sort`

```
data: array
data[0].attributes.address: string
data[0].attributes.base_token_price_quote_token: string
data[0].attributes.base_token_price_usd: string
data[0].attributes.fdv_usd: string
data[0].attributes.market_cap_usd: null
data[0].attributes.name: string
data[0].attributes.pool_created_at: string
data[0].attributes.price_change_percentage.h1: string
data[0].attributes.price_change_percentage.h24: string
data[0].attributes.price_change_percentage.h6: string
data[0].attributes.price_change_percentage.m15: string
data[0].attributes.price_change_percentage.m30: string
data[0].attributes.price_change_percentage.m5: string
data[0].attributes.price_change_percentage: object
data[0].attributes.quote_token_price_base_token: string
data[0].attributes.quote_token_price_usd: string
data[0].attributes.reserve_in_usd: string
data[0].attributes.transactions.h1.buyers: number
data[0].attributes.transactions.h1.buys: number
data[0].attributes.transactions.h1.sellers: number
data[0].attributes.transactions.h1.sells: number
data[0].attributes.transactions.h1.unique_traders: number
data[0].attributes.transactions.h1: object
data[0].attributes.transactions.h24.buyers: number
data[0].attributes.transactions.h24.buys: number
data[0].attributes.transactions.h24.sellers: number
data[0].attributes.transactions.h24.sells: number
data[0].attributes.transactions.h24.unique_traders: number
data[0].attributes.transactions.h24: object
data[0].attributes.transactions.h6.buyers: number
data[0].attributes.transactions.h6.buys: number
data[0].attributes.transactions.h6.sellers: number
data[0].attributes.transactions.h6.sells: number
data[0].attributes.transactions.h6.unique_traders: number
data[0].attributes.transactions.h6: object
data[0].attributes.transactions.m15.buyers: number
data[0].attributes.transactions.m15.buys: number
data[0].attributes.transactions.m15.sellers: number
data[0].attributes.transactions.m15.sells: number
data[0].attributes.transactions.m15.unique_traders: number
data[0].attributes.transactions.m15: object
data[0].attributes.transactions.m30.buyers: number
data[0].attributes.transactions.m30.buys: number
data[0].attributes.transactions.m30.sellers: number
data[0].attributes.transactions.m30.sells: number
data[0].attributes.transactions.m30.unique_traders: number
data[0].attributes.transactions.m30: object
data[0].attributes.transactions.m5.buyers: number
data[0].attributes.transactions.m5.buys: number
data[0].attributes.transactions.m5.sellers: number
data[0].attributes.transactions.m5.sells: number
data[0].attributes.transactions.m5.unique_traders: number
data[0].attributes.transactions.m5: object
data[0].attributes.transactions: object
data[0].attributes.volume_usd.h1: string
data[0].attributes.volume_usd.h24: string
data[0].attributes.volume_usd.h6: string
data[0].attributes.volume_usd.m15: string
data[0].attributes.volume_usd.m30: string
data[0].attributes.volume_usd.m5: string
data[0].attributes.volume_usd: object
data[0].attributes.{key}: string
data[0].attributes: object
data[0].id: string
data[0].relationships.base_token.data.id: string
data[0].relationships.base_token.data.type: string
data[0].relationships.base_token.data: object
data[0].relationships.base_token: object
data[0].relationships.dex.data.id: string
data[0].relationships.dex.data.type: string
data[0].relationships.dex.data: object
data[0].relationships.dex: object
data[0].relationships.quote_token.data.id: string
data[0].relationships.quote_token.data.type: string
data[0].relationships.quote_token.data: object
data[0].relationships.quote_token: object
data[0].relationships: object
data[0].type: string
data[0]: object
included: array
included[0].attributes.address: string
included[0].attributes.coingecko_coin_id: null
included[0].attributes.decimals: number
included[0].attributes.image_url: string
included[0].attributes.name: string
included[0].attributes.symbol: string
included[0].attributes: object
included[0].id: string
included[0].type: string
included[0]: object
```

### Megafilter (Analyst+ per docs)
`/onchain/pools/megafilter` — params: `networks,sort,page`

```
data: array
data[0].attributes.address: string
data[0].attributes.base_token_price_quote_token: string
data[0].attributes.base_token_price_usd: string
data[0].attributes.fdv_usd: string
data[0].attributes.market_cap_usd: null
data[0].attributes.name: string
data[0].attributes.pool_created_at: string
data[0].attributes.price_change_percentage.h1: string
data[0].attributes.price_change_percentage.h24: string
data[0].attributes.price_change_percentage.h6: string
data[0].attributes.price_change_percentage.m15: string
data[0].attributes.price_change_percentage.m30: string
data[0].attributes.price_change_percentage.m5: string
data[0].attributes.price_change_percentage: object
data[0].attributes.quote_token_price_base_token: string
data[0].attributes.quote_token_price_usd: string
data[0].attributes.reserve_in_usd: string
data[0].attributes.transactions.h1.buyers: number
data[0].attributes.transactions.h1.buys: number
data[0].attributes.transactions.h1.sellers: number
data[0].attributes.transactions.h1.sells: number
data[0].attributes.transactions.h1.unique_traders: number
data[0].attributes.transactions.h1: object
data[0].attributes.transactions.h24.buyers: number
data[0].attributes.transactions.h24.buys: number
data[0].attributes.transactions.h24.sellers: number
data[0].attributes.transactions.h24.sells: number
data[0].attributes.transactions.h24.unique_traders: number
data[0].attributes.transactions.h24: object
data[0].attributes.transactions.h6.buyers: number
data[0].attributes.transactions.h6.buys: number
data[0].attributes.transactions.h6.sellers: number
data[0].attributes.transactions.h6.sells: number
data[0].attributes.transactions.h6.unique_traders: number
data[0].attributes.transactions.h6: object
data[0].attributes.transactions.m15.buyers: number
data[0].attributes.transactions.m15.buys: number
data[0].attributes.transactions.m15.sellers: number
data[0].attributes.transactions.m15.sells: number
data[0].attributes.transactions.m15.unique_traders: number
data[0].attributes.transactions.m15: object
data[0].attributes.transactions.m30.buyers: number
data[0].attributes.transactions.m30.buys: number
data[0].attributes.transactions.m30.sellers: number
data[0].attributes.transactions.m30.sells: number
data[0].attributes.transactions.m30.unique_traders: number
data[0].attributes.transactions.m30: object
data[0].attributes.transactions.m5.buyers: number
data[0].attributes.transactions.m5.buys: number
data[0].attributes.transactions.m5.sellers: number
data[0].attributes.transactions.m5.sells: number
data[0].attributes.transactions.m5.unique_traders: number
data[0].attributes.transactions.m5: object
data[0].attributes.transactions: object
data[0].attributes.volume_usd.h1: string
data[0].attributes.volume_usd.h24: string
data[0].attributes.volume_usd.h6: string
data[0].attributes.volume_usd.m15: string
data[0].attributes.volume_usd.m30: string
data[0].attributes.volume_usd.m5: string
data[0].attributes.volume_usd: object
data[0].attributes.{key}: string
data[0].attributes: object
data[0].id: string
data[0].relationships.base_token.data.id: string
data[0].relationships.base_token.data.type: string
data[0].relationships.base_token.data: object
data[0].relationships.base_token: object
data[0].relationships.dex.data.id: string
data[0].relationships.dex.data.type: string
data[0].relationships.dex.data: object
data[0].relationships.dex: object
data[0].relationships.network.data.id: string
data[0].relationships.network.data.type: string
data[0].relationships.network.data: object
data[0].relationships.network: object
data[0].relationships.quote_token.data.id: string
data[0].relationships.quote_token.data.type: string
data[0].relationships.quote_token.data: object
data[0].relationships.quote_token: object
data[0].relationships: object
data[0].type: string
data[0]: object
```

### Search pools
`/onchain/search/pools` — params: `query,network`

```
data: array
data[0].attributes.address: string
data[0].attributes.base_token_price_quote_token: string
data[0].attributes.base_token_price_usd: string
data[0].attributes.fdv_usd: string
data[0].attributes.market_cap_usd: null
data[0].attributes.name: string
data[0].attributes.pool_created_at: string
data[0].attributes.price_change_percentage.h1: string
data[0].attributes.price_change_percentage.h24: string
data[0].attributes.price_change_percentage.h6: string
data[0].attributes.price_change_percentage.m15: string
data[0].attributes.price_change_percentage.m30: string
data[0].attributes.price_change_percentage.m5: string
data[0].attributes.price_change_percentage: object
data[0].attributes.quote_token_price_base_token: string
data[0].attributes.quote_token_price_usd: string
data[0].attributes.reserve_in_usd: string
data[0].attributes.transactions.h1.buyers: number
data[0].attributes.transactions.h1.buys: number
data[0].attributes.transactions.h1.sellers: number
data[0].attributes.transactions.h1.sells: number
data[0].attributes.transactions.h1.unique_traders: number
data[0].attributes.transactions.h1: object
data[0].attributes.transactions.h24.buyers: number
data[0].attributes.transactions.h24.buys: number
data[0].attributes.transactions.h24.sellers: number
data[0].attributes.transactions.h24.sells: number
data[0].attributes.transactions.h24.unique_traders: number
data[0].attributes.transactions.h24: object
data[0].attributes.transactions.h6.buyers: number
data[0].attributes.transactions.h6.buys: number
data[0].attributes.transactions.h6.sellers: number
data[0].attributes.transactions.h6.sells: number
data[0].attributes.transactions.h6.unique_traders: number
data[0].attributes.transactions.h6: object
data[0].attributes.transactions.m15.buyers: number
data[0].attributes.transactions.m15.buys: number
data[0].attributes.transactions.m15.sellers: number
data[0].attributes.transactions.m15.sells: number
data[0].attributes.transactions.m15.unique_traders: number
data[0].attributes.transactions.m15: object
data[0].attributes.transactions.m30.buyers: number
data[0].attributes.transactions.m30.buys: number
data[0].attributes.transactions.m30.sellers: number
data[0].attributes.transactions.m30.sells: number
data[0].attributes.transactions.m30.unique_traders: number
data[0].attributes.transactions.m30: object
data[0].attributes.transactions.m5.buyers: number
data[0].attributes.transactions.m5.buys: number
data[0].attributes.transactions.m5.sellers: number
data[0].attributes.transactions.m5.sells: number
data[0].attributes.transactions.m5.unique_traders: number
data[0].attributes.transactions.m5: object
data[0].attributes.transactions: object
data[0].attributes.volume_usd.h1: string
data[0].attributes.volume_usd.h24: string
data[0].attributes.volume_usd.h6: string
data[0].attributes.volume_usd.m15: string
data[0].attributes.volume_usd.m30: string
data[0].attributes.volume_usd.m5: string
data[0].attributes.volume_usd: object
data[0].attributes.{key}: string
data[0].attributes: object
data[0].id: string
data[0].relationships.base_token.data.id: string
data[0].relationships.base_token.data.type: string
data[0].relationships.base_token.data: object
data[0].relationships.base_token: object
data[0].relationships.dex.data.id: string
data[0].relationships.dex.data.type: string
data[0].relationships.dex.data: object
data[0].relationships.dex: object
data[0].relationships.quote_token.data.id: string
data[0].relationships.quote_token.data.type: string
data[0].relationships.quote_token.data: object
data[0].relationships.quote_token: object
data[0].relationships: object
data[0].type: string
data[0]: object
```

### Pool data (liquidity, volume, tx counts)
`/onchain/networks/{network}/pools/{address}` — params: `include,include_volume_breakdown`

```
data.attributes.address: string
data.attributes.base_token_price_quote_token: string
data.attributes.base_token_price_usd: string
data.attributes.buy_volume_usd.h1: string
data.attributes.buy_volume_usd.h24: string
data.attributes.buy_volume_usd.h6: string
data.attributes.buy_volume_usd.m15: string
data.attributes.buy_volume_usd.m30: string
data.attributes.buy_volume_usd.m5: string
data.attributes.buy_volume_usd: object
data.attributes.fdv_usd: string
data.attributes.locked_liquidity_percentage: string
data.attributes.market_cap_usd: null
data.attributes.name: string
data.attributes.net_buy_volume_usd.h1: string
data.attributes.net_buy_volume_usd.h24: string
data.attributes.net_buy_volume_usd.h6: string
data.attributes.net_buy_volume_usd.m15: string
data.attributes.net_buy_volume_usd.m30: string
data.attributes.net_buy_volume_usd.m5: string
data.attributes.net_buy_volume_usd: object
data.attributes.pool_created_at: string
data.attributes.pool_fee_percentage: null
data.attributes.pool_name: string
data.attributes.price_change_percentage.h1: string
data.attributes.price_change_percentage.h24: string
data.attributes.price_change_percentage.h6: string
data.attributes.price_change_percentage.m15: string
data.attributes.price_change_percentage.m30: string
data.attributes.price_change_percentage.m5: string
data.attributes.price_change_percentage: object
data.attributes.quote_token_price_base_token: string
data.attributes.quote_token_price_usd: string
data.attributes.reserve_in_usd: string
data.attributes.sell_volume_usd.h1: string
data.attributes.sell_volume_usd.h24: string
data.attributes.sell_volume_usd.h6: string
data.attributes.sell_volume_usd.m15: string
data.attributes.sell_volume_usd.m30: string
data.attributes.sell_volume_usd.m5: string
data.attributes.sell_volume_usd: object
data.attributes.transactions.h1.buyers: number
data.attributes.transactions.h1.buys: number
data.attributes.transactions.h1.sellers: number
data.attributes.transactions.h1.sells: number
data.attributes.transactions.h1.unique_traders: number
data.attributes.transactions.h1: object
data.attributes.transactions.h24.buyers: number
data.attributes.transactions.h24.buys: number
data.attributes.transactions.h24.sellers: number
data.attributes.transactions.h24.sells: number
data.attributes.transactions.h24.unique_traders: number
data.attributes.transactions.h24: object
data.attributes.transactions.h6.buyers: number
data.attributes.transactions.h6.buys: number
data.attributes.transactions.h6.sellers: number
data.attributes.transactions.h6.sells: number
data.attributes.transactions.h6.unique_traders: number
data.attributes.transactions.h6: object
data.attributes.transactions.m15.buyers: number
data.attributes.transactions.m15.buys: number
data.attributes.transactions.m15.sellers: number
data.attributes.transactions.m15.sells: number
data.attributes.transactions.m15.unique_traders: number
data.attributes.transactions.m15: object
data.attributes.transactions.m30.buyers: number
data.attributes.transactions.m30.buys: number
data.attributes.transactions.m30.sellers: number
data.attributes.transactions.m30.sells: number
data.attributes.transactions.m30.unique_traders: number
data.attributes.transactions.m30: object
data.attributes.transactions.m5.buyers: number
data.attributes.transactions.m5.buys: number
data.attributes.transactions.m5.sellers: number
data.attributes.transactions.m5.sells: number
data.attributes.transactions.m5.unique_traders: number
data.attributes.transactions.m5: object
data.attributes.transactions: object
data.attributes.volume_usd.h1: string
data.attributes.volume_usd.h24: string
data.attributes.volume_usd.h6: string
data.attributes.volume_usd.m15: string
data.attributes.volume_usd.m30: string
data.attributes.volume_usd.m5: string
data.attributes.volume_usd: object
data.attributes.{key}: string
data.attributes: object
data.id: string
data.relationships.base_token.data.id: string
data.relationships.base_token.data.type: string
data.relationships.base_token.data: object
data.relationships.base_token: object
data.relationships.dex.data.id: string
data.relationships.dex.data.type: string
data.relationships.dex.data: object
data.relationships.dex: object
data.relationships.quote_token.data.id: string
data.relationships.quote_token.data.type: string
data.relationships.quote_token.data: object
data.relationships.quote_token: object
data.relationships: object
data.type: string
data: object
included: array
included[0].attributes.address: string
included[0].attributes.coingecko_coin_id: null
included[0].attributes.decimals: number
included[0].attributes.image_url: string
included[0].attributes.name: string
included[0].attributes.symbol: string
included[0].attributes: object
included[0].id: string
included[0].type: string
included[0]: object
```

### Token data
`/onchain/networks/{network}/tokens/{address}` — params: `include`

```
data.attributes.address: string
data.attributes.coingecko_coin_id: null
data.attributes.decimals: number
data.attributes.fdv_usd: string
data.attributes.image_url: string
data.attributes.launchpad_details.completed: boolean
data.attributes.launchpad_details.completed_at: string
data.attributes.launchpad_details.graduation_percentage: number
data.attributes.launchpad_details.{key}: string
data.attributes.launchpad_details: object
data.attributes.market_cap_usd: null
data.attributes.name: string
data.attributes.normalized_total_supply: string
data.attributes.price_usd: string
data.attributes.symbol: string
data.attributes.total_reserve_in_usd: string
data.attributes.total_supply: string
data.attributes.volume_usd.h24: string
data.attributes.volume_usd: object
data.attributes: object
data.id: string
data.relationships.top_pools.data: array
data.relationships.top_pools.data[0].id: string
data.relationships.top_pools.data[0].type: string
data.relationships.top_pools.data[0]: object
data.relationships.top_pools: object
data.relationships: object
data.type: string
data: object
included: array
included[0].attributes.address: string
included[0].attributes.base_token_price_quote_token: string
included[0].attributes.base_token_price_usd: string
included[0].attributes.fdv_usd: string
included[0].attributes.market_cap_usd: null
included[0].attributes.name: string
included[0].attributes.pool_created_at: string
included[0].attributes.price_change_percentage.h1: string
included[0].attributes.price_change_percentage.h24: string
included[0].attributes.price_change_percentage.h6: string
included[0].attributes.price_change_percentage.m15: string
included[0].attributes.price_change_percentage.m30: string
included[0].attributes.price_change_percentage.m5: string
included[0].attributes.price_change_percentage: object
included[0].attributes.quote_token_price_base_token: string
included[0].attributes.quote_token_price_usd: string
included[0].attributes.reserve_in_usd: string
included[0].attributes.token_price_usd: string
included[0].attributes.transactions.h1.buyers: number
included[0].attributes.transactions.h1.buys: number
included[0].attributes.transactions.h1.sellers: number
included[0].attributes.transactions.h1.sells: number
included[0].attributes.transactions.h1.unique_traders: number
included[0].attributes.transactions.h1: object
included[0].attributes.transactions.h24.buyers: number
included[0].attributes.transactions.h24.buys: number
included[0].attributes.transactions.h24.sellers: number
included[0].attributes.transactions.h24.sells: number
included[0].attributes.transactions.h24.unique_traders: number
included[0].attributes.transactions.h24: object
included[0].attributes.transactions.h6.buyers: number
included[0].attributes.transactions.h6.buys: number
included[0].attributes.transactions.h6.sellers: number
included[0].attributes.transactions.h6.sells: number
included[0].attributes.transactions.h6.unique_traders: number
included[0].attributes.transactions.h6: object
included[0].attributes.transactions.m15.buyers: number
included[0].attributes.transactions.m15.buys: number
included[0].attributes.transactions.m15.sellers: number
included[0].attributes.transactions.m15.sells: number
included[0].attributes.transactions.m15.unique_traders: number
included[0].attributes.transactions.m15: object
included[0].attributes.transactions.m30.buyers: number
included[0].attributes.transactions.m30.buys: number
included[0].attributes.transactions.m30.sellers: number
included[0].attributes.transactions.m30.sells: number
included[0].attributes.transactions.m30.unique_traders: number
included[0].attributes.transactions.m30: object
included[0].attributes.transactions.m5.buyers: number
included[0].attributes.transactions.m5.buys: number
included[0].attributes.transactions.m5.sellers: number
included[0].attributes.transactions.m5.sells: number
included[0].attributes.transactions.m5.unique_traders: number
included[0].attributes.transactions.m5: object
included[0].attributes.transactions: object
included[0].attributes.volume_usd.h1: string
included[0].attributes.volume_usd.h24: string
included[0].attributes.volume_usd.h6: string
included[0].attributes.volume_usd.m15: string
included[0].attributes.volume_usd.m30: string
included[0].attributes.volume_usd.m5: string
included[0].attributes.volume_usd: object
included[0].attributes.{key}: string
included[0].attributes: object
included[0].id: string
included[0].relationships.base_token.data.id: string
included[0].relationships.base_token.data.type: string
included[0].relationships.base_token.data: object
included[0].relationships.base_token: object
included[0].relationships.dex.data.id: string
included[0].relationships.dex.data.type: string
included[0].relationships.dex.data: object
included[0].relationships.dex: object
included[0].relationships.quote_token.data.id: string
included[0].relationships.quote_token.data.type: string
included[0].relationships.quote_token.data: object
included[0].relationships.quote_token: object
included[0].relationships: object
included[0].type: string
included[0]: object
```

### Top pools for token
`/onchain/networks/{network}/tokens/{address}/pools`

```
data: array
data[0].attributes.address: string
data[0].attributes.base_token_price_quote_token: string
data[0].attributes.base_token_price_usd: string
data[0].attributes.fdv_usd: string
data[0].attributes.market_cap_usd: null
data[0].attributes.name: string
data[0].attributes.pool_created_at: string
data[0].attributes.price_change_percentage.h1: string
data[0].attributes.price_change_percentage.h24: string
data[0].attributes.price_change_percentage.h6: string
data[0].attributes.price_change_percentage.m15: string
data[0].attributes.price_change_percentage.m30: string
data[0].attributes.price_change_percentage.m5: string
data[0].attributes.price_change_percentage: object
data[0].attributes.quote_token_price_base_token: string
data[0].attributes.quote_token_price_usd: string
data[0].attributes.reserve_in_usd: string
data[0].attributes.token_price_usd: string
data[0].attributes.transactions.h1.buyers: number
data[0].attributes.transactions.h1.buys: number
data[0].attributes.transactions.h1.sellers: number
data[0].attributes.transactions.h1.sells: number
data[0].attributes.transactions.h1.unique_traders: number
data[0].attributes.transactions.h1: object
data[0].attributes.transactions.h24.buyers: number
data[0].attributes.transactions.h24.buys: number
data[0].attributes.transactions.h24.sellers: number
data[0].attributes.transactions.h24.sells: number
data[0].attributes.transactions.h24.unique_traders: number
data[0].attributes.transactions.h24: object
data[0].attributes.transactions.h6.buyers: number
data[0].attributes.transactions.h6.buys: number
data[0].attributes.transactions.h6.sellers: number
data[0].attributes.transactions.h6.sells: number
data[0].attributes.transactions.h6.unique_traders: number
data[0].attributes.transactions.h6: object
data[0].attributes.transactions.m15.buyers: number
data[0].attributes.transactions.m15.buys: number
data[0].attributes.transactions.m15.sellers: number
data[0].attributes.transactions.m15.sells: number
data[0].attributes.transactions.m15.unique_traders: number
data[0].attributes.transactions.m15: object
data[0].attributes.transactions.m30.buyers: number
data[0].attributes.transactions.m30.buys: number
data[0].attributes.transactions.m30.sellers: number
data[0].attributes.transactions.m30.sells: number
data[0].attributes.transactions.m30.unique_traders: number
data[0].attributes.transactions.m30: object
data[0].attributes.transactions.m5.buyers: number
data[0].attributes.transactions.m5.buys: number
data[0].attributes.transactions.m5.sellers: number
data[0].attributes.transactions.m5.sells: number
data[0].attributes.transactions.m5.unique_traders: number
data[0].attributes.transactions.m5: object
data[0].attributes.transactions: object
data[0].attributes.volume_usd.h1: string
data[0].attributes.volume_usd.h24: string
data[0].attributes.volume_usd.h6: string
data[0].attributes.volume_usd.m15: string
data[0].attributes.volume_usd.m30: string
data[0].attributes.volume_usd.m5: string
data[0].attributes.volume_usd: object
data[0].attributes.{key}: string
data[0].attributes: object
data[0].id: string
data[0].relationships.base_token.data.id: string
data[0].relationships.base_token.data.type: string
data[0].relationships.base_token.data: object
data[0].relationships.base_token: object
data[0].relationships.dex.data.id: string
data[0].relationships.dex.data.type: string
data[0].relationships.dex.data: object
data[0].relationships.dex: object
data[0].relationships.quote_token.data.id: string
data[0].relationships.quote_token.data.type: string
data[0].relationships.quote_token.data: object
data[0].relationships.quote_token: object
data[0].relationships: object
data[0].type: string
data[0]: object
```

### Token info (security + holders)
`/onchain/networks/{network}/tokens/{address}/info`

```
data.attributes.address: string
data.attributes.banner_image_url: null
data.attributes.categories: array
data.attributes.categories[0]: string
data.attributes.coingecko_coin_id: null
data.attributes.decimals: number
data.attributes.description: string
data.attributes.developer_address: string
data.attributes.developer_holding_percentage: string
data.attributes.discord_url: null
data.attributes.farcaster_url: null
data.attributes.freeze_authority: null
data.attributes.gt_category_ids: array
data.attributes.gt_category_ids[0]: string
data.attributes.gt_score: number
data.attributes.gt_score_details.creation: number
data.attributes.gt_score_details.holders: number
data.attributes.gt_score_details.info: number
data.attributes.gt_score_details.pool: number
data.attributes.gt_score_details.transaction: number
data.attributes.gt_score_details: object
data.attributes.gt_verified: boolean
data.attributes.holders.count: number
data.attributes.holders.distribution_percentage.11_20: string
data.attributes.holders.distribution_percentage.21_40: string
data.attributes.holders.distribution_percentage.rest: string
data.attributes.holders.distribution_percentage.top_10: string
data.attributes.holders.distribution_percentage: object
data.attributes.holders.last_updated: string
data.attributes.holders: object
data.attributes.image.large: string
data.attributes.image.small: string
data.attributes.image.thumb: string
data.attributes.image: object
data.attributes.image_url: string
data.attributes.is_honeypot: string
data.attributes.is_nsfw: boolean
data.attributes.launchpad_details.completed: boolean
data.attributes.launchpad_details.completed_at: string
data.attributes.launchpad_details.graduation_percentage: number
data.attributes.launchpad_details.{key}: string
data.attributes.launchpad_details: object
data.attributes.mint_authority: null
data.attributes.name: string
data.attributes.symbol: string
data.attributes.telegram_handle: null
data.attributes.twitter_handle: string
data.attributes.websites: array
data.attributes.websites[0]: string
data.attributes.zora_url: null
data.attributes: object
data.id: string
data.type: string
data: object
```

### Token price (batch, wSOL + token)
`/onchain/simple/networks/{network}/token_price/{addresses}` — params: `include_market_cap,include_24hr_vol,include_24hr_price_change,include_total_reserve_in_usd`

```
data.attributes.h24_price_change_percentage.{key}: string
data.attributes.h24_price_change_percentage: object
data.attributes.h24_volume_usd.{key}: string
data.attributes.h24_volume_usd: object
data.attributes.market_cap_usd.{key}: string
data.attributes.market_cap_usd: object
data.attributes.token_prices.{key}: string
data.attributes.token_prices: object
data.attributes.total_reserve_in_usd.{key}: string
data.attributes.total_reserve_in_usd: object
data.attributes: object
data.id: string
data.type: string
data: object
```

### Pool OHLCV minute (agg 5)
`/onchain/networks/{network}/pools/{pool}/ohlcv/{timeframe}` — params: `aggregate,limit`

```
data.attributes.ohlcv_list: array
data.attributes.ohlcv_list[0]: array
data.attributes.ohlcv_list[0][0]: number
data.attributes: object
data.id: string
data.type: string
data: object
meta.base.address: string
meta.base.coingecko_coin_id: null
meta.base.name: string
meta.base.symbol: string
meta.base: object
meta.quote.address: string
meta.quote.coingecko_coin_id: string
meta.quote.name: string
meta.quote.symbol: string
meta.quote: object
meta: object
```

### Pool OHLCV hour (agg 1)
`/onchain/networks/{network}/pools/{pool}/ohlcv/{timeframe}` — params: `aggregate,limit`

```
data.attributes.ohlcv_list: array
data.attributes.ohlcv_list[0]: array
data.attributes.ohlcv_list[0][0]: number
data.attributes: object
data.id: string
data.type: string
data: object
meta.base.address: string
meta.base.coingecko_coin_id: null
meta.base.name: string
meta.base.symbol: string
meta.base: object
meta.quote.address: string
meta.quote.coingecko_coin_id: string
meta.quote.name: string
meta.quote.symbol: string
meta.quote: object
meta: object
```

### Pool OHLCV day (agg 1)
`/onchain/networks/{network}/pools/{pool}/ohlcv/{timeframe}` — params: `aggregate,limit`

```
data.attributes.ohlcv_list: array
data.attributes.ohlcv_list[0]: array
data.attributes.ohlcv_list[0][0]: number
data.attributes: object
data.id: string
data.type: string
data: object
meta.base.address: string
meta.base.coingecko_coin_id: null
meta.base.name: string
meta.base.symbol: string
meta.base: object
meta.quote.address: string
meta.quote.coingecko_coin_id: string
meta.quote.name: string
meta.quote.symbol: string
meta.quote: object
meta: object
```

### Pool OHLCV second (Analyst+ per docs)
`/onchain/networks/{network}/pools/{pool}/ohlcv/second` — params: `aggregate,limit`

```
data.attributes.ohlcv_list: array
data.attributes.ohlcv_list[0]: array
data.attributes.ohlcv_list[0][0]: number
data.attributes: object
data.id: string
data.type: string
data: object
meta.base.address: string
meta.base.coingecko_coin_id: null
meta.base.name: string
meta.base.symbol: string
meta.base: object
meta.quote.address: string
meta.quote.coingecko_coin_id: string
meta.quote.name: string
meta.quote.symbol: string
meta.quote: object
meta: object
```

### Token OHLCV hour (Analyst+ per docs)
`/onchain/networks/{network}/tokens/{token}/ohlcv/{timeframe}` — params: `limit`

```
data.attributes.ohlcv_list: array
data.attributes.ohlcv_list[0]: array
data.attributes.ohlcv_list[0][0]: number
data.attributes: object
data.id: string
data.type: string
data: object
meta.base.address: string
meta.base.coingecko_coin_id: null
meta.base.name: string
meta.base.symbol: string
meta.base: object
meta.quote.address: string
meta.quote.coingecko_coin_id: string
meta.quote.name: string
meta.quote.symbol: string
meta.quote: object
meta: object
```

### Pool trades (last 24h)
`/onchain/networks/{network}/pools/{pool}/trades`

```
data: array
data[0].attributes.block_number: number
data[0].attributes.block_timestamp: string
data[0].attributes.from_token_address: string
data[0].attributes.from_token_amount: string
data[0].attributes.is_anomalous: boolean
data[0].attributes.kind: string
data[0].attributes.price_from_in_currency_token: string
data[0].attributes.price_from_in_usd: string
data[0].attributes.price_to_in_currency_token: string
data[0].attributes.price_to_in_usd: string
data[0].attributes.to_token_address: string
data[0].attributes.to_token_amount: string
data[0].attributes.tx_from_address: string
data[0].attributes.tx_hash: string
data[0].attributes.volume_in_usd: string
data[0].attributes: object
data[0].id: string
data[0].type: string
data[0]: object
meta.next_cursor: string
meta: object
```

### Pool trades 7d lookback (Analyst+ per docs)
`/onchain/networks/{network}/pools/{pool}/trades` — params: `trading_period,per_page`

```
data: array
data[0].attributes.block_number: number
data[0].attributes.block_timestamp: string
data[0].attributes.from_token_address: string
data[0].attributes.from_token_amount: string
data[0].attributes.is_anomalous: boolean
data[0].attributes.kind: string
data[0].attributes.price_from_in_currency_token: string
data[0].attributes.price_from_in_usd: string
data[0].attributes.price_to_in_currency_token: string
data[0].attributes.price_to_in_usd: string
data[0].attributes.to_token_address: string
data[0].attributes.to_token_amount: string
data[0].attributes.tx_from_address: string
data[0].attributes.tx_hash: string
data[0].attributes.volume_in_usd: string
data[0].attributes: object
data[0].id: string
data[0].type: string
data[0]: object
meta.next_cursor: string
meta: object
```

### Token trades (Analyst+ per docs)
`/onchain/networks/{network}/tokens/{token}/trades`

```
data: array
data[0].attributes.block_number: number
data[0].attributes.block_timestamp: string
data[0].attributes.from_token_address: string
data[0].attributes.from_token_amount: string
data[0].attributes.is_anomalous: boolean
data[0].attributes.kind: string
data[0].attributes.pool_address: string
data[0].attributes.pool_dex: string
data[0].attributes.price_from_in_currency_token: string
data[0].attributes.price_from_in_usd: string
data[0].attributes.price_to_in_currency_token: string
data[0].attributes.price_to_in_usd: string
data[0].attributes.to_token_address: string
data[0].attributes.to_token_amount: string
data[0].attributes.tx_from_address: string
data[0].attributes.tx_hash: string
data[0].attributes.volume_in_usd: string
data[0].attributes: object
data[0].id: string
data[0].type: string
data[0]: object
meta.next_cursor: string
meta: object
```

### Liquidity events (Analyst+ per docs)
`/onchain/networks/{network}/pools/{pool}/liquidity_events`

```
data: array
meta.next_cursor: null
meta: object
```

### Top holders (Analyst+ per docs)
`/onchain/networks/{network}/tokens/{address}/top_holders` — params: `holders`

```
data.attributes.holders: array
data.attributes.holders[0].address: string
data.attributes.holders[0].amount: string
data.attributes.holders[0].label: string
data.attributes.holders[0].percentage: string
data.attributes.holders[0].rank: number
data.attributes.holders[0].value: string
data.attributes.holders[0]: object
data.attributes.last_updated_at: string
data.attributes: object
data.id: string
data.type: string
data: object
```

### Holders chart (Analyst+ per docs)
`/onchain/networks/{network}/tokens/{address}/holders_chart` — params: `days`

```
data.attributes.token_holders_list: array
data.attributes.token_holders_list[0]: array
data.attributes.token_holders_list[0][0]: string
data.attributes: object
data.id: string
data.type: string
data: object
meta.token.address: string
meta.token.coingecko_coin_id: null
meta.token.name: string
meta.token.symbol: string
meta.token: object
meta: object
```

### Top traders (Beta; Solana coverage unconfirmed)
`/onchain/networks/{network}/tokens/{address}/top_traders` — params: `traders`

```
data.attributes.traders: array
data.attributes.traders[0].address: string
data.attributes.traders[0].average_buy_price_usd: string
data.attributes.traders[0].average_sell_price_usd: string
data.attributes.traders[0].explorer_url: string
data.attributes.traders[0].realized_pnl_usd: string
data.attributes.traders[0].token_balance: string
data.attributes.traders[0].total_buy_count: number
data.attributes.traders[0].total_buy_token_amount: string
data.attributes.traders[0].total_buy_usd: string
data.attributes.traders[0].total_sell_count: number
data.attributes.traders[0].total_sell_token_amount: string
data.attributes.traders[0].total_sell_usd: string
data.attributes.traders[0].unrealized_pnl_usd: string
data.attributes.traders[0]: object
data.attributes: object
data.id: string
data.type: string
data: object
```

### Wallet balances (Analyst+; Solana added 2026-12-01)
`/onchain/wallets/{address}/balances` — params: `networks`

```
data.attributes.balances: array
data.attributes.balances[0].address: string
data.attributes.balances[0].balance: string
data.attributes.balances[0].balance_raw: string
data.attributes.balances[0].coingecko_coin_id: null
data.attributes.balances[0].decimals: number
data.attributes.balances[0].h24_price_change_percentage: string
data.attributes.balances[0].name: string
data.attributes.balances[0].network: string
data.attributes.balances[0].price_usd: string
data.attributes.balances[0].symbol: string
data.attributes.balances[0].token_type: string
data.attributes.balances[0].total_reserve_in_usd: string
data.attributes.balances[0].value_usd: string
data.attributes.balances[0]: object
data.attributes.networks: array
data.attributes.networks[0].holdings: number
data.attributes.networks[0].last_updated_at: string
data.attributes.networks[0].network: string
data.attributes.networks[0].value_usd: string
data.attributes.networks[0]: object
data.attributes.total_holdings: number
data.attributes.total_value_usd: string
data.attributes.wallet_address: string
data.attributes: object
data.id: string
data.type: string
data: object
```

### Wallet trades (Analyst+)
`/onchain/networks/{network}/wallets/{address}/trades`

```
data: array
data[0].attributes.block_number: number
data[0].attributes.block_timestamp: string
data[0].attributes.from_token_address: string
data[0].attributes.from_token_amount: string
data[0].attributes.is_anomalous: boolean
data[0].attributes.kind: string
data[0].attributes.pool_address: string
data[0].attributes.pool_dex: string
data[0].attributes.price_from_in_currency_token: string
data[0].attributes.price_from_in_usd: string
data[0].attributes.price_to_in_currency_token: string
data[0].attributes.price_to_in_usd: string
data[0].attributes.to_token_address: string
data[0].attributes.to_token_amount: string
data[0].attributes.tx_from_address: string
data[0].attributes.tx_hash: string
data[0].attributes.volume_in_usd: string
data[0].attributes: object
data[0].id: string
data[0].type: string
data[0]: object
meta.next_cursor: null
meta: object
```

### Wallet transfers (Analyst+)
`/onchain/networks/{network}/wallets/{address}/transfers`

```
data: array
data[0].attributes.amount: string
data[0].attributes.amount_raw: string
data[0].attributes.block_number: number
data[0].attributes.block_timestamp: string
data[0].attributes.decimals: number
data[0].attributes.direction: string
data[0].attributes.from_address: string
data[0].attributes.name: string
data[0].attributes.symbol: string
data[0].attributes.to_address: string
data[0].attributes.token_address: string
data[0].attributes.tx_hash: string
data[0].attributes: object
data[0].id: string
data[0].type: string
data[0]: object
meta.next_cursor: string
meta: object
```
