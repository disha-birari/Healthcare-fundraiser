import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Web3Providers from "@/components/Web3Providers";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MediTrust — Verified Clinical Crowdfunding & Escrow",
  description:
    "AI-audited medical crowdfunding and milestone-based smart contract escrow for verified hospital treatments.",
  keywords: ["hospital", "healthcare", "medical crowdfunding", "escrow", "clinical audit"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased font-sans`}
    >
      <body className="min-h-full flex flex-col bg-[#FAF9F6] text-[#111827]">
        <Web3Providers>
          {children}
        </Web3Providers>
      </body>
    </html>
  );
}
