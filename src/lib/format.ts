// Display formatting. Missing values always render as an em dash, never as a guess.
export const DASH = "—";

const compactUsd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 });
const usd2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usd4 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 4 });
const int = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const pct = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Large USD amounts (liquidity, volume, FDV) in compact notation. */
export function fmtUsdCompact(v: number | null): string {
  if (v === null) return DASH;
  return v < 1000 ? usd2.format(v) : compactUsd.format(v);
}

/** Token prices: tiny prices keep 4 significant digits instead of rounding to $0.00. */
export function fmtPrice(v: number | null): string {
  if (v === null) return DASH;
  if (v === 0) return usd2.format(0);
  if (v >= 1000) return compactUsd.format(v);
  if (v >= 1) return usd4.format(v);
  return "$" + new Intl.NumberFormat("en-US", { maximumSignificantDigits: 4 }).format(v);
}

export interface Change { text: string; direction: "up" | "down" | "flat" | "none" }

/** Price change with sign and arrow in text. No color is implied. */
export function fmtChange(v: number | null): Change {
  if (v === null) return { text: DASH, direction: "none" };
  if (v > 0) return { text: `▲ +${pct.format(v)}%`, direction: "up" };
  if (v < 0) return { text: `▼ −${pct.format(Math.abs(v))}%`, direction: "down" };
  return { text: `${pct.format(0)}%`, direction: "flat" };
}

export function fmtInt(v: number | null): string {
  return v === null ? DASH : int.format(v);
}

export function fmtAge(hours: number | null): string {
  if (hours === null) return DASH;
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 48) return `${Math.floor(hours)}h`;
  if (hours < 24 * 60) return `${Math.floor(hours / 24)}d`;
  return `${Math.floor(hours / (24 * 30))}mo`;
}

export function fmtDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** e.g. "2026-12-07 14:03:12 UTC" */
export function fmtUtc(ts: number): string {
  return new Date(ts).toISOString().replace("T", " ").replace(/\.\d+Z$/, " UTC");
}

export function shortAddress(a: string): string {
  return a.length > 12 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a;
}

const compactNum = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });

/** Large plain numbers (supply, holder counts) in compact notation. */
export function fmtNumCompact(v: number | null): string {
  if (v === null) return DASH;
  return v < 10_000 ? int.format(v) : compactNum.format(v);
}

/** Percentage as reported, e.g. "12.34%". */
export function fmtPct(v: number | null, digits = 2): string {
  if (v === null) return DASH;
  return `${new Intl.NumberFormat("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v)}%`;
}

/** Parse a date string and show it in UTC; unparseable dates are shown as reported. */
export function fmtDateString(s: string | null): string {
  if (!s) return DASH;
  const t = Date.parse(s);
  return Number.isFinite(t) ? fmtUtc(t) : s;
}

/** Short UTC date and time for chart axes, e.g. "Dec 07, 14:00 UTC". */
export function fmtAxisTime(ts: number, withTime = true): string {
  const d = new Date(ts);
  const date = d.toLocaleDateString("en-US", { month: "short", day: "2-digit", timeZone: "UTC" });
  if (!withTime) return date;
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  return `${date}, ${time} UTC`;
}
