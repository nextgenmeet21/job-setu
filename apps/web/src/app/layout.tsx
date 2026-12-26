import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans, Geist_Mono } from "next/font/google";
import { MobileBottomNav } from "@/components/common/MobileBottomNav";
import { NavigationProgressBar } from "@/components/common/NavigationProgressBar";
import { OfflineBanner } from "@/components/common/OfflineBanner";
import { CookieConsentBanner } from "@/components/common/CookieConsentBanner";
import { LanguageProvider } from "@/features/content/components/LanguageContext";
import { SiteConfigProvider } from "@/features/content/components/SiteConfigContext";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Job Setu | Government IT Jobs Discovery Platform",
  description:
    "Discover verified Central, State, PSU, and Banking government IT jobs across India. 100% free, official gazette notifications, and smart eligibility matching.",
  keywords: [
    "Government IT Jobs",
    "Sarkari IT Jobs",
    "NIC Scientist B",
    "SBI IT Officer",
    "PSU Computer Science Jobs",
    "India Public Sector Tech Vacancies",
    "Job Setu",
  ],
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icon.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${plusJakarta.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-white text-[#0B192C] font-sans">
        <SiteConfigProvider>
          <LanguageProvider>
            <Suspense fallback={null}>
              <NavigationProgressBar />
            </Suspense>
            {children}
            <Suspense fallback={null}>
              <MobileBottomNav />
            </Suspense>
            <CookieConsentBanner />
            <OfflineBanner />
          </LanguageProvider>
        </SiteConfigProvider>
      </body>
    </html>
  );
}
