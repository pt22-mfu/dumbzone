import type { Metadata, Viewport } from "next";
import { Patrick_Hand, Silkscreen, Space_Mono } from "next/font/google";
import "./globals.css";

const silkscreen = Silkscreen({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-pixel",
  display: "swap",
});

const spaceMono = Space_Mono({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-mono-ui",
  display: "swap",
});

const patrickHand = Patrick_Hand({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-hand",
  display: "swap",
});

export const metadata: Metadata = {
  title: "DumbZone — 2000 Retro Toy Box",
  description: "Nostalgic pre-AI web game hub & coloring book.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#E8DFC8",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-era="2000"
      className={`${silkscreen.variable} ${spaceMono.variable} ${patrickHand.variable} h-full`}
    >
      <body className="min-h-dvh dz-desk-bg font-hand text-[var(--dz-text-main)] antialiased flex flex-col">
        {children}
      </body>
    </html>
  );
}
