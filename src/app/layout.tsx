import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { listIndustries } from "@/lib/db";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "VisionMaint XR — Smart Glasses Field Operations & AR Console",
  description:
    "Smart Glasses maintenance platform with live ESP32 camera vision, optical waveguide/OLED HUD projection, multi-industry fault workflows, and fleet cost matrix.",
};

export const dynamic = "force-dynamic";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const industries = listIndustries().map((i) => ({
    id: i.id,
    shortName: i.shortName,
    name: i.name,
  }));

  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#F6F6F4] text-[#0D0D0F]">
        <AppShell industries={industries}>{children}</AppShell>
      </body>
    </html>
  );
}
