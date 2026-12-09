import type { Signal } from "@/lib/decide";

// Signal colours use the brand accent and neutral tones only. The four risk colours stay reserved
// for risk levels. The text label always carries the meaning; the shape is a second, colour-free cue.
export const SIGNAL_STYLE: Record<Signal, { text: string; stroke: string; border: string }> = {
  BUY_WATCHLIST: { text: "text-accent", stroke: "stroke-accent", border: "border-accent" },
  WATCH: { text: "text-ink-300", stroke: "stroke-ink-300", border: "border-ink-500" },
  AVOID: { text: "text-ink-100", stroke: "stroke-ink-100", border: "border-ink-100" },
};

/** BUY WATCHLIST = ring with a plus, WATCH = ring with a dot, AVOID = ring with a slash. Decorative. */
export function SignalShape({ signal, size = 16 }: { signal: Signal; size?: number }) {
  const cls = SIGNAL_STYLE[signal].stroke;
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 16 16" className="shrink-0" fill="none" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="8" cy="8" r="6.6" className={cls} />
      {signal === "BUY_WATCHLIST" && <path d="M8 4.6 V11.4 M4.6 8 H11.4" className={cls} />}
      {signal === "WATCH" && <circle cx="8" cy="8" r="2" className="fill-ink-300 stroke-ink-300" />}
      {signal === "AVOID" && <path d="M3.4 12.6 L12.6 3.4" className={cls} />}
    </svg>
  );
}
