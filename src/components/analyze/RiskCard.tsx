import { Attribution } from "@/components/Attribution";
import { PEG_PRICE_MAX_USD, PEG_PRICE_MIN_USD, issuerControlNote } from "@/lib/issuerNote";
import {
  RISK_MODEL_VERSION, sortBySeverity, thresholdRows, type Finding, type RiskAssessment, type RiskLevel, type Severity,
} from "@/lib/risk";

// Fixed risk colours (globals.css tokens). Always paired with a text label and a distinct shape.
const STYLE: Record<Severity, { text: string; fill: string; border: string }> = {
  LOW: { text: "text-risk-low", fill: "fill-risk-low", border: "border-risk-low" },
  MODERATE: { text: "text-risk-moderate", fill: "fill-risk-moderate", border: "border-risk-moderate" },
  HIGH: { text: "text-risk-high", fill: "fill-risk-high", border: "border-risk-high" },
  CRITICAL: { text: "text-risk-critical", fill: "fill-risk-critical", border: "border-risk-critical" },
};

const LABEL: Record<RiskLevel, string> = {
  LOW: "Low", MODERATE: "Moderate", HIGH: "High", CRITICAL: "Critical", INSUFFICIENT_DATA: "Insufficient data",
};

/** LOW = circle, MODERATE = diamond, HIGH = triangle, CRITICAL = square. Decorative: the label carries the meaning. */
export function RiskShape({ level, size = 14 }: { level: Severity; size?: number }) {
  const cls = STYLE[level].fill;
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 16 16" className="shrink-0">
      {level === "LOW" && <circle cx="8" cy="8" r="7" className={cls} />}
      {level === "MODERATE" && <path d="M8 0.5 L15.5 8 L8 15.5 L0.5 8 Z" className={cls} />}
      {level === "HIGH" && <path d="M8 1 L15.5 15 L0.5 15 Z" className={cls} />}
      {level === "CRITICAL" && <rect x="1" y="1" width="14" height="14" className={cls} />}
    </svg>
  );
}

function FindingRow({ f }: { f: Finding }) {
  return (
    <li className="flex gap-3 py-4">
      <span className="mt-1.5">{f.severity ? <RiskShape level={f.severity} size={12} /> : null}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] text-ink-100">
          {f.severity && <span className="mr-2 text-[13px] font-medium tracking-[0.12em] uppercase text-ink-300">{LABEL[f.severity]}</span>}
          {f.title}
        </p>
        <p className="mt-1 text-[14px] text-ink-300">
          <span className="font-mono">{f.value}</span>
          <span className="text-ink-500"> · threshold: </span>
          <span>{f.threshold}</span>
        </p>
        <p className="mt-1 text-[14px] leading-relaxed text-ink-500">{f.explanation}</p>
        <p className="mt-1 text-[13px] text-ink-500">Source: <span className="font-mono">{f.source}</span></p>
      </div>
    </li>
  );
}

function Disclosure({ summary, children }: { summary: string; children: React.ReactNode }) {
  return (
    <details className="group border-t border-graphite-800">
      <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-[15px] text-ink-300 hover:text-ink-100">
        {summary}
        <span aria-hidden className="text-ink-500 transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

/** Server-rendered summary of the explainable risk indicators. */
export function RiskCard({ assessment: a, priceUsd = null }: { assessment: RiskAssessment; priceUsd?: number | null }) {
  const flagged = sortBySeverity(a.findings.filter((f) => f.status === "flag"));
  // Context only: does not change the level, the flags or the coverage.
  const issuerNote = issuerControlNote(a.findings, priceUsd);
  const passed = a.findings.filter((f) => f.status === "pass");
  const insufficient = a.level === "INSUFFICIENT_DATA";
  const levelStyle = insufficient ? null : STYLE[a.level as Severity];

  return (
    <section aria-labelledby="risk-title" className="border-t border-graphite-800 pt-10">
      <p className="label-caps">Risk indicators</p>
      <h2 id="risk-title" className="sr-only">Risk indicators</h2>

      <div className={`mt-5 flex flex-wrap items-center gap-4 border-l-4 py-2 pl-5 ${levelStyle ? levelStyle.border : "border-graphite-700"}`}>
        {insufficient ? (
          <svg aria-hidden width="22" height="22" viewBox="0 0 16 16" className="shrink-0">
            <circle cx="8" cy="8" r="6.5" fill="none" strokeWidth="1.5" strokeDasharray="2 2" className="stroke-ink-500" />
          </svg>
        ) : (
          <RiskShape level={a.level as Severity} size={22} />
        )}
        <div>
          <p className="text-2xl font-medium text-ink-100">
            {insufficient ? "Insufficient data" : <>Overall level: <span className={levelStyle!.text}>{LABEL[a.level]}</span></>}
          </p>
          <p className="mt-0.5 text-[14px] text-ink-500">
            {a.checksWithData} of {a.totalChecks} checks had data ({Math.round(a.coverage * 100)}% coverage)
            {insufficient && " — too little data to assign a level."}
          </p>
        </div>
      </div>

      <p className="mt-4 text-[14px] leading-relaxed text-ink-300">
        Risk indicators derived from CoinGecko data. Not investment advice. Missing data is never treated as safe.
      </p>
      <Attribution derived className="mt-1" />

      <div className="mt-6">
        <p className="label-caps text-ink-500">Flagged ({flagged.length})</p>
        {flagged.length ? (
          <ul className="divide-y divide-graphite-800">{flagged.map((f) => <FindingRow key={f.id} f={f} />)}</ul>
        ) : (
          <p className="mt-2 text-[14px] text-ink-500">No check was flagged{a.notEvaluated.length ? `, but ${a.notEvaluated.length} could not be evaluated` : ""}.</p>
        )}
        {issuerNote && (
          <p className="mt-2 max-w-3xl border-l-2 border-graphite-700 pl-4 text-[14px] leading-relaxed break-words text-ink-500">
            {issuerNote}
          </p>
        )}
      </div>

      <ul className="mt-4 text-[14px] text-ink-500">
        {a.info.map((i) => (
          <li key={i.label}>{i.label}: <span className="text-ink-300">{i.value}</span> <span className="text-[13px]">({i.source})</span></li>
        ))}
      </ul>

      <div className="mt-6">
        <Disclosure summary={`Passed checks (${passed.length})`}>
          {passed.length ? (
            <ul className="divide-y divide-graphite-800">
              {passed.map((f) => (
                <li key={f.id} className="py-3 text-[14px]">
                  <p className="text-ink-100">{f.title}: <span className="font-mono text-ink-300">{f.value}</span></p>
                  <p className="text-ink-500">Threshold: {f.threshold}. {f.explanation}</p>
                  <p className="text-[13px] text-ink-500">Source: <span className="font-mono">{f.source}</span></p>
                </li>
              ))}
            </ul>
          ) : <p className="text-[14px] text-ink-500">No check passed.</p>}
        </Disclosure>
        <Disclosure summary={`Not evaluated, no data (${a.notEvaluated.length})`}>
          {a.notEvaluated.length ? (
            <ul className="divide-y divide-graphite-800">
              {a.notEvaluated.map((n) => (
                <li key={n.id} className="py-3 text-[14px]">
                  <p className="text-ink-100">{n.title}</p>
                  <p className="text-ink-500">{n.reason} Not counted as a pass.</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-[14px] text-ink-500">Every check had data.</p>}
        </Disclosure>
        <Disclosure summary="How this is calculated">
          <p className="mb-3 text-[14px] text-ink-500">
            Each check compares one CoinGecko field with a fixed threshold. This table is generated from the same constants the engine uses. Model version {RISK_MODEL_VERSION}.
          </p>
          <p className="mb-3 text-[14px] text-ink-500">
            Issuer-controls note: shown under the flagged list when Mint authority and/or Freeze authority is flagged and the token price is between {PEG_PRICE_MIN_USD} and {PEG_PRICE_MAX_USD} USD (inclusive). It is context only and does not change the level, the flags or the coverage.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[14px]">
              <thead className="border-b border-graphite-800">
                <tr>
                  <th scope="col" className="label-caps px-2.5 py-2 text-left font-medium text-ink-500">Check</th>
                  <th scope="col" className="label-caps px-2.5 py-2 text-left font-medium text-ink-500">Rule</th>
                  <th scope="col" className="label-caps px-2.5 py-2 text-left font-medium text-ink-500">Source field</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-800">
                {thresholdRows().map((r) => (
                  <tr key={r.check}>
                    <td className="px-2.5 py-2 align-top text-ink-100">{r.check}</td>
                    <td className="min-w-[16rem] px-2.5 py-2 align-top text-ink-300">{r.rule}</td>
                    <td className="px-2.5 py-2 align-top font-mono text-[13px] text-ink-500">{r.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Disclosure>
      </div>
    </section>
  );
}
