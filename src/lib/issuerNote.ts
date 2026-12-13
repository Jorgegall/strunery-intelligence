// Explanatory notes for issuer-controlled, dollar-pegged tokens.
// Pure functions: they only read the risk findings and the price already fetched.
// They never change the risk level, the flags, the coverage or the signal.
import { SIGNAL_THRESHOLDS } from "./decide";
import type { Finding } from "./risk";

/** Lower bound (inclusive) of the USD price range treated as a dollar-pegged profile. */
export const PEG_PRICE_MIN_USD = 0.95;
/** Upper bound (inclusive) of the USD price range treated as a dollar-pegged profile. */
export const PEG_PRICE_MAX_USD = 1.05;

/** Risk finding ids that represent issuer controls. */
export const ISSUER_CONTROL_FINDING_IDS = ["mint_authority", "freeze_authority"] as const;

export const ISSUER_CONTROL_NOTE =
  "Issuer controls. This token trades near 1 USD. Mint and freeze authority are common in issuer-run stablecoins, where the issuer can create tokens and freeze accounts by design. The flags stay because they mean you trust the issuer. This tool cannot verify who the issuer is, its reserves or its licences.";

const { min: changeMin, max: changeMax } = SIGNAL_THRESHOLDS.change24hPct;
export const DOLLAR_PEG_SIGNAL_NOTE =
  `Dollar-pegged token. The Signal looks for momentum candidates (a 24h move of +${changeMin}% to +${changeMax}%), which does not describe a token meant to stay near 1 USD. Read it as a risk check, not as a trading view.`;

/** True when the USD price is known, finite and inside [PEG_PRICE_MIN_USD, PEG_PRICE_MAX_USD]. */
export function isDollarPegged(priceUsd: number | null | undefined): boolean {
  return typeof priceUsd === "number" && Number.isFinite(priceUsd)
    && priceUsd >= PEG_PRICE_MIN_USD && priceUsd <= PEG_PRICE_MAX_USD;
}

/** True when the findings contain a flagged mint and/or freeze authority check. */
export function hasIssuerControlFlag(findings: readonly Pick<Finding, "id" | "status">[]): boolean {
  return findings.some((f) => f.status === "flag" && (ISSUER_CONTROL_FINDING_IDS as readonly string[]).includes(f.id));
}

/** The issuer-control note, or null when the token has no such flag or is not dollar-pegged. */
export function issuerControlNote(
  findings: readonly Pick<Finding, "id" | "status">[],
  priceUsd: number | null | undefined,
): string | null {
  return hasIssuerControlFlag(findings) && isDollarPegged(priceUsd) ? ISSUER_CONTROL_NOTE : null;
}

/** The Signal-section note for dollar-pegged tokens, or null. */
export function dollarPegSignalNote(priceUsd: number | null | undefined): string | null {
  return isDollarPegged(priceUsd) ? DOLLAR_PEG_SIGNAL_NOTE : null;
}
