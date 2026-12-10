"use client";

import { useState } from "react";

/** The only client-side piece of the Discover page: copies an address to the clipboard. */
export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 1500);
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy address ${value}`}
      className="tap rounded border border-graphite-700 px-1.5 text-[11.5px] uppercase tracking-[0.12em] text-ink-500 transition-colors hover:border-accent hover:text-accent"
    >
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Failed" : label}</span>
    </button>
  );
}
