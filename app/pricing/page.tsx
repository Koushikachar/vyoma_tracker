import Link from "next/link";
import type { Metadata } from "next";
import PricingCards from "@/components/PricingCards";
import PageHeader from "@/components/PageHeader";
import { getPlans } from "@/lib/seller/plans-db";
export const metadata: Metadata = { title: "Pricing", description: "Simple monthly and yearly plans for e-commerce sellers." };
export const dynamic = "force-dynamic";
const FAQ: [string, string][] = [
  ["Is there a free plan?", "Yes. Start on the Free plan and upgrade only when you need more orders, seats or tools."],
  ["Will I be charged automatically?", "No. Every payment is a one-time payment link for 30 days or a year. Nothing renews without you paying again."],
  ["What does yearly billing save?", "Yearly plans charge fewer months than you get, so you save compared with paying every 30 days."],
  ["Are WhatsApp messages included?", "No. Where offered, WhatsApp message charges are billed by the messaging provider and are not part of the plan price."],
];
export default async function Pricing() {
  const plans = await getPlans();
  return (<main className="pb-20">
    <PageHeader eyebrow="Pricing" title={<>Simple plans that <span className="grad">grow with you</span></>} intro="Start free. Pay monthly (30 days) or yearly when you need more orders and more tools. There are no automatic charges." />
    <div className="mx-auto max-w-6xl px-4 sm:px-6"><PricingCards plans={plans} /></div>
    <section className="mx-auto mt-20 grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
      <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">FAQ</p><h2 className="mt-2 text-3xl font-bold">Questions, answered</h2><p className="mt-3 text-muted">Anything else? <Link href="/contact" className="font-semibold text-brand hover:underline">Talk to us</Link>.</p></div>
      <div data-stagger className="space-y-3">{FAQ.map(([q, a]) => <details key={q} className="group rounded-2xl border border-line bg-card/80 p-5 open:border-brand/40">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">{q}<span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand/10 text-brand transition group-open:rotate-45">+</span></summary>
        <p className="mt-3 text-sm text-muted">{a}</p></details>)}</div>
    </section>
    <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6"><div data-reveal className="contours flex flex-col items-start justify-between gap-6 rounded-[2rem] bg-[#2A1B8D] px-6 py-10 text-white sm:px-10 md:flex-row md:items-center">
      <div><h2 className="text-2xl font-bold sm:text-3xl">Need custom limits or an SLA?</h2><p className="mt-2 text-white/75">Enterprise plans with dedicated support and custom order volumes.</p></div>
      <Link href="/contact" className="inline-flex h-12 shrink-0 items-center rounded-xl bg-[#FF7A00] px-6 text-sm font-semibold text-white transition hover:brightness-105">Contact sales</Link></div>
      <p className="mt-4 text-center text-xs text-muted">Prices may change.</p></section>
  </main>);
}
