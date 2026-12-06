import type { Metadata, Viewport } from "next";
import { Inter, Instrument_Serif } from "next/font/google";
import { Sidebar } from "@/components/Sidebar";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const displaySerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display-serif",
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
  themeColor: "#0f1012",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${displaySerif.variable}`}>
      <body className="min-h-screen font-sans">
        <Sidebar />
        <main className="md:pl-60">
          <div className="mx-auto max-w-5xl px-6 py-14 md:px-16 md:py-24">
            {children}
          </div>
        </main>
      </body>
    </html>
  );
}
