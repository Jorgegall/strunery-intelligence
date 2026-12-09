"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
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
            <button type="button" onClick={refreshPrices} disabled={prices.kind === "loading"} className="border border-accent px-4 py-2 text-[14px] text-accent hover:bg-accent hover:text-graphite-950 disabled:opacity-60">
              {prices.kind === "loading" ? "Refreshing prices…" : "Refresh prices"}
            </button>
            <button type="button" onClick={exportJson} className="border border-graphite-700 px-4 py-2 text-[14px] text-ink-300 hover:text-ink-100">Export JSON</button>
            {!confirmClear ? (
              <button type="button" onClick={() => setConfirmClear(true)} className="border border-graphite-700 px-4 py-2 text-[14px] text-ink-300 hover:text-ink-100">Clear all</button>
            ) : (
              <span role="group" aria-label="Confirm clearing the Decision Log" className="flex flex-wrap items-center gap-3 border-l-2 border-caution pl-3">
                <span className="text-[14px] text-ink-100">Delete all {entries.length} entries from this browser?</span>
                <button type="button" onClick={() => { persist([]); setConfirmClear(false); setPrices({ kind: "idle" }); }} className="border border-caution px-3 py-1.5 text-[14px] text-caution hover:bg-caution hover:text-graphite-950">Yes, clear all</button>
                <button type="button" onClick={() => setConfirmClear(false)} className="border border-graphite-700 px-3 py-1.5 text-[14px] text-ink-300 hover:text-ink-100">Cancel</button>
              </span>
            )}
          </div>

          <div role="status" className="text-[14px]">
            {prices.kind === "error" && <p className="text-caution">{prices.message}</p>}
            {prices.kind === "ready" && prices.truncated && <p className="text-ink-500">Prices were refreshed for the first {MAX_PRICE_ADDRESSES} tokens only.</p>}
            {prices.kind === "idle" && <p className="text-ink-500">Current prices are not loaded. Use “Refresh prices” to compare with the price at decision.</p>}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] border-collapse text-[14px]">
              <caption className="sr-only">Recorded decisions, newest first</caption>
              <thead className="border-b border-graphite-800">
                <tr>
                  {["Logged (UTC)", "Token", "Signal", "Risk", "Price at decision", "Price now", "Note", ""].map((h, i) => (
                    <th key={i} scope="col" className="label-caps px-2.5 py-2 text-left font-medium whitespace-nowrap text-ink-500">{h || <span className="sr-only">Actions</span>}</th>
                  ))}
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

function Row({ e, prices, onDelete }: { e: DecisionEntry; prices: PriceState; onDelete: () => void }) {
  const p = prices.kind === "ready" ? prices.prices.get(e.tokenAddress) : undefined;
  const now = p?.priceUsd ?? null;
  const change = changeSinceDecision(e.priceUsdAtDecision, now);
  const label = e.symbol ?? e.name ?? shortAddress(e.tokenAddress);

  return (
    <tr className="align-top">
      <td className="px-2.5 py-3 font-mono text-[13px] whitespace-nowrap text-ink-300">{fmtDateString(e.loggedAt).replace(" UTC", "")}</td>
      <td className="px-2.5 py-3">
        <Link href={`/analyze/${e.tokenAddress}`} className="text-ink-100 underline-offset-4 hover:text-accent hover:underline">{label}</Link>
        <span className="block font-mono text-[12.5px] text-ink-500">{shortAddress(e.tokenAddress)}</span>
      </td>
      <td className="px-2.5 py-3 whitespace-nowrap">
        <span className="flex items-center gap-2 text-ink-100"><SignalShape signal={e.signal} size={13} />{SIGNAL_LABEL[e.signal]}</span>
        <span className="block text-[12.5px] text-ink-500" title={e.reasonsSummary}>model v{e.signalModelVersion}</span>
      </td>
      <td className="px-2.5 py-3 whitespace-nowrap text-ink-300">
        {RISK_LABEL[e.riskLevel]}
        <span className="block text-[12.5px] text-ink-500">model v{e.riskModelVersion}</span>
      </td>
      <td className="px-2.5 py-3 font-mono whitespace-nowrap text-ink-300">{e.priceUsdAtDecision === null ? "unavailable" : fmtPrice(e.priceUsdAtDecision)}</td>
      <td className="px-2.5 py-3 whitespace-nowrap">
        {prices.kind === "loading" ? <span className="text-ink-500">loading…</span>
          : prices.kind !== "ready" ? <span className="text-ink-500">—</span>
          : now === null ? <span className="text-ink-500">unavailable</span>
          : (
            <>
              <span className="font-mono text-ink-100">{fmtPrice(now)}</span>
              <span className="block text-[12.5px] text-ink-500">
                {change === null ? "change unavailable" : <span className="font-mono text-ink-300">{plainPct(change)}</span>}
                {" · "}
                <span className={p!.source === "stale" ? "text-caution" : undefined}>{SOURCE_LABEL[p!.source]}</span>
                <span className="sr-only">, fetched {fmtUtc(Date.parse(p!.fetchedAt))}</span>
              </span>
            </>
          )}
      </td>
      <td className="max-w-[16rem] px-2.5 py-3 break-words text-ink-300">{e.note ?? <span className="text-ink-500">—</span>}</td>
      <td className="px-2.5 py-3 text-right">
        <button type="button" onClick={onDelete} aria-label={`Delete the decision on ${label} logged ${e.loggedAt}`} className="text-[13px] text-ink-500 underline-offset-4 hover:text-ink-100 hover:underline">Delete</button>
      </td>
    </tr>
  );
}
