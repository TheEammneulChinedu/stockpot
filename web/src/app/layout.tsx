import type { Metadata, Viewport } from "next";
import "@fontsource-variable/unbounded";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";
import { Providers } from "./providers";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  metadataBase: new URL("https://usestockpot.vercel.app"),
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }, { url: "/icon-512.png", type: "image/png", sizes: "512x512" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  title: "Stockpot: the ajo that pays out in stocks",
  description:
    "Save with your people in small amounts. Each round, one member collects the whole pot as real tokenized US stock on Base.",
  openGraph: {
    title: "Stockpot: the ajo that pays out in stocks",
    description: "Rotating savings circles that pay out in NVIDIA, Apple, Meta and Google stock, on Base.",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Stockpot: your ajo, paid out in real stocks" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Stockpot: the ajo that pays out in stocks",
    description: "Rotating savings circles that pay out in NVIDIA, Apple, Meta and Google stock, on Base.",
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#fcfafa",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <SiteHeader />
          <main>{children}</main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
