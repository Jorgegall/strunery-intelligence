<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/strunery-logo-horizontal-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="public/brand/strunery-logo-horizontal-light.svg">
    <img src="public/brand/strunery-logo-horizontal-light.svg" alt="Strunery Intelligence" width="420">
  </picture>
</p>

<p align="center">Strunery Intelligence is a product of Strunery Inc.</p>

# Strunery Intelligence

**Discover. Analyze. Decide.**

On-chain Market Intelligence. A Strunery Inc. product.

## Status

Early foundation. The app shell is in place with four sections: Overview, Discover, Analyze and Decision Log.

CoinGecko is **not connected yet**. The app shows no market data until a real data connection is in place.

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
