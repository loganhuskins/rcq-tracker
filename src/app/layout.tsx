import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Inter, JetBrains_Mono } from "next/font/google";
import { cn } from "@/lib/utils";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono" });

export const metadata: Metadata = {
  title: "Oklahoma RCQ Circuit",
  description:
    "Upcoming Magic: The Gathering Regional Championship Qualifiers in Oklahoma, with the US Regional Championships and Magic Spotlight Series events they lead to.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={cn("font-sans", inter.variable, jetbrainsMono.variable)}>
      <body>{children}</body>
    </html>
  );
}
