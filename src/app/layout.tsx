import type { Metadata } from "next";
import { Fraunces, Geist_Mono, Inter_Tight } from "next/font/google";
import "./globals.css";

const ui = Inter_Tight({ subsets: ["latin"], variable: "--font-ui", display: "swap" });
const year = Fraunces({ subsets: ["latin"], variable: "--font-year", display: "swap", weight: ["300", "400"] });
const num = Geist_Mono({ subsets: ["latin"], variable: "--font-num", display: "swap" });

export const metadata: Metadata = {
  title: "GitHub Skyline · ruzzidanali",
  description: "A year of code, built as an architect's model: one building for every day on GitHub.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${ui.variable} ${year.variable} ${num.variable}`}>
      <body className="min-h-svh bg-paper font-sans text-ink">{children}</body>
    </html>
  );
}
