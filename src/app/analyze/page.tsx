import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Analyze" };

export default function AnalyzePage() {
  return (
    <>
      <PageHeader
        eyebrow="02 — Analyze"
        title="Study one asset with care."
        description="Analyze will bring together the essential context for a single asset, so that a view can be formed on evidence rather than noise."
      />
      <EmptyState title="Not available yet">
        Asset analysis will be enabled after the data connection is set up.
      </EmptyState>
    </>
  );
}
