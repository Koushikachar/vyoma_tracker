import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
export const metadata: Metadata = { title: "Features", description: "What Vyoma Route does for e-commerce sellers." };
import { SUBSCRIPTIONS } from "@/lib/seller/plans";
const needs = (s: string) => SUBSCRIPTIONS ? s : s.replace(/^(Every|Growth|Scale) plan(, p)?/, (_, _k, rest) => rest ? "P" : ""); // plan names mean nothing while plans are off
// [group id, heading, line, [feature, description, what it needs][]]
const G: [string, string, string, [string, string, string][]][] = [
  ["ship", "Compare and book", "Every courier’s price, side by side.", [
    ["Live price comparison", "See each courier’s price for that exact parcel, with the best choice marked from price and your own delivery record.", "Every plan"],
    ["Parcel booking", "Book Delhivery, Xpressbees, Ekart or Shadowfax, pay from your wallet and print the label. Cancel before pickup and the money comes back.", "Every plan, paid from your wallet"],
    ["B2B cargo", "Ship several boxes in different sizes with Delhivery B2B or Ekart, with the invoice and e-way bill.", "Every plan, paid from your wallet"],
    ["Automatic pickup", "The courier is asked to collect when you book.", "Every plan"]]],
  ["track", "Track every parcel", "One timeline, whatever the courier calls it.", [
    ["Shipment tracking", "Look up a number through connected tracking services. You always see when the status was last updated.", "Free. Coverage depends on the courier"],
    ["Order dashboard", "Add orders by hand or import a CSV, then filter, search and export.", "Free"],
    ["WooCommerce import", "Connect a store with read-only keys and bring in new orders.", "Free"],
    ["Branded tracking page", "Your name, colour, logo and support contact, behind a private link.", "Growth plan"]]],
  ["rescue", "Fix failed deliveries", "Act before the parcel turns around.", [
    ["Failed-delivery inbox", "Every failed delivery becomes a case. The customer asks for another attempt or sends a new address from a link.", "Growth plan"],
    ["Courier re-attempt", "Pass the customer’s answer to Delhivery from the inbox.", "Delhivery B2C only, for now"],
    ["Return-risk labels", "Simple rules rate each order low, medium or high risk and tell you why.", "Free"],
    ["WhatsApp messages", "COD confirmation and failed-delivery messages through the official WhatsApp Business Platform.", "Needs a WhatsApp account and approved templates"]]],
  ["money", "Get paid what you are owed", "Match the courier’s files with your orders.", [
    ["COD payouts", "See the COD money collected for your wallet parcels, and every bank transfer we send you.", "Every plan"],
    ["COD reconciliation", "Find short, late and missing COD payments from the courier’s settlement file.", "Scale plan"],
    ["Weight checks", "Compare the billed weight with your declared sizes.", "Scale plan"],
    ["Courier analytics", "Delivery, return and failed-delivery rates by courier, with sample sizes shown.", "Growth plan"],
    ["Daily action list", "What needs attention today, built from your own data.", "Scale plan"]]],
];
export default function Features() {
  return (<>
    <PageHeader tone="route" title="Everything between the order and the money." intro="Each feature says what it needs, so you know exactly what works today."><nav aria-label="Feature groups" className="mt-6 flex flex-wrap gap-2">{G.map(([id, h]) => <a key={id} href={`#${id}`} className="rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-sun hover:text-ink">{h}</a>)}</nav></PageHeader>
    <div className="mx-auto max-w-7xl space-y-24 px-5 pb-24 sm:px-8">{G.map(([id, h, line, rows]) => <section key={id} id={id} className="grid scroll-mt-28 gap-8 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
      <div className="lg:sticky lg:top-28 lg:self-start"><h2 className="text-balance text-3xl font-bold sm:text-5xl">{h}</h2><p className="mt-4 text-lg text-muted">{line}</p></div>
      <dl className="divide-y divide-line border-y border-line">{rows.map(([t, d, need]) => <div key={t} className="grid gap-2 py-7 sm:grid-cols-[1fr_12rem] sm:gap-10"><div><dt className="text-xl font-semibold">{t}</dt><dd className="mt-2 max-w-xl text-muted">{d}</dd></div><dd className="text-sm font-semibold text-brand sm:pt-1">{needs(need)}</dd></div>)}</dl></section>)}</div>
    <section className="px-2 sm:px-4"><div className="flex flex-col items-start justify-between gap-8 rounded-[2rem] bg-sun px-6 py-12 text-ink sm:px-12 sm:py-16 lg:flex-row lg:items-center"><h2 className="max-w-2xl text-balance text-3xl font-bold sm:text-5xl">{SUBSCRIPTIONS ? "See which plan includes what." : "No monthly fee. Pay only for the parcels you send."}</h2><div className="flex flex-col gap-3 sm:flex-row"><Link href="/pricing" className="inline-flex h-14 items-center justify-center rounded-2xl bg-ink px-7 font-semibold text-white transition-colors hover:bg-route">{SUBSCRIPTIONS ? "Compare plans" : "How pricing works"}</Link><Link href="/seller/login?new=1" className="inline-flex h-14 items-center justify-center rounded-2xl border-2 border-ink/80 px-7 font-semibold transition-colors hover:bg-ink hover:text-white">Start free</Link></div></div></section>
  </>);
}
