// Decision Log: entries the user records in THIS BROWSER ONLY (localStorage).
// Nothing here is sent to a server. Pure parsing/serialization plus thin, guarded storage helpers,
// so the node test runner can load it.
import { z } from "zod";
import { isSolanaAddress } from "./coingecko/address";
import { SIGNALS, type Signal } from "./decide";

export const DECISION_LOG_KEY = "strunery.decisionLog.v1";
export const DECISION_LOG_EVENT = "strunery:decision-log-changed";
export const NOTE_MAX = 280;
const STORAGE_VERSION = 1;

const RISK_LEVELS = ["LOW", "MODERATE", "HIGH", "CRITICAL", "INSUFFICIENT_DATA"] as const;
export type LoggedRiskLevel = (typeof RISK_LEVELS)[number];

/** Accept legacy spellings ("BUY WATCHLIST", "insufficient data") and normalize them. */
const norm = (v: unknown) => (typeof v === "string" ? v.trim().toUpperCase().replace(/[\s-]+/g, "_") : v);

const SignalSchema = z.preprocess(norm, z.enum(SIGNALS as [Signal, ...Signal[]]));
const RiskSchema = z.preprocess(norm, z.enum(RISK_LEVELS));
const IsoDate = z.string().refine((s) => Number.isFinite(Date.parse(s)), "invalid date");
const Price = z.preprocess(
  (v) => (typeof v === "string" && v.trim() !== "" ? Number(v) : v),
  z.number().finite().nonnegative().nullable(),
);

export const DecisionEntrySchema = z.object({
  id: z.string().min(1).max(100),
  loggedAt: IsoDate,
  tokenAddress: z.string().refine(isSolanaAddress, "not a Solana address"),
  symbol: z.string().max(64).nullable().catch(null),
  name: z.string().max(200).nullable().catch(null),
  signal: SignalSchema,
  riskLevel: RiskSchema,
  // Legacy entries may lack these: price unknown, versions "unknown". Never invented.
  priceUsdAtDecision: Price.optional().transform((v) => v ?? null),
  reasonsSummary: z.string().max(1000).optional().transform((v) => v ?? ""),
  riskModelVersion: z.string().max(20).optional().transform((v) => v ?? "unknown"),
  signalModelVersion: z.string().max(20).optional().transform((v) => v ?? "unknown"),
  note: z.string().optional().transform((v) => (v === undefined || v.trim() === "" ? undefined : v.slice(0, NOTE_MAX))),
});

export type DecisionEntry = z.infer<typeof DecisionEntrySchema>;
export type NewDecision = Omit<DecisionEntry, "id" | "loggedAt" | "note"> & { note?: string };

export interface ParsedLog { entries: DecisionEntry[]; ignored: number }

/**
 * Parse the stored value. Accepts the current envelope `{ version: 1, entries: [...] }` and the
 * legacy bare array. Invalid entries are dropped and counted, never thrown. Newest first.
 */
export function parseDecisionLog(raw: string | null | undefined): ParsedLog {
  if (!raw) return { entries: [], ignored: 0 };
  let json: unknown;
  try { json = JSON.parse(raw); } catch { return { entries: [], ignored: 1 }; }
  const list = Array.isArray(json) ? json
    : json && typeof json === "object" && Array.isArray((json as { entries?: unknown }).entries) ? (json as { entries: unknown[] }).entries
    : null;
  if (!list) return { entries: [], ignored: 1 };
  const entries: DecisionEntry[] = [];
  const seen = new Set<string>();
  let ignored = 0;
  for (const item of list) {
    const r = DecisionEntrySchema.safeParse(item);
    if (!r.success || seen.has(r.data.id)) { ignored++; continue; }
    seen.add(r.data.id);
    entries.push(r.data);
  }
  return { entries: sortNewestFirst(entries), ignored };
}

export function serializeDecisionLog(entries: DecisionEntry[]): string {
  return JSON.stringify({ version: STORAGE_VERSION, entries: sortNewestFirst(entries) });
}

export function sortNewestFirst(entries: DecisionEntry[]): DecisionEntry[] {
  return [...entries].sort((a, b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt));
}

/** Build and validate a new entry. Throws only on programmer error (invalid fields). */
export function createDecisionEntry(d: NewDecision, now: Date = new Date(), id?: string): DecisionEntry {
  const newId = id ?? (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${now.getTime()}-${Math.random().toString(36).slice(2)}`);
  return DecisionEntrySchema.parse({ ...d, id: newId, loggedAt: now.toISOString() });
}

/** Percentage change since the decision, or null when either price is unusable. */
export function changeSinceDecision(atDecision: number | null, now: number | null): number | null {
  if (atDecision === null || now === null || atDecision <= 0 || !Number.isFinite(now)) return null;
  return ((now - atDecision) / atDecision) * 100;
}

/* ------------------------------------------------------------------ */
/* Storage (browser only, every access guarded)                        */
/* ------------------------------------------------------------------ */

function storage(): Storage | null {
  try { return typeof window !== "undefined" ? window.localStorage : null; } catch { return null; }
}

/** Returns null when localStorage is not available (private mode, blocked, server). */
export function loadDecisionLog(): ParsedLog | null {
  const s = storage();
  if (!s) return null;
  try { return parseDecisionLog(s.getItem(DECISION_LOG_KEY)); } catch { return null; }
}

/** Returns false when the write failed (quota, blocked storage). */
export function saveDecisionLog(entries: DecisionEntry[]): boolean {
  const s = storage();
  if (!s) return false;
  try {
    s.setItem(DECISION_LOG_KEY, serializeDecisionLog(entries));
    window.dispatchEvent(new Event(DECISION_LOG_EVENT));
    return true;
  } catch { return false; }
}

export function appendDecision(entry: DecisionEntry): boolean {
  const current = loadDecisionLog();
  if (!current) return false;
  return saveDecisionLog([entry, ...current.entries]);
}
