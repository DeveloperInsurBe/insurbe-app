import type { Metadata } from "next";
import Script from "next/script";
import localFont from "next/font/local";

import "./globals.css";

import Header from "./components/Header";
import Footernew from "./components/footernew";
import CookieBanner from "./cookie/CookieBanner";
import { Providers } from "./providers";
import LayoutWrapper from "./components/LayoutWrapper";
import { Toaster } from "sonner";
import ReferralCapture from "./components/ReferralCapture";
import TestSiteBanner from "./components/TestSiteBanner";
import { isTestSite } from "@/lib/siteEnv";

// Fonts are kept in the repo (latin subset, variable weight) instead of
// next/font/google, so the build never has to download them from Google.
const geistSans = localFont({
  src: "./fonts/Geist-Variable-latin.woff2",
  weight: "100 900",
  variable: "--font-geist-sans",
});

const geistMono = localFont({
  src: "./fonts/GeistMono-Variable-latin.woff2",
  weight: "100 900",
  variable: "--font-geist-mono",
});

const jost = localFont({
  src: "./fonts/Jost-Variable-latin.woff2",
  weight: "400 700",
  variable: "--font-jost",
  display: "swap",
});

const lexend = localFont({
  src: "./fonts/Lexend-Variable-latin.woff2",
  weight: "400 700",
  variable: "--font-lexend",
  display: "swap",
});

export const metadata: Metadata = {
  title: "InsurBe",
  description: "Unlock the Best Insurance Solutions in Germany",
  // The test site (dev.insurbe.com) must not show up in search results.
  ...(isTestSite() ? { robots: { index: false, follow: false } } : {}),
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${jost.variable} ${lexend.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Google Analytics */}
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-67FRT0NP1T"
          strategy="afterInteractive"
        />

        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];

            function gtag(){dataLayer.push(arguments);}
            window.gtag = gtag;

            gtag('js', new Date());

            // Default denied until user accepts cookies
            gtag('consent', 'default', {
              analytics_storage: 'denied'
            });

            gtag('config', 'G-67FRT0NP1T', {
              send_page_view: true
            });
          `}
        </Script>
      </head>

      <body
        className={`font-jost ${geistSans.variable} ${geistMono.variable} antialiased gradient-to-br from-white to-[#fdf3ff] min-h-screen`}
        suppressHydrationWarning
      >
        {isTestSite() && <TestSiteBanner />}
        <Providers>
          <ReferralCapture />
          <LayoutWrapper>{children}</LayoutWrapper>

          <CookieBanner />
          <Toaster position="top-right" theme="light" richColors />
        </Providers>
      </body>
    </html>
  );
}
