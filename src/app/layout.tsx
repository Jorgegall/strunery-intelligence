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

export const metadata: Metadata = {
  title: {
    default: "Strunery Intelligence",
    template: "%s · Strunery Intelligence",
  },
  description: "Discover. Analyze. Decide.",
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
          <footer className="mx-auto max-w-5xl border-t border-graphite-800 px-6 py-6 md:px-16">
            <Attribution />
          </footer>
        </main>
      </body>
    </html>
  );
}
