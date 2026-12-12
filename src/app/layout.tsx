import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Attribution } from "@/components/Attribution";
import { Sidebar } from "@/components/Sidebar";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-sans",
  display: "swap",
});

// Used for numbers and data.
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

const SITE_TITLE = "Strunery Intelligence · On-chain market intelligence";
const SITE_DESCRIPTION =
  "Read-only on-chain market intelligence for Solana tokens, built on CoinGecko data, by Strunery Inc.";

// Fixed year on purpose: new Date() could differ between server and client render.
const COPYRIGHT_YEAR = 2026;

export const metadata: Metadata = {
  title: {
    default: SITE_TITLE,
    template: "%s · Strunery Intelligence",
  },
  description: SITE_DESCRIPTION,
  openGraph: { title: SITE_TITLE, description: SITE_DESCRIPTION },
};

export const viewport: Viewport = {
  themeColor: "#0a0e13",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable}`}>
      <body className="min-h-screen font-sans">
        <Sidebar />
        <main className="md:pl-60">
          <div className="mx-auto max-w-5xl px-6 py-14 md:px-16 md:py-24">
            {children}
          </div>
          <footer className="mx-auto flex max-w-5xl flex-col gap-2 border-t border-graphite-800 px-6 py-6 sm:flex-row sm:items-baseline sm:justify-between md:px-16">
            <Attribution />
            <p className="text-[14px] text-ink-500">© {COPYRIGHT_YEAR} Strunery Inc.</p>
          </footer>
        </main>
      </body>
    </html>
  );
}
