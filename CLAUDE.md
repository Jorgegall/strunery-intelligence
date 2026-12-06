@AGENTS.md

# Project rules

- **Product:** Strunery Intelligence, a product of Strunery Inc.
- **Language:** all commit messages, code comments, documentation and README content are written in English.
- **Secrets:** never print the contents of `.env` files or any API key. Only report whether a key is configured.
- **Server-side data:** CoinGecko requests run on the server only. The API key must never reach the browser (no `NEXT_PUBLIC_` prefix).
