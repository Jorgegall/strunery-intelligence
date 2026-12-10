"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { NOTE_MAX, appendDecision, createDecisionEntry, type NewDecision } from "@/lib/decision-log";

type State = { kind: "idle" } | { kind: "editing" } | { kind: "saved" } | { kind: "error"; message: string };

/** Records the current signal in this browser's Decision Log. Nothing is sent to a server. */
export function LogDecisionButton({ decision }: { decision: Omit<NewDecision, "note"> }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [note, setNote] = useState("");
  const noteId = useId();

  function save() {
    try {
      const entry = createDecisionEntry({ ...decision, note: note.trim() || undefined });
      if (!appendDecision(entry)) {
        setState({ kind: "error", message: "This browser blocked local storage, so the decision could not be saved." });
        return;
      }
      setNote("");
      setState({ kind: "saved" });
    } catch {
      setState({ kind: "error", message: "The decision could not be saved because some token data was invalid." });
    }
  }

  if (state.kind === "idle" || state.kind === "saved") {
    return (
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button
          type="button"
          onClick={() => setState({ kind: "editing" })}
          className="tap border border-accent px-4 py-2 text-[14px] text-accent transition-colors hover:bg-accent hover:text-graphite-950"
        >
          Log this decision
        </button>
        {state.kind === "saved" && (
          <p role="status" className="text-[14px] text-ink-300">
            Saved in this browser.{" "}
            <Link href="/decision-log" className="text-accent underline-offset-4 hover:underline">Open the Decision Log</Link>
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-xl border-l-2 border-graphite-700 pl-5">
      <label htmlFor={noteId} className="text-[14px] text-ink-300">Note (optional)</label>
      <textarea
        id={noteId}
        value={note}
        maxLength={NOTE_MAX}
        rows={3}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Why you made this call, and what would change your mind."
        className="mt-2 block w-full resize-y border border-graphite-700 bg-graphite-900 px-3 py-2 text-[14px] text-ink-100 placeholder:text-ink-500 focus:border-accent focus:outline-none"
      />
      <p className="mt-1 text-[13px] text-ink-500">{note.length}/{NOTE_MAX} characters · stored in this browser only</p>
      {state.kind === "error" && <p role="alert" className="mt-2 text-[14px] text-caution">{state.message}</p>}
      <div className="mt-3 flex gap-3">
        <button type="button" onClick={save} className="tap border border-accent bg-accent px-4 py-2 text-[14px] text-graphite-950 hover:bg-accent-light">
          Save decision
        </button>
        <button type="button" onClick={() => setState({ kind: "idle" })} className="tap border border-graphite-700 px-4 py-2 text-[14px] text-ink-300 hover:text-ink-100">
          Cancel
        </button>
      </div>
    </div>
  );
}
