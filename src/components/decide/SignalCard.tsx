import {
  SIGNAL_LABEL, SIGNAL_MEANING, SIGNAL_MODEL_VERSION, signalThresholdRows, summarizeSignal,
  type ReasonEffect, type SignalAssessment,
} from "@/lib/decide";
import { Attribution } from "@/components/Attribution";
import { dollarPegSignalNote } from "@/lib/issuerNote";
import { LogDecisionButton } from "./LogDecisionButton";
import { SIGNAL_STYLE, SignalShape } from "./SignalShape";

export const SIGNAL_DISCLAIMER =
  "Signal derived from CoinGecko data and the Strunery risk model. A research aid, not investment advice. Missing data is never treated as favourable.";

const EFFECT: Record<ReasonEffect, { label: string; mark: string; cls: string }> = {
  supports: { label: "Met", mark: "+", cls: "text-accent" },
  blocks: { label: "Not met", mark: "×", cls: "text-ink-100" },
  nodata: { label: "No data", mark: "?", cls: "text-ink-500" },
  info: { label: "Context", mark: "·", cls: "text-ink-500" },
};

export interface SignalToken {
  address: string;
  symbol: string | null;
  name: string | null;
  priceUsd: number | null;
}

/**
 * Server-rendered research signal. `dataErrors` lists blocks that failed to load, so the user
 * knows the signal was computed with missing inputs.
 */
export function SignalCard({ assessment: a, token, dataErrors = [] }: { assessment: SignalAssessment; token: SignalToken; dataErrors?: string[] }) {
  const style = SIGNAL_STYLE[a.signal];
  const rules = a.reasons.filter((r) => r.effect !== "info");
  const context = a.reasons.filter((r) => r.effect === "info");
  // Context only: does not change the signal, the rules or the reasons.
  const pegNote = dollarPegSignalNote(token.priceUsd);

  return (
    <section aria-labelledby="signal-title" className="border-t border-graphite-800 pt-10">
      <p className="label-caps">Signal</p>
      <h2 id="signal-title" className="sr-only">Research signal</h2>

      <div className={`mt-5 flex flex-wrap items-center gap-4 border-l-4 py-2 pl-5 ${style.border}`}>
        <SignalShape signal={a.signal} size={22} />
        <div>
          <p className="text-2xl font-medium text-ink-100">
            Signal: <span className={`tracking-[0.06em] ${style.text}`}>{SIGNAL_LABEL[a.signal]}</span>
          </p>
          <p className="mt-0.5 text-[14px] text-ink-300">{SIGNAL_MEANING[a.signal]}</p>
        </div>
      </div>

      <div className="mt-5 max-w-3xl">
        <p className="text-[15px] text-ink-100">Decided by {a.rule.label}</p>
        <p className="mt-1 text-[14px] leading-relaxed text-ink-300">{a.rule.explanation}</p>
        {pegNote && (
          <p className="mt-3 border-l-2 border-graphite-700 pl-4 text-[14px] leading-relaxed break-words text-ink-500">{pegNote}</p>
        )}
      </div>

      {dataErrors.length > 0 && (
        <p role="status" className="mt-4 max-w-3xl border-l-2 border-caution pl-4 text-[14px] text-caution">
          Some inputs are unavailable: {dataErrors.join("; ")}. They count as missing, never as favourable.
        </p>
      )}

      <p className="mt-4 text-[14px] leading-relaxed text-ink-300">{SIGNAL_DISCLAIMER}</p>
      <Attribution derived className="mt-1" />

      <div className="mt-6">
        <p className="label-caps text-ink-500">Reasons</p>
        <ul className="divide-y divide-graphite-800">
          {rules.map((r) => {
            const e = EFFECT[r.effect];
            return (
              <li key={r.id} className="flex gap-3 py-4">
                <span aria-hidden className={`mt-0.5 w-4 shrink-0 text-center font-mono ${e.cls}`}>{e.mark}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] text-ink-100">
                    <span className={`mr-2 text-[13px] font-medium tracking-[0.12em] uppercase ${e.cls}`}>{e.label}</span>
                    {r.label}
                    {r.decisive && <span className="ml-2 border border-graphite-700 px-1.5 py-0.5 text-[12px] tracking-[0.08em] text-ink-300 uppercase">decided the result</span>}
                  </p>
                  <p className="mt-1 text-[14px] text-ink-300">
                    <span className="font-mono">{r.observed}</span>
                    <span className="text-ink-500"> · threshold: </span>
                    <span>{r.threshold}</span>
                  </p>
                  <p className="mt-1 text-[13px] text-ink-500">Source: <span className="font-mono">{r.source}</span></p>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[14px] text-ink-500">
          Context, not scored:{" "}
          {context.map((r, i) => (
            <span key={r.id}>{i > 0 && " · "}{r.label.replace(" (context)", "")} <span className="font-mono text-ink-300">{r.observed}</span></span>
          ))}
        </p>
      </div>

      <div className="mt-6">
        <p className="label-caps text-ink-500">Not evaluated ({a.missing.length})</p>
        {a.missing.length ? (
          <ul className="mt-2 space-y-1 text-[14px]">
            {a.missing.map((m) => (
              <li key={m.id}><span className="text-ink-100">{m.label}:</span> <span className="text-ink-500">{m.reason}</span></li>
            ))}
          </ul>
        ) : <p className="mt-2 text-[14px] text-ink-500">Every signal input had data.</p>}
      </div>

      <details className="group mt-6 border-t border-graphite-800">
        <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-[15px] text-ink-300 hover:text-ink-100">
          How this is calculated
          <span aria-hidden className="text-ink-500 transition-transform group-open:rotate-90">›</span>
        </summary>
        <div className="pb-4">
          <p className="mb-3 text-[14px] text-ink-500">
            The rules run in order and the first that applies decides the signal. This table is generated from the same constants the engine uses. Signal model version {SIGNAL_MODEL_VERSION}, risk model version {a.riskModelVersion}.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[14px]">
              <thead className="border-b border-graphite-800">
                <tr>
                  <th scope="col" className="label-caps px-2.5 py-2 text-left font-medium text-ink-500">Rule</th>
                  <th scope="col" className="label-caps px-2.5 py-2 text-left font-medium text-ink-500">Condition</th>
                  <th scope="col" className="label-caps px-2.5 py-2 text-left font-medium text-ink-500">Signal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-800">
                {signalThresholdRows().map((r) => (
                  <tr key={r.rule}>
                    <td className="px-2.5 py-2 align-top font-mono text-ink-300">{r.rule}</td>
                    <td className="min-w-[16rem] px-2.5 py-2 align-top text-ink-300">{r.condition}</td>
                    <td className="px-2.5 py-2 align-top whitespace-nowrap text-ink-100">{r.result}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>

      <div className="mt-6">
        <LogDecisionButton
          decision={{
            tokenAddress: token.address,
            symbol: token.symbol,
            name: token.name,
            signal: a.signal,
            riskLevel: a.riskLevel,
            priceUsdAtDecision: token.priceUsd,
            reasonsSummary: summarizeSignal(a),
            riskModelVersion: a.riskModelVersion,
            signalModelVersion: a.modelVersion,
          }}
        />
      </div>
    </section>
  );
}
