import "./globals.css";
import type { Metadata } from "next";
import Footer from "@/components/Footer";
import ThemeSync from "@/components/ThemeSync";
import Navbar from "@/components/navbar/Navbar";
import { Inter, Montserrat } from "next/font/google";
// Brandbook: Montserrat for brand & headlines, Inter for product & data.
const sans = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const display = Montserrat({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-montserrat", display: "swap" });
import { cookies, headers } from "next/headers";
import SmoothScroll from "@/components/SmoothScroll";
import TestingBar from "@/components/TestingBar";
import MotionFX from "@/components/MotionFX";
const url = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: "Vyoma Route | Smarter Shipping. Seamless Growth.",
  description:
    "Track shipments across Ekart, Delhivery and more with Vyoma Route. Enter your tracking ID and get one clear shipment timeline.",
  openGraph: {
    title: "Vyoma Route",
    description: "Smarter shipping. Seamless growth.",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
};
const motionScript = `if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('motion')`; // lets MotionFX hide not-yet-revealed content
const themeScript =`if(matchMedia('(prefers-color-scheme:dark)').matches)document.documentElement.classList.add('dark')`; // first visit only (no cookie yet): follow the OS setting
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const nonce = (await headers()).get("x-nonce") ?? undefined; // per-request CSP nonce from middleware
  const theme = (await cookies()).get("theme")?.value; // saved choice: the server renders the right class, so a refresh never flips back to light
  const signedIn = (await cookies()).has("vr_seller"); // only changes which buttons the menu shows; every page checks the session itself
  return (
    <html
      lang="en"
      className={`${sans.variable} ${display.variable}${theme === "dark" ? " dark" : ""}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen flex flex-col" suppressHydrationWarning>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: (theme ? "" : themeScript + ";") + motionScript }}
        />
        <MotionFX />
        <ThemeSync />
        <SmoothScroll />
        <TestingBar />
        <Navbar signedIn={signedIn} />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
