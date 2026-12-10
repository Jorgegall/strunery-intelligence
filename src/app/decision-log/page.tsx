import type { Metadata } from "next";
import { Attribution } from "@/components/Attribution";
import { PageHeader } from "@/components/PageHeader";
import { DecisionLogView } from "@/components/decide/DecisionLogView";

export const metadata: Metadata = { title: "Decision Log" };

export default function DecisionLogPage() {
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        eyebrow="03 — Decide"
        title="Decision Log"
        description="Each entry records the signal, the risk level, the price and your note at the moment you decided, so the call can be reviewed honestly later."
      />
      <div>
        <DecisionLogView />
        <Attribution className="mt-4" />
      </div>
    </div>
  );
}
