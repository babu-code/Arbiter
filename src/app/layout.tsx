import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "🎯 Arbitrage Tracker - Find Profitable Resale Opportunities",
  description: "Track deals, compare with eBay prices, and find profitable arbitrage opportunities. Calculate fees and get alerts when profit margins meet your threshold.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className={`${inter.className} bg-[#0F1115] text-slate-200 antialiased`}>
        {children}
      </body>
    </html>
  );
}
