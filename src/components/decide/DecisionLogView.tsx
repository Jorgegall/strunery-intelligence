"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Attribution } from "@/components/Attribution";
import { SIGNAL_LABEL } from "@/lib/decide";
import {
  DECISION_LOG_EVENT, DECISION_LOG_KEY, changeSinceDecision, loadDecisionLog, saveDecisionLog, serializeDecisionLog,
  type DecisionEntry,
} from "@/lib/decision-log";
import { fmtDateString, fmtPrice, fmtUtc, shortAddress } from "@/lib/format";
import type { PriceRow } from "@/lib/prices";
import { MAX_PRICE_ADDRESSES } from "@/lib/prices";
import { SignalShape } from "./SignalShape";

const RISK_LABEL: Record<DecisionEntry["riskLevel"], string> = {
  LOW: "Low", MODERATE: "Moderate", HIGH: "High", CRITICAL: "Critical", INSUFFICIENT_DATA: "Insufficient data",
};
const SOURCE_LABEL: Record<PriceRow["source"], string> = { live: "live", cache: "cached", stale: "stale" };

type LoadState = { kind: "loading" } | { kind: "unavailable" } | { kind: "ready"; entries: DecisionEntry[]; ignored: number };
type PriceState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; prices: Map<string, PriceRow>; truncated: boolean };

const pctFmt = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const plainPct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${pctFmt.format(Math.abs(v))}%`;

export function DecisionLogView() {
  const [log, setLog] = useState<LoadState>({ kind: "loading" });
  const [prices, setPrices] = useState<PriceState>({ kind: "idle" });
  const [confirmClear, setConfirmClear] = useState(false);
  const [writeError, setWriteError] = useState(false);

  const reload = useCallback(() => {
    const r = loadDecisionLog();
    setLog(r ? { kind: "ready", entries: r.entries, ignored: r.ignored } : { kind: "unavailable" });
  }, []);

  useEffect(() => {
    reload();
    const onStorage = (e: StorageEvent) => { if (e.key === null || e.key === DECISION_LOG_KEY) reload(); };
    window.addEventListener("storage", onStorage);
    window.addEventListener(DECISION_LOG_EVENT, reload);
    return () => { window.removeEventListener("storage", onStorage); window.removeEventListener(DECISION_LOG_EVENT, reload); };
  }, [reload]);

  const entries = log.kind === "ready" ? log.entries : [];

  function persist(next: DecisionEntry[]) {
    const ok = saveDecisionLog(next);
    setWriteError(!ok);
    if (ok) reload();
  }

  async function refreshPrices() {
    const unique = [...new Set(entries.map((e) => e.tokenAddress))];
    if (!unique.length) return;
    const batch = unique.slice(0, MAX_PRICE_ADDRESSES);
    setPrices({ kind: "loading" });
    try {
      const res = await fetch(`/api/prices?addresses=${encodeURIComponent(batch.join(","))}`, { cache: "no-store" });
      const body: unknown = await res.json().catch(() => null);
      if (!res.ok || !body || typeof body !== "object" || !("prices" in body) || !Array.isArray(body.prices)) {
        const msg = body && typeof body === "object" && "error" in body && body.error && typeof body.error === "object" && "message" in body.error && typeof body.error.message === "string"
          ? body.error.message : "Prices could not be loaded. Try again shortly.";
        setPrices({ kind: "error", message: msg });
        return;
      }
      const map = new Map<string, PriceRow>();
      for (const p of body.prices as PriceRow[]) if (p && typeof p.address === "string") map.set(p.address, p);
      setPrices({ kind: "ready", prices: map, truncated: unique.length > batch.length });
    } catch {
      setPrices({ kind: "error", message: "Prices could not be loaded (network error). Try again shortly." });
    }
  }

  function exportJson() {
    const blob = new Blob([serializeDecisionLog(entries)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `strunery-decision-log-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const notice = (
    <p className="max-w-2xl border-l-2 border-graphite-700 pl-4 text-[14px] text-ink-300">
      Stored in this browser only. Clearing site data removes it. Nothing is sent to any server.
      <span className="block text-ink-500">Refreshing prices sends only the token addresses to this app&apos;s own server, which asks CoinGecko. Your notes never leave the browser.</span>
    </p>
  );

  if (log.kind === "loading") {
    return <div aria-busy="true">{notice}<p role="status" className="mt-6 text-[14px] text-ink-500">Reading the Decision Log from this browser…</p></div>;
  }
  if (log.kind === "unavailable") {
    return (
      <div>
        {notice}
        <p role="alert" className="mt-6 max-w-2xl border-l-2 border-caution pl-4 text-[14px] text-caution">
          This browser does not allow local storage here (private mode or blocked site data), so the Decision Log cannot be read or saved.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {notice}
      {log.ignored > 0 && (
        <p role="status" className="text-[14px] text-caution">
          {log.ignored} stored {log.ignored === 1 ? "entry was" : "entries were"} unreadable and skipped. They stay in storage until the log is next saved.
        </p>
      )}
      {writeError && <p role="alert" className="text-[14px] text-caution">The change could not be saved: this browser blocked local storage.</p>}

      {entries.length === 0 ? (
        <section className="max-w-2xl border-t border-graphite-800 pt-8">
          <p className="text-ink-100">No decisions recorded yet</p>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-500">
            Open a token from <Link href="/discover" className="text-accent underline-offset-4 hover:underline">Discover</Link>, review its risk and signal on the Analyze page, then use “Log this decision”.
          </p>
        </section>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={refreshPrices} disabled={prices.kind === "loading"} className="tap border border-accent px-4 py-2 text-[14px] text-accent hover:bg-accent hover:text-graphite-950 disabled:opacity-60">
              {prices.kind === "loading" ? "Refreshing prices…" : "Refresh prices"}
            </button>
            <button type="button" onClick={exportJson} className="tap border border-graphite-700 px-4 py-2 text-[14px] text-ink-300 hover:text-ink-100">Export JSON</button>
            {!confirmClear ? (
              <button type="button" onClick={() => setConfirmClear(true)} className="tap border border-graphite-700 px-4 py-2 text-[14px] text-ink-300 hover:text-ink-100">Clear all</button>
            ) : (
              <span role="group" aria-label="Confirm clearing the Decision Log" className="flex flex-wrap items-center gap-3 border-l-2 border-caution pl-3">
                <span className="text-[14px] text-ink-100">Delete all {entries.length} entries from this browser?</span>
                <button type="button" onClick={() => { persist([]); setConfirmClear(false); setPrices({ kind: "idle" }); }} className="tap border border-caution px-3 py-1.5 text-[14px] text-caution hover:bg-caution hover:text-graphite-950">Yes, clear all</button>
                <button type="button" onClick={() => setConfirmClear(false)} className="tap border border-graphite-700 px-3 py-1.5 text-[14px] text-ink-300 hover:text-ink-100">Cancel</button>
              </span>
            )}
          </div>

          <div role="status" className="text-[14px]">
            {prices.kind === "error" && <p className="text-caution">{prices.message}</p>}
            {prices.kind === "ready" && prices.truncated && <p className="text-ink-500">Prices were refreshed for the first {MAX_PRICE_ADDRESSES} tokens only.</p>}
            {prices.kind === "ready" && <Attribution compact />}
            {prices.kind === "idle" && <p className="text-ink-500">Current prices are not loaded. Use “Refresh prices” to compare with the price at decision.</p>}
          </div>

          {/* Below 1280px windows: one stacked card per entry. */}
          <ul className="flex flex-col gap-4 xl:hidden" aria-label="Recorded decisions, newest first">
            {entries.map((e) => (
              <Card key={e.id} e={e} prices={prices} onDelete={() => persist(entries.filter((x) => x.id !== e.id))} />
            ))}
          </ul>

          {/* 1280px and wider: fixed-layout table sized so every column fits without scrolling. */}
          <div className="discover-wide hidden xl:block">
            <table className="w-full table-fixed border-collapse text-[13.5px]">
              <caption className="sr-only">Recorded decisions, newest first</caption>
              <colgroup>
                <col className="w-[6rem]" />
                <col className="w-[7.5rem]" />
                <col className="w-[8.5rem]" />
                <col className="w-[7rem]" />
                <col className="w-[6.5rem]" />
                <col className="w-[8rem]" />
                <col />
                <col className="w-[4.5rem]" />
              </colgroup>
              <thead className="border-b border-graphite-800">
                <tr>
                  {[["Logged", "Logged (UTC)"], ["Token", "Token"], ["Signal", "Signal"], ["Risk", "Risk level"], ["At decision", "Price at decision"], ["Now", "Price now and change since decision"], ["Note", "Note"]].map(([h, title]) => (
                    <th key={h} scope="col" title={title} className="label-caps px-2 py-2 text-left font-medium tracking-[0.12em] text-ink-500">{h}</th>
                  ))}
                  <th scope="col" className="px-2 py-2"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-graphite-800">
                {entries.map((e) => (
                  <Row key={e.id} e={e} prices={prices} onDelete={() => persist(entries.filter((x) => x.id !== e.id))} />
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[13px] text-ink-500">Prices from CoinGecko via this app&apos;s server. Change since decision is a plain percentage, not a return on any position.</p>
        </>
      )}
    </div>
  );
}

/** "2026-12-09 14:03:12 UTC" → ["2026-12-09", "14:03"]. */
function splitLogged(iso: string): [string, string] {
  const s = fmtDateString(iso);
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/.exec(s);
  return m ? [m[1]!, m[2]!] : [s, ""];
}

const tokenLabel = (e: DecisionEntry) => e.symbol ?? e.name ?? shortAddress(e.tokenAddress);
const deleteLabel = (e: DecisionEntry) => `Delete the decision on ${tokenLabel(e)} logged ${e.loggedAt}`;

function SignalLabel({ e }: { e: DecisionEntry }) {
  return (
    <>
      <span className="flex items-start gap-1.5 text-ink-100"><SignalShape signal={e.signal} size={13} /><span className="-mt-0.5 leading-snug">{SIGNAL_LABEL[e.signal]}</span></span>
      <span className="block text-[12.5px] text-ink-500" title={e.reasonsSummary}>model v{e.signalModelVersion}</span>
    </>
  );
}

function RiskLabel({ e }: { e: DecisionEntry }) {
  return (
    <>
      <span className="text-ink-300">{RISK_LABEL[e.riskLevel]}</span>
      <span className="block text-[12.5px] text-ink-500">model v{e.riskModelVersion}</span>
    </>
  );
}

/** Price now, change since decision and live/cached/stale label, or a clear placeholder. */
function PriceNow({ e, prices }: { e: DecisionEntry; prices: PriceState }) {
  if (prices.kind === "loading") return <span className="text-ink-500">loading…</span>;
  if (prices.kind !== "ready") return <span className="text-ink-500">not loaded</span>;
  const p = prices.prices.get(e.tokenAddress);
  const now = p?.priceUsd ?? null;
  if (!p || now === null) return <span className="text-ink-500">unavailable</span>;
  const change = changeSinceDecision(e.priceUsdAtDecision, now);
  return (
    <>
      <span className="font-mono text-ink-100">{fmtPrice(now)}</span>
      <span className="block text-[12.5px] text-ink-500">
        {change === null ? "change unavailable" : <span className="font-mono text-ink-300">{plainPct(change)}</span>}
        {" · "}
        <span className={p.source === "stale" ? "text-caution" : undefined}>{SOURCE_LABEL[p.source]}</span>
        <span className="sr-only">, fetched {fmtUtc(Date.parse(p.fetchedAt))}</span>
      </span>
    </>
  );
}

const priceAt = (e: DecisionEntry) => (e.priceUsdAtDecision === null ? "unavailable" : fmtPrice(e.priceUsdAtDecision));

function Row({ e, prices, onDelete }: { e: DecisionEntry; prices: PriceState; onDelete: () => void }) {
  const [date, time] = splitLogged(e.loggedAt);
  return (
    <tr className="align-top">
      <td className="px-2 py-3 font-mono text-[12.5px] text-ink-300">{date}<span className="block text-ink-500">{time}</span></td>
      <td className="px-2 py-3 break-words">
        <Link href={`/analyze/${e.tokenAddress}`} className="text-ink-100 underline-offset-4 hover:text-accent hover:underline">{tokenLabel(e)}</Link>
        <span className="block font-mono text-[12.5px] text-ink-500">{shortAddress(e.tokenAddress)}</span>
      </td>
      <td className="px-2 py-3"><SignalLabel e={e} /></td>
      <td className="px-2 py-3"><RiskLabel e={e} /></td>
      <td className="px-2 py-3 font-mono break-words text-ink-300">{priceAt(e)}</td>
      <td className="px-2 py-3 break-words"><PriceNow e={e} prices={prices} /></td>
      <td className="px-2 py-3 break-words whitespace-pre-line text-ink-300">{e.note ?? <span className="text-ink-500">—</span>}</td>
      <td className="px-2 py-3 text-right">
        <button type="button" onClick={onDelete} aria-label={deleteLabel(e)} className="text-[13px] text-ink-500 underline-offset-4 hover:text-ink-100 hover:underline">Delete</button>
      </td>
    </tr>
  );
}

function Card({ e, prices, onDelete }: { e: DecisionEntry; prices: PriceState; onDelete: () => void }) {
  const [date, time] = splitLogged(e.loggedAt);
  const label = "label-caps text-ink-500 tracking-[0.12em]";
  return (
    <li className="border border-graphite-800 p-4 text-[14px]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <Link href={`/analyze/${e.tokenAddress}`} className="tap -my-2 text-[15px] text-ink-100 underline-offset-4 hover:text-accent hover:underline">{tokenLabel(e)}</Link>
          <span className="ml-2 font-mono text-[12.5px] text-ink-500">{shortAddress(e.tokenAddress)}</span>
        </div>
        <span className="font-mono text-[12.5px] text-ink-500">{date} {time} UTC</span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
        <div><dt className={label}>Signal</dt><dd className="mt-1"><SignalLabel e={e} /></dd></div>
        <div><dt className={label}>Risk</dt><dd className="mt-1"><RiskLabel e={e} /></dd></div>
        <div><dt className={label}>At decision</dt><dd className="mt-1 font-mono break-words text-ink-300">{priceAt(e)}</dd></div>
        <div><dt className={label}>Now</dt><dd className="mt-1 break-words"><PriceNow e={e} prices={prices} /></dd></div>
        {e.note && <div className="col-span-2"><dt className={label}>Note</dt><dd className="mt-1 break-words whitespace-pre-line text-ink-300">{e.note}</dd></div>}
      </dl>
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onDelete} aria-label={deleteLabel(e)} className="tap border border-graphite-700 px-3 py-1.5 text-[13px] text-ink-300 hover:text-ink-100">Delete</button>
      </div>
    </li>
  );
}
