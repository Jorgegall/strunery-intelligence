import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Discover" };

export default function DiscoverPage() {
  return (
    <>
      <PageHeader
        eyebrow="01 — Discover"
        title="Find what deserves attention."
        description="Discover will surface assets and market movements worth a closer look, using live data from CoinGecko."
      />
      <EmptyState title="Not available yet">
        This section will show data once the CoinGecko connection is in place.
        Nothing is displayed until real data is available.
      </EmptyState>
    </>
  );
}
