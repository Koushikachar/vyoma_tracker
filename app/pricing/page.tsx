import Link from "next/link";
import type { Metadata } from "next";
import PricingCards from "@/components/PricingCards";
import PageHeader from "@/components/PageHeader";
import { getPlans } from "@/lib/seller/plans-db";
import { SUBSCRIPTIONS } from "@/lib/seller/plans";
export const metadata: Metadata = { title: "Pricing", description: SUBSCRIPTIONS ? "Simple monthly and yearly plans for e-commerce sellers." : "No monthly fee. Pay only for the parcels you send." };
export const dynamic = "force-dynamic";
const PER_PARCEL: [string, string][] = [["Opening an account", "₹0"], ["Every feature, every month", "₹0"], ["Each parcel", "The price you see before you book, with GST"], ["COD", "Included in the parcel price"], ["Cancelled before pickup", "Full price back to your wallet"], ["Return pickup from your customer", "The price you see before you book"], ["Returned to you, or heavier than you said", "An extra charge, taken from your wallet"], ["Extra weight you disagree with", "Dispute it with photos; if you are right, the money comes back"]];
const FAQ: [string, string][] = !SUBSCRIPTIONS ? [
  ["How do I pay for parcels?", "From your wallet. Add ₹500 or more with UPI, card or net banking. Each booking shows its price before you confirm."],
  ["Why are prices different for each parcel?", "Couriers price by weight, box size, distance and payment type. We ask every courier for that exact parcel and show the prices side by side."],
  ["Do I get a GST invoice?", "Yes, one for each month. Add your GST number in Business details so it is on the invoice."],
  ["When do I get my COD money?", "We send it to your bank account after the courier has paid us. You see every order and every transfer in your wallet page."],
] : [
  ["How do I pay for parcels?", "From your wallet. Add ₹500 or more with UPI, card or net banking. Each booking shows its price before you confirm."],
  ["Is there a free plan?", "Yes. Start on the Free plan and upgrade only when you need more orders, seats or tools."],
  ["Will I be charged automatically?", "No. Every payment is a one-time payment link for 30 days or a year. Nothing renews without you paying again."],
  ["What does yearly billing save?", "Yearly plans charge fewer months than you get, so you save compared with paying every 30 days."],
  ["Are WhatsApp messages included?", "No. Where offered, WhatsApp message charges are billed by the messaging provider and are not part of the plan price."],
];
export default async function Pricing() {
  const plans = SUBSCRIPTIONS ? await getPlans() : null;
  return (<>
    {!plans ? <><PageHeader tone="route" title="No monthly fee." intro="You pay for the parcels you send, and nothing else." />
      <div className="mx-auto max-w-4xl px-5 sm:px-8"><dl className="divide-y divide-line border-y border-line">{PER_PARCEL.map(([a, b]) => <div key={a} className="grid gap-1 py-6 sm:grid-cols-2 sm:gap-8"><dt className="text-lg font-semibold">{a}</dt><dd className="text-lg text-muted">{b}</dd></div>)}</dl><Link href="/seller/login?new=1" className="mt-10 inline-flex h-14 items-center justify-center rounded-2xl bg-flame px-7 font-semibold text-ink transition hover:brightness-110">Open a free account</Link></div></> : <><PageHeader tone="route" title="Shipping works on every plan." intro="Parcels are paid from your wallet, one at a time. Plans add orders, seats and tools, for 30 days or a year. Nothing renews by itself." />
    <div className="mx-auto max-w-7xl px-5 sm:px-8"><PricingCards plans={plans} /><p className="mt-6 text-center text-sm text-muted">Prices may change.</p></div></>}
    <section className="mx-auto mt-24 grid max-w-7xl gap-8 px-5 pb-24 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
      <div><h2 className="text-balance text-4xl font-bold sm:text-5xl">Before you pay.</h2><p className="mt-4 text-lg text-muted">Anything else? <Link href="/contact" className="font-semibold text-brand underline decoration-accent decoration-2 underline-offset-4">Talk to us</Link>.</p></div>
      <div className="divide-y divide-line border-y border-line">{FAQ.map(([q, a]) => <details key={q} className="faq group"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-6 text-lg font-semibold">{q}<span aria-hidden className="relative h-4 w-4 shrink-0 before:absolute before:inset-x-0 before:top-[7px] before:h-0.5 before:bg-accent after:absolute after:inset-y-0 after:left-[7px] after:w-0.5 after:bg-accent after:transition-transform group-open:after:scale-y-0" /></summary><p className="max-w-xl pb-6 text-muted">{a}</p></details>)}</div></section>
    <section className="px-2 sm:px-4"><div className="flex flex-col items-start justify-between gap-8 rounded-[2rem] bg-flame px-6 py-12 text-ink sm:px-12 sm:py-16 lg:flex-row lg:items-center"><div><h2 className="text-balance text-3xl font-bold sm:text-5xl">Sending a lot of parcels?</h2><p className="mt-3 text-lg">Tell us your order volume and we will work out a price.</p></div><Link href="/contact" className="inline-flex h-14 shrink-0 items-center justify-center rounded-2xl bg-ink px-7 font-semibold text-white transition-colors hover:bg-route">Contact sales</Link></div></section>
  </>);
}
