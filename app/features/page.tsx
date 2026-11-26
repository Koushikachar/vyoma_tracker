import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, Inbox, LayoutDashboard, ListChecks, MessageCircle, Palette, Radar, RotateCcw, ShieldAlert, ShoppingCart, Wallet } from "lucide-react";
import PageHeader from "@/components/PageHeader";
export const metadata: Metadata = { title: "Features", description: "What Vyoma Route does for e-commerce sellers." };
const F = [
  [LayoutDashboard, "Unified order dashboard", "Add orders by hand or import a CSV, see every order and its latest courier status in one place, filter, search and export.", "Available"],
  [Radar, "Live shipment tracking", "Look up a tracking number through connected tracking services. Status is shown with its last-updated time, never presented as live when it is not.", "Available (needs a tracking-service key)"],
  [ShieldAlert, "RTO risk labels", "Simple, explainable rules rate each order Low, Medium or High risk and tell you why.", "Available"],
  [Inbox, "NDR inbox", "Failed deliveries become cases. Send the customer a link to ask for another attempt or a corrected address, and track the case to resolution.", "Available"],
  [Palette, "Branded tracking page", "A tracking page with your name, colour, logo and support contact, behind a private link.", "Available (Growth plan)"],
  [BarChart3, "Courier analytics", "Delivery, RTO and NDR rates and transit times by courier, with sample sizes shown.", "Available (Growth plan)"],
  [Wallet, "COD reconciliation and weight checks", "Match courier COD settlement files to your orders, and check billed weight against your declared sizes.", "Available (Scale plan)"],
  [ListChecks, "Daily action list", "A prioritised list of what needs attention today, built from your own data.", "Available (Scale plan)"],
  [MessageCircle, "WhatsApp COD confirmation and NDR messages", "Template messages through the official WhatsApp Business Platform.", "Needs WhatsApp account and approved templates"],
  [RotateCcw, "Courier re-attempt (Delhivery)", "Ask Delhivery to re-attempt or fix an address from the NDR inbox using your own Delhivery token.", "Delhivery only, for now"],
  [ShoppingCart, "WooCommerce import", "Connect a store with read-only keys and import new orders.", "Available"],
] as const;
// Chip colour follows what the feature needs: ready now (green), on a paid plan (indigo), needs set-up (amber).
const tone = (s: string) => s === "Available" ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400" : /plan\)/.test(s) ? "bg-brand/10 text-brand" : "bg-[#FFC107]/20 text-[#8a5a00] dark:text-[#FFC107]";
export default function Features() {
  return (<main className="pb-20">
    <PageHeader eyebrow="Features" title={<>Everything to <span className="grad">ship smarter</span></>} intro="Every feature below is labelled with what it needs, so you know exactly what works today." />
    <div data-stagger className="mx-auto grid max-w-6xl gap-4 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">{F.map(([I, t, d, s]) =>
      <article key={t} className="group flex flex-col rounded-2xl border border-line bg-card/80 p-6 transition hover:-translate-y-1 hover:border-brand/40 hover:shadow-[0_20px_50px_-30px_rgb(var(--brand)/.5)]">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand/10 text-brand transition group-hover:bg-[#FF7A00] group-hover:text-white"><I size={20} /></span>
        <h2 className="mt-4 font-semibold">{t}</h2><p className="mt-1.5 flex-1 text-sm text-muted">{d}</p>
        <span className={`mt-4 self-start rounded-full px-2.5 py-1 text-xs font-medium ${tone(s)}`}>{s}</span></article>)}</div>
    <div data-reveal className="mx-auto mt-14 max-w-3xl px-4 text-center sm:px-6"><p className="text-muted">See which plan includes what.</p>
      <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row"><Link href="/pricing" className="inline-flex h-12 items-center justify-center rounded-xl bg-[#FF7A00] px-6 text-sm font-semibold text-white transition hover:brightness-105">Compare plans</Link><Link href="/seller/login" className="btn-outline h-12 rounded-xl px-6">Start free</Link></div></div>
  </main>);
}
