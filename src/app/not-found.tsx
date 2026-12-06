import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";

export default function NotFound() {
  return (
    <>
      <PageHeader
        eyebrow="404"
        title="This page does not exist."
        description="The address may be mistyped, or the page may have moved."
      />
      <Link href="/" className="mt-10 inline-block text-sm text-accent hover:underline">
        Return to Overview
      </Link>
    </>
  );
}
