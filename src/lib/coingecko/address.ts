// Solana address check shared by the CoinGecko service and page-level validation.
// Pure module (no server-only) so tests and normalizers can import it.
export const SOLANA_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isSolanaAddress(a: unknown): a is string {
  return typeof a === "string" && SOLANA_ADDRESS_RE.test(a);
}
