import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Decision Log" };

export default function DecisionLogPage() {
  return (
    <>
      <PageHeader
        eyebrow="03 — Decision Log"
        title="Keep a record of your reasoning."
        description="Each decision will be saved with its date, the asset, the rationale behind it and what would change your mind, so that it can be reviewed honestly later."
      />
      <EmptyState title="No decisions recorded">
        Recording decisions will be available in a later version.
      </EmptyState>
    </>
  );
}
