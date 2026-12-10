// CoinGecko attribution, required wherever CoinGecko data is shown.
// Text per CoinGecko's attribution guide and API terms: "Data provided by CoinGecko", linking to
// https://www.coingecko.com/en/api. No wording that implies a partnership or endorsement.
export const COINGECKO_ATTRIBUTION_URL = "https://www.coingecko.com/en/api";

type Props = {
  /** Smaller variant for placement next to status lines. Still readable (13px, text-soft). */
  compact?: boolean;
  /** "Derived from data provided by CoinGecko", for values computed from CoinGecko data. */
  derived?: boolean;
  className?: string;
};

export function Attribution({ compact = false, derived = false, className = "" }: Props) {
  return (
    <p className={`${compact ? "text-[13px]" : "text-[14px]"} text-ink-300 ${className}`}>
      {derived ? "Derived from data provided by " : "Data provided by "}
      <a
        href={COINGECKO_ATTRIBUTION_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-accent underline underline-offset-4 hover:text-accent-light"
      >
        CoinGecko
      </a>
    </p>
  );
}
