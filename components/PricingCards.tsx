"use client";
import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
import { planFeatures, periodPrice, YEARLY_MONTHS_CHARGED, type Interval, type Plan } from "@/lib/seller/plans";
type Info = { label: string; price: number; orders: number; seats: number };
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
export default function PricingCards({ plans }: { plans: Record<Plan, Info> }) {
  const [iv, setIv] = useState<Interval>("MONTHLY"); const seg = (on: boolean) => `h-10 rounded-full px-5 text-sm font-semibold transition ${on ? "bg-brand text-white shadow dark:text-[rgb(6_8_18)]" : "text-muted hover:text-fg"}`;
  return (<>
    <div className="flex flex-col items-center gap-3"><div role="group" aria-label="Billing period" className="inline-flex gap-1 rounded-full border border-line bg-card p-1"><button aria-pressed={iv === "MONTHLY"} onClick={() => setIv("MONTHLY")} className={seg(iv === "MONTHLY")}>Monthly</button><button aria-pressed={iv === "YEARLY"} onClick={() => setIv("YEARLY")} className={seg(iv === "YEARLY")}>Yearly</button></div>
      <span className="rounded-full bg-[#FFC107]/20 px-3 py-1 text-xs font-semibold text-[#8a5a00] dark:text-[#FFC107]">Yearly: pay {YEARLY_MONTHS_CHARGED} months, get 12</span></div>
    <div data-stagger className="mt-10 grid items-stretch gap-5 md:grid-cols-3">{(Object.keys(plans) as Plan[]).map(k => { const price = periodPrice(plans[k].price, iv); const hot = k === "GROWTH"; return (
      <div key={k} className={`relative flex flex-col rounded-3xl border p-7 transition ${hot ? "border-transparent bg-sun text-ink md:-translate-y-4" : "border-line bg-card"}`}>
        {hot && <span className="absolute -top-3 left-7 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">A good first upgrade</span>}
        <h2 className="text-lg font-semibold">{plans[k].label}</h2>
        <div className="mt-3 font-display text-4xl font-bold">{inr(price)}<span className={`text-sm font-normal ${hot ? "text-ink/80" : "text-muted"}`}> / {iv === "YEARLY" ? "year" : "30 days"}</span></div>
        <div className={`h-5 text-xs ${hot ? "text-ink/80" : "text-muted"}`}>{k !== "FREE" && iv === "YEARLY" ? `${inr(Math.round(price / 12))} a month · save ${inr(plans[k].price * 12 - price)}` : ""}</div>
        <ul className="mt-5 flex-1 space-y-2.5 text-sm">{planFeatures(k, plans[k]).map(f => <li key={f} className="flex gap-2.5"><Check size={18} className={`mt-px shrink-0 ${hot ? "" : "text-brand"}`} aria-hidden />{f}</li>)}</ul>
        <Link href="/seller/login?new=1" className={`mt-7 inline-flex h-12 items-center justify-center rounded-xl text-sm font-semibold transition ${hot ? "bg-ink text-white hover:bg-route" : "btn-outline"}`}>{k === "FREE" ? "Start free" : `Choose ${plans[k].label}`}</Link></div>); })}</div>
  </>);
}
