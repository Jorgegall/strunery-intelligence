"use client";

import { useEffect, useState } from "react";
import { DECISION_LOG_EVENT, loadDecisionLog } from "@/lib/decision-log";

/** Number of entries in this browser's Decision Log. Read client-side only; nothing is sent anywhere. */
export function DecisionLogCount() {
  const [count, setCount] = useState<number | null | "unavailable">(null);
  useEffect(() => {
    const read = () => { const r = loadDecisionLog(); setCount(r ? r.entries.length : "unavailable"); };
    read();
    window.addEventListener(DECISION_LOG_EVENT, read);
    window.addEventListener("storage", read);
    return () => { window.removeEventListener(DECISION_LOG_EVENT, read); window.removeEventListener("storage", read); };
  }, []);
  if (count === null) return <span className="text-ink-500">Reading this browser&apos;s log…</span>;
  if (count === "unavailable") return <span className="text-ink-500">Local storage is not available in this browser.</span>;
  return <span><span className="font-mono text-ink-100">{count}</span> {count === 1 ? "decision" : "decisions"} logged in this browser</span>;
}
