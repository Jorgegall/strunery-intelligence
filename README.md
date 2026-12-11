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

On-chain Market Intelligence. A Strunery Inc. product.

## Status

Working today, with live CoinGecko data (server-side only):

- **Discover**: trending, new and top Solana pools, with filters and sorting.
- **Analyze**: one token in depth: price chart, security fields, holders and main pool.
- **Risk engine**: explainable risk indicators with their thresholds and sources.
- **Signal**: BUY WATCHLIST, WATCH or AVOID with the rule that decided it. A research aid, not investment advice.
- **Decision Log**: decisions stored in the browser only, with price refresh and JSON export.
- **Attribution**: "Data provided by CoinGecko" on every data screen.

Planned: deployment.

## Attribution

Market data shown in the app is provided by CoinGecko: [Data provided by CoinGecko](https://www.coingecko.com/en/api). The attribution appears on every page (footer), next to the live/cached/stale status on every data section, on the Risk and Signal cards ("Derived from data provided by CoinGecko"), on the Decision Log and on the Overview. Strunery Intelligence is not affiliated with or endorsed by CoinGecko.

## Tech stack

Next.js (App Router), React, TypeScript and Tailwind CSS. Requires Node.js 20.9 or later.

## Run locally

```bash
npm install
cp .env.example .env.local   # Windows PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Then open http://localhost:3000.

Add your CoinGecko API key to `.env.local`. That file is excluded from Git, so never commit it or share its contents. The key is read on the server only.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run typecheck` | Check TypeScript types |

## License

MIT © 2026 Strunery Inc. See [LICENSE](LICENSE).
