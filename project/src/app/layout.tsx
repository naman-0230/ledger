import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Inter, Fraunces } from "next/font/google";
import { personal } from "@/lib/personal";
import "./globals.css";

// Sans-serif for UI
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

// Serif for headlines and reflection prose
const fraunces = Fraunces({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-serif-custom",
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: `Daybook — ${personal.name}'s Life Hub`,
  description: "A private, persistent home for the details of your life.",
  applicationName: "Daybook",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fcfcfa" },
    { media: "(prefers-color-scheme: dark)", color: "#161916" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${fraunces.variable}`}
      style={{ ["--accent-custom" as string]: personal.accentColor }}
    >
      <body>{children}</body>
    </html>
  );
}