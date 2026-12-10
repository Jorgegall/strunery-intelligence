import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { BAD_ADDRESS_MESSAGE, normalizeAddress } from "@/lib/analyze-normalize";

export const metadata: Metadata = { title: "Analyze" };

export default async function AnalyzePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.address) ? sp.address[0] : sp.address;
  const submitted = raw !== undefined && raw.trim() !== "";
  const address = submitted ? normalizeAddress(raw) : null;

  // Valid address submitted through the plain GET form: open its page.
  if (address) redirect(`/analyze/${address}`);

  return (
    <>
      <PageHeader
        eyebrow="02 — Analyze"
        title="Study one asset with care."
        description="Paste a Solana token address to see its market data, price history, security fields and holders, as reported by CoinGecko. Nothing is estimated or filled in."
      />

      <form method="get" action="/analyze" className="mt-12 flex max-w-2xl flex-col gap-3" aria-label="Analyze a token">
        <label htmlFor="address" className="label-caps text-ink-500">Solana token address</label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="address"
            name="address"
            type="text"
            required
            autoComplete="off"
            spellCheck={false}
            defaultValue={submitted ? raw : ""}
            placeholder="e.g. a 32–44 character base58 address"
            aria-invalid={submitted && !address ? true : undefined}
            aria-describedby={submitted && !address ? "address-error" : "address-hint"}
            className="min-w-0 flex-1 rounded border border-graphite-700 bg-graphite-900 px-3 py-2 font-mono text-[15px] text-ink-100 placeholder:font-sans placeholder:text-ink-500 focus:border-accent"
          />
          <button
            type="submit"
            className="tap rounded border border-accent px-5 py-2 text-[15px] text-accent transition-colors hover:bg-accent hover:text-graphite-950"
          >
            Analyze
          </button>
        </div>
        {submitted && !address ? (
          <p id="address-error" role="alert" className="text-[14px] text-caution">{BAD_ADDRESS_MESSAGE}</p>
        ) : (
          <p id="address-hint" className="text-[14px] text-ink-500">
            You can also open a token from{" "}
            <Link href="/discover" className="text-accent underline-offset-4 hover:underline">Discover</Link>
            {" "}by selecting its symbol.
          </p>
        )}
      </form>
    </>
  );
}
