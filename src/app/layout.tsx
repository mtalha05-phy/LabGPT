import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";

import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "LabGPT | Virtual Physics Experiment Designer",
  description:
    "AI-powered virtual physics experiment designer for Young's Double-Slit Interference. Strictly separates qualitative AI experiment planning from deterministic TypeScript wave-optics computation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="font-sans antialiased bg-[#060B16] text-[#E6EEFC] selection:bg-sky-500/30 selection:text-sky-100">
        {children}
      </body>
    </html>
  );
}
