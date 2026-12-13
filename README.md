<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/strunery-logo-horizontal-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="public/brand/strunery-logo-horizontal-light.svg">
    <img src="public/brand/strunery-logo-horizontal-light.svg" alt="Strunery Intelligence" width="420">
  </picture>
</p>

<p align="center">Strunery Intelligence is a product of Strunery Inc.</p>

<p align="center">Data provided by <a href="https://www.coingecko.com/en/api">CoinGecko</a></p>

# Strunery Intelligence

**Discover. Analyze. Decide.**

A read-only research workspace that turns CoinGecko on-chain data into explainable risk indicators and rule-based signals for Solana long-tail tokens.

**Live demo.** Live app: https://strunery-intelligence.vercel.app

Data provided by [CoinGecko](https://www.coingecko.com/en/api). Strunery Intelligence is not affiliated with or endorsed by CoinGecko.

## What it is

Strunery Intelligence is on-chain market intelligence for Solana long-tail tokens. It is read-only: no custody, no signing, no trades. It is for traders and analysts who need to vet new or thin-liquidity tokens before they spend time or money on them. The problem it addresses: for these tokens the risk is spread across many fields (liquidity, authorities, holder concentration, pool age, price moves) and is hard to see quickly. The app gathers those fields for one token, scores them against stated thresholds and shows exactly why.

## What is different

- **Discovery is only the entry point.** The core is token-level analysis.
- **Explainable risk model.** Every check shows the observed value, the threshold and the CoinGecko field it came from.
- **Missing data is never treated as safe.** A missing or unclear field is "no data", not a pass, and it lowers the coverage figure. Coverage is shown, and too little coverage gives `INSUFFICIENT DATA` instead of `LOW`.
- **Rule-based signals.** `BUY WATCHLIST`, `WATCH` or `AVOID`, always naming the rule that decided it and the inputs behind it.
- **Honest data-state labels.** Every data section says whether it is **Live**, **Cached** (with its age) or **Stale**; a block that failed shows a plain "unavailable"-style message instead of invented numbers.

## Features by module

**Discover** (`/discover`)
- Trending pools (5m, 1h, 6h, 24h windows), new pools, and top pools by 24h volume on Solana.
- Filters: minimum liquidity, minimum 24h volume, maximum pool age, text search (applied to the current page).
- Sortable columns (price, 1h and 24h change, liquidity, volume, FDV, age, buys); missing values always sort last.
- A pool missing the value an active filter needs is excluded, never assumed to pass.
- Response items that fail validation are left out and counted.

**Analyze** (`/analyze`, `/analyze/<address>`)
- Accepts a base58 Solana token address; an invalid address makes no CoinGecko call.
- Token header: price, FDV, market cap (only when reported), liquidity, 24h volume, supply, launchpad status.
- Price chart (1h, 5m or 1d candles): the token's own aggregated OHLCV, with the main pool's OHLCV as a fallback.
- Security: honeypot (as reported), mint and freeze authority, GT score, GT verified, developer address and holding.
- Holders: holders count, top-10 share, top 10 holders with labels, 30-day holder-count sparkline.
- Main pool: the highest-liquidity pool where the token is the base asset.
- Each block loads independently: one failing block does not break the page.

**Risk model** (on every Analyze page)
- 13 checks across Security, Liquidity, Holders, Market and Reputation.
- Overall level `LOW` / `MODERATE` / `HIGH` / `CRITICAL` / `INSUFFICIENT DATA`, with coverage, the list of checks that could not run and why, and the full thresholds table rendered from the same constants as the engine.

**Signal** (on every Analyze page)
- `BUY WATCHLIST` (candidate for a watchlist, not an instruction to buy), `WATCH` or `AVOID`.
- Shows the deciding rule, each reason with observed value, threshold, effect and source, and the missing inputs.
- "Log decision" button with an optional note (up to 280 characters).

**Decision Log** (`/decision-log`)
- Stored in the browser's `localStorage` only; nothing is sent to a server except token addresses when prices are refreshed.
- Each entry keeps signal, risk level, price at decision, reasons summary and model versions.
- Refresh prices (up to 30 tokens per refresh) through the app's own `/api/prices` route, with change since decision and live/cached/stale label.
- Export JSON, delete one entry, clear all (with confirmation).

**Overview** (`/`)
- Module cards, the number of logged decisions, and a live CoinGecko connection check (plan detected, live or cached) with safe error messages.

## Screenshots

![Discover page, Trending view with the 1h window, listing Solana pools](docs/screenshots/01-discover.png)

*Discover, Trending view: Solana pools with price, 1h and 24h change, liquidity, 24h volume, FDV, age and buys/sells. Captured 2026-12-13 from live data provided by CoinGecko.*

![Risk indicators on the Analyze page for Zcash, overall level High, two flagged checks](docs/screenshots/02-risk-high.png)

*Analyze, risk indicators for Zcash: overall level High (12 of 13 checks had data), two flagged checks (mint authority, GT score), each with observed value, threshold and source field. Captured 2026-12-13 from live data provided by CoinGecko.*

![Signal section on the Analyze page for TwoStrangers, result WATCH, with its reasons](docs/screenshots/03-signal.png)

*Analyze, signal for TwoStrangers: WATCH, decided by rule 4, with each reason marked met or not met and its value, threshold and source. Captured 2026-12-13 from live data provided by CoinGecko.*

![Decision Log with two saved decisions and refreshed live prices](docs/screenshots/04-decision-log.png)

*Decision Log: two saved decisions (WATCH and AVOID) with price at decision, live price after "Refresh prices", change since decision and note. Captured 2026-12-13 from live data provided by CoinGecko.*

## How the CoinGecko API is used

Every endpoint the app calls (from `src/lib/coingecko/endpoints.ts` and `src/lib/connection.ts`). Paths are relative to `/api/v3`; the network is always `solana`.

| Endpoint | Used for in the UI | Cache TTL |
| --- | --- | --- |
| `/onchain/networks/solana/trending_pools` | Discover, Trending view | 30s (60s on Demo) |
| `/onchain/networks/solana/new_pools` | Discover, New view | 30s (60s on Demo) |
| `/onchain/networks/solana/pools?sort=h24_volume_usd_desc` | Discover, Top view | 30s (60s on Demo) |
| `/onchain/networks/solana/tokens/{address}?include=top_pools` | Analyze header; liquidity, volume, FDV, market cap for risk and signal | 30s |
| `/onchain/networks/solana/tokens/{address}/info` | Security and holder fields (honeypot, authorities, GT score, developer holding, holders count, top-10 share, launchpad) | 5 min |
| `/onchain/networks/solana/tokens/{address}/pools` | Main pool selection (pool age, 24h change, buys and sells) | 30s |
| `/onchain/networks/solana/tokens/{address}/ohlcv/{timeframe}` | Price chart (token-level series) | 45s / 2 min / 5 min (minute / hour / day) |
| `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` | Price chart fallback when the token series is unavailable | same as above |
| `/onchain/networks/solana/tokens/{address}/top_holders?holders=10` | Top holders list, concentration and largest-holder checks | 10 min |
| `/onchain/networks/solana/tokens/{address}/holders_chart?days=30` | Holder-count chart and 30-day trend check | 10 min |
| `/onchain/simple/networks/solana/token_price/{addresses}` | Decision Log price refresh (via `/api/prices`) | 15s |
| `/simple/price?ids=bitcoin&vs_currencies=usd` | Overview connection check, and plan detection when the plan is set to `auto` | 60s |

`src/lib/coingecko/endpoints.ts` also defines `/key`, `/onchain/networks`, megafilter, pool search, pool details, pool trades and wallet endpoints; the app UI does not call them. `npm run cg:probe` exercises a wider set for verification; the results are in [`docs/coingecko-verified-endpoints.md`](docs/coingecko-verified-endpoints.md).

Key facts:

- **Server-side only.** All calls run in server components or the `/api/prices` route handler. App code imports the client through a `server-only` module, so a client import fails the build.
- **Authentication.** Pro host `https://pro-api.coingecko.com/api/v3` with the `x-cg-pro-api-key` header (Demo: `api.coingecko.com` with `x-cg-demo-api-key`). The key is sent only as a header, never in a URL.
- **Caching.** In-memory cache with the per-endpoint TTLs above (max 600 entries) and de-duplication of identical in-flight requests.
- **Rate limiting.** Token bucket (burst 5; default 200 requests/min on Pro, 30 on Demo, override with `COINGECKO_RPM`), a global cooldown after a 429 that honours `Retry-After`, and up to 3 retries with exponential backoff for 429, 5xx, network errors and timeouts (15s timeout).
- **Stale fallback.** If a request fails, a cached copy up to 10 minutes old is served and labelled **Stale** (not for auth, plan, config or bad-request errors).
- **Safe error mapping.** Errors become fixed, typed messages (config, auth/plan, rate limit, network, upstream). Upstream bodies, headers and the key are never shown; the key is also redacted from any log line.
- **Attribution policy.** "Data provided by CoinGecko", linking to `https://www.coingecko.com/en/api`, appears in the footer of every page, next to the live/cached/stale status of every data section, next to the refreshed prices on the Decision Log and next to the connection status on the Overview. Values computed by the app (Risk and Signal cards) say "Derived from data provided by CoinGecko".

## How Solana is used

Solana is the on-chain data domain. All data comes from CoinGecko's on-chain API for network `solana`.

- **Addresses.** Tokens and pools are SPL / Solana addresses, validated as base58 (32 to 44 characters) before any request.
- **Pools.** Discover lists Solana DEX pools; the DEX of each pool is shown as CoinGecko reports it.
- **SPL authorities.** `mint_authority` and `freeze_authority` from token info are checked: an authority present is a HIGH flag.
- **Holders.** Top holders (with labels), holders count, top-10 share, and the 30-day holder-count trend.
- **Launchpad status.** When CoinGecko reports `launchpad_details`, the app shows whether the launch is completed or its graduation percentage.
- **What it does not do.** The app does not connect a wallet, does not sign or send transactions and makes no Solana RPC calls.

## Risk model and signal rules

Generated from `thresholdRows()` in `src/lib/risk.ts` and `signalThresholdRows()` in `src/lib/decide.ts`, which read the exported `RISK_THRESHOLDS` and `SIGNAL_THRESHOLDS` constants. The app renders the same tables.

**Risk model** (`RISK_MODEL_VERSION` = `"1"`, 13 checks)

| Check | Rule | CoinGecko field |
| --- | --- | --- |
| Honeypot reported | reported "yes" or "true" → CRITICAL | `is_honeypot` |
| Total liquidity | < $10K CRITICAL · < $50K HIGH · < $250K MODERATE | `total_reserve_in_usd` |
| 24h volume to liquidity | > 200× HIGH · > 50× MODERATE | `volume_usd.h24 ÷ total_reserve_in_usd` |
| Mint authority | authority present → HIGH | `mint_authority` |
| Freeze authority | authority present → HIGH | `freeze_authority` |
| Top 10 holder concentration | > 80% HIGH · > 60% MODERATE, using the lower of the reported share and the share excluding holders labelled "lp", "pool", "exchange", "vault", "program", "burn" | `holders.distribution_percentage.top_10`, top holders |
| Largest non-labelled holder | > 30% HIGH · > 15% MODERATE | top holders: `percentage`, `label` |
| Developer holding | > 20% HIGH · > 5% MODERATE | `developer_holding_percentage` |
| Main pool age | < 1h HIGH · < 24h MODERATE | main pool: `pool_created_at` |
| Extreme 24h price move | \|move\| > 1,000% CRITICAL if liquidity < $250K, otherwise HIGH · > 100% MODERATE | main pool: `price_change_percentage.h24` |
| GT score | < 30 HIGH · < 60 MODERATE | `gt_score` |
| Holders count | < 100 HIGH · < 1,000 MODERATE | `holders.count` |
| Holder count trend (30 days) | drop > 30% MODERATE | holders chart |

- **Aggregation.** The overall level is the highest flagged severity; 3 or more flags at one level escalate it one step (MODERATE→HIGH, HIGH→CRITICAL).
- **Coverage.** Coverage = checks with data ÷ 13. Below 40% → `INSUFFICIENT DATA` regardless of flags; no flags gives `LOW` only with at least 60% coverage.
- GT verified is shown for information and is not scored.

**Signal** (`SIGNAL_MODEL_VERSION` = `"1"`). Rules run in order; the first that applies decides.

| Rule | Condition | Result |
| --- | --- | --- |
| 1 | Risk level is CRITICAL or HIGH | AVOID |
| 2 | Risk level is INSUFFICIENT DATA, or total liquidity is missing, or the 24h price change is missing | WATCH (insufficient data) |
| 3 | Risk level LOW, total liquidity ≥ $250K, 24h volume ≥ $50K, 24h price change between +2% and +100% (inclusive), and buys ≥ sells when both counts are known | BUY WATCHLIST |
| 4 | Anything else (for example risk MODERATE, low volume, or flat or negative momentum) | WATCH |

**Not investment advice.** Risk indicators and signals are research aids. `BUY WATCHLIST` means "candidate to add to a watchlist", never an instruction to buy.

## Run it locally

**Requirements:** Node.js 20.9 or later (`engines` in `package.json`; developed on Node 26). The helper scripts that read `.env.local` (`cg:probe`, `security:check`) use `process.loadEnvFile`, which needs Node 20.12 or later. A CoinGecko API key.

1. Clone and install:

   ```bash
   git clone <this-repository-url>
   cd strunery-intelligence
   npm install
   ```

2. Create `.env.local` from the template:

   ```bash
   cp .env.example .env.local
   ```

   Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env.local
   ```

3. Edit `.env.local`:

   ```
   COINGECKO_API_KEY=<your key>
   COINGECKO_API_PLAN=pro
   ```

   - `pro`: paid / Analyst keys. Host `pro-api.coingecko.com`, header `x-cg-pro-api-key`. Needed for the full Analyze page: top holders, holders chart and token-level OHLCV are paid-plan endpoints per CoinGecko's docs.
   - `demo`: free Demo key. Host `api.coingecko.com`, header `x-cg-demo-api-key`. Blocks that need a paid plan show an error message and their risk checks count as "no data".
   - `auto`: detects the plan by trying the Pro host, then Demo. `COINGECKO_PLAN` is also accepted and takes precedence.
   - Never prefix the key with `NEXT_PUBLIC_`: the CoinGecko client refuses to run if a `NEXT_PUBLIC_` variable looks like a CoinGecko key.

4. Start the dev server and open [http://localhost:3000](http://localhost:3000):

   ```bash
   npm run dev
   ```

**No key?** The app still starts. Pages that need data show a fixed message instead of data: Discover and Analyze say "The CoinGecko API key is not configured on the server. Set COINGECKO_API_KEY in .env.local and restart the app.", and the Overview connection check says "No CoinGecko API key is configured on the server. Add COINGECKO_API_KEY to .env.local and restart the app." The Decision Log still opens (it reads `localStorage`), but price refresh fails.

## Tests and checks

| Command | What it does |
| --- | --- |
| `npm test` | Runs all 117 tests (Node test runner via `tsx`) across 9 test files: CoinGecko client, Discover, Analyze, risk, signal, Decision Log, attribution, the prices route and the issuer note. No network and no key needed. |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run security:check` | Checks `.env.local` is git-ignored, no env file is tracked, the key is not in tracked files or recent history, no `NEXT_PUBLIC_` variable exposes it, and the key is not in built client assets (when a build exists). Needs the key in `.env.local` to compare against; never prints it. |
| `npm run security:history` | Scans every commit on every ref for secret patterns. Prints only pattern names, commits and paths. |
| `npm run cg:probe` | Calls CoinGecko live and rewrites `docs/coingecko-verification.json` and `docs/coingecko-verified-endpoints.md` (status, latency, field names and types, no values). Needs `COINGECKO_API_KEY` in `.env.local`; several endpoints need a paid plan. Optional `PROBE_WALLET=<address>`. |

Single suites: `test:cg`, `test:discover`, `test:analyze`, `test:risk`, `test:decide`, `test:attribution`, `test:prices`, `test:issuer-note`.

## Project structure

```
src/
  app/                 Next.js App Router pages: Overview, discover, analyze, decision-log, api/prices
  components/          Shared UI (attribution, status, sidebar) plus analyze/, decide/, discover/, overview/
  lib/
    coingecko/         Server-side client: config, cache, rate limiter, errors, endpoints, address check
    risk.ts            Risk model and thresholds
    decide.ts          Signal rules and thresholds
    decision-log.ts    Decision Log storage (browser localStorage)
    analyze*.ts        Analyze fetchers and response parsing
    discover*.ts       Discover fetcher, parsing, filters and sorting
    prices.ts          /api/prices validation and parsing
tests/                 Unit tests and synthetic fixtures
scripts/               probe-coingecko.ts, security-check.mjs, security-history.mjs
docs/                  CoinGecko endpoint verification (generated by cg:probe)
```

## Known limitations and data quirks

- The holder-count trend comes from CoinGecko's holders chart, which can change between requests; it is reported as received.
- Market cap is null for many pools and tokens. It is shown only when CoinGecko reports it and is never replaced with FDV.
- Thin-liquidity pools can show extreme percentage moves; the risk model flags them, but the numbers are as reported.
- Discover lists pools, not tokens, so the same token can appear in several rows.
- The Decision Log lives in the browser's `localStorage` only: it is per browser and is lost when site data is cleared. Use Export JSON to keep a copy.
- Thresholds are starting values, meant to be tuned. Several field conventions (honeypot and authority values) are based on observed responses and noted as such in the code.
- With a Demo key, paid-only blocks are unavailable and lower the risk coverage.
- No wallet connection and no execution.

## Built during the hackathon

Built from scratch during the hackathon; first commit on 2026-12-05.

## Security

- The CoinGecko key is read on the server only and sent only as a request header; it never reaches the browser.
- The CoinGecko client refuses to run if a `NEXT_PUBLIC_` variable looks like a CoinGecko key.
- `.env.local` (and every `.env*` file except `.env.example`) is git-ignored.
- `npm run security:check` and `npm run security:history` check the working tree, the build output and the full git history for the key and other secret patterns.
- No secrets are committed to the repository.

## Attribution

Market data shown in the app is provided by CoinGecko: [Data provided by CoinGecko](https://www.coingecko.com/en/api). The attribution appears on every page (footer), next to the live/cached/stale status on every data section, on the Risk and Signal cards ("Derived from data provided by CoinGecko"), next to the refreshed prices on the Decision Log and next to the connection status on the Overview. Strunery Intelligence is not affiliated with or endorsed by CoinGecko.

## Tech stack

Next.js (App Router), React, TypeScript, Tailwind CSS and Zod.

## License

MIT © 2026 Strunery Inc. See [LICENSE](LICENSE).

© 2026 Strunery Inc.
