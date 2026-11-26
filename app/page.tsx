import { CATALOG } from "@/lib/carriers/catalog";
import { STATUSES } from "@/lib/carriers/types";
import Horizon from "@/components/Horizon";
import Link from "next/link";
import TrackForm from "@/components/tracking/TrackForm";
import Timeline from "@/components/timeline/Timeline";
import { Search, GitMerge, Route as RouteIcon, ShieldCheck } from "lucide-react";
const steps = [[Search, "Enter your ID", "Paste any tracking number or AWB. We detect the carrier, or you pick it."], [GitMerge, "We normalize it", "Each carrier speaks differently. We translate it into one standard status."], [RouteIcon, "See one timeline", "A clean journey from pickup to doorstep, in plain language."]] as const;
const demo = [{ status: "ORDER_CREATED", location: "Hyderabad", eventTime: "2026-10-01T09:00:00Z" }, { status: "PICKED_UP", location: "Hyderabad", eventTime: "2026-10-01T15:00:00Z" },
  { status: "IN_TRANSIT", location: "Nagpur", eventTime: "2026-10-02T21:00:00Z" }, { status: "OUT_FOR_DELIVERY", location: "Bengaluru", eventTime: "2026-10-04T08:00:00Z" }];
const couriers = CATALOG.filter(c => c.code !== "ship24").map(c => c.name);
const stats: [string, string][] = [[`${couriers.length}+`, "Couriers covered"], ["1", "Tracking ID"], [`${STATUSES.length - 1}`, "Clear statuses"], ["24/7", "Self-serve tracking"]]; // real counts from the code, no invented metrics
const eyebrow = "text-xs font-semibold uppercase tracking-[0.2em] text-accent";
export default function Home() {
  return (<>
    <section id="hero" className="relative overflow-hidden"><div className="aurora" data-parallax="14" aria-hidden /><div className="grid-bg" aria-hidden />
      <div data-stagger className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6 pt-16 sm:pt-24 text-center">
        <span className="inline-flex max-w-full items-center gap-2 rounded-full glass px-4 py-1.5 text-[11px] font-semibold tracking-wider sm:tracking-widest uppercase text-brand"><ShieldCheck size={14} className="text-accent" />Smarter shipping. Seamless growth.</span>
        <h1 data-hero className="mt-7 text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.05]">Track Every Shipment.<br /><span className="grad">From One Place.</span></h1>
        <p className="mt-5 text-base sm:text-lg text-muted max-w-xl mx-auto">Ekart, Delhivery and more in one simple timeline. Paste a tracking ID and see exactly where your parcel is.</p>
        <div className="mt-9"><TrackForm /></div></div>
      <Horizon className="relative mt-10 sm:mt-14 block h-28 w-full sm:h-44 lg:h-56" /></section>
    {/* Couriers we track: one slow, endless strip (pauses on hover, still for reduced-motion users) */}
    <section aria-label="Couriers we track" className="overflow-hidden border-b border-line bg-card/70 py-5">
      <div className="marquee flex text-sm font-semibold text-muted">{[...couriers, ...couriers].map((c, i) => <span key={i} aria-hidden={i >= couriers.length || undefined} className="flex items-center gap-10 whitespace-nowrap pr-10">{c}<i className="h-1.5 w-1.5 rounded-full bg-accent" /></span>)}</div></section>
    <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-16 sm:pt-20"><div data-reveal className="contours overflow-hidden rounded-[2rem] bg-[#2A1B8D] text-white shadow-[0_30px_70px_-35px_#2A1B8D]">
      <dl data-stagger className="grid grid-cols-2 lg:grid-cols-4">{stats.map(([v, l], i) => <div key={l} className={`px-5 py-8 text-center sm:py-10 ${i % 2 ? "" : "border-r border-white/10"} ${i < 2 ? "border-b border-white/10 lg:border-b-0" : ""} ${i === 1 ? "lg:border-r" : ""}`}>
        <dt className="sr-only">{l}</dt><dd className="font-display text-4xl font-bold sm:text-5xl">{v.replace(/\+$/, "")}{v.endsWith("+") && <span className="text-[#FF7A00]">+</span>}</dd><dd className="mt-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#FFC107]">{l}</dd></div>)}</dl></div></section>
    <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-24"><div data-reveal><p className={eyebrow}>How it works</p><h2 className="mt-2 text-3xl sm:text-4xl font-bold">How Vyoma Route works</h2></div>
      <div data-stagger className="mt-10 grid gap-5 md:grid-cols-3">{steps.map(([I, t, d], n) => <div key={t} className="group relative overflow-hidden rounded-2xl border border-line bg-card/80 p-7 transition hover:-translate-y-1 hover:shadow-[0_20px_50px_-30px_rgb(var(--brand)/.5)]">
        <span className="absolute left-0 top-7 h-10 w-1 rounded-r-full bg-accent" /><div className="flex items-center justify-between"><span className="grid place-items-center w-11 h-11 rounded-xl bg-brand/10 text-brand"><I size={20} /></span><span className="font-display text-3xl font-bold text-line">0{n + 1}</span></div>
        <h3 className="mt-5 font-semibold text-lg">{t}</h3><p className="mt-2 text-sm text-muted">{d}</p></div>)}</div></section>
    <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 pb-20 sm:pb-24 grid gap-10 md:grid-cols-2 md:gap-12 items-center"><div data-reveal><p className={eyebrow}>Clarity</p><h2 className="mt-2 text-3xl sm:text-4xl font-bold">One clear journey</h2><p className="mt-4 text-muted">No carrier jargon. Every update is translated into plain language, and the raw carrier wording stays one click away under “View carrier details”.</p></div>
      <div data-reveal className="rounded-3xl border border-line bg-card/80 p-6 sm:p-8"><div className="text-xs uppercase tracking-widest text-muted mb-6">Sample timeline (illustrative)</div><Timeline events={demo} /></div></section>
    <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-20"><div data-reveal className="contours relative overflow-hidden rounded-[2rem] bg-[#2A1B8D] px-6 py-12 text-white sm:px-12 sm:py-16">
      <div className="relative max-w-xl"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#FFC107]">For online sellers</p><h2 className="mt-3 text-3xl sm:text-4xl font-bold">Ship smarter. Grow faster.</h2>
        <p className="mt-4 text-white/75">Orders, NDRs, COD checks and branded tracking pages for your customers, all in one seller workspace.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row"><Link href="/seller/login" className="inline-flex h-12 items-center justify-center rounded-xl bg-[#FF7A00] px-6 text-sm font-semibold text-white transition hover:brightness-105">Create free seller account</Link>
          <Link href="/pricing" className="inline-flex h-12 items-center justify-center rounded-xl border border-white/30 px-6 text-sm font-semibold text-white transition hover:bg-white/10">See pricing</Link></div></div>
      <div aria-hidden className="absolute -right-10 -bottom-6 hidden w-[46%] md:block"><Horizon tone="dark" className="h-56 w-full" /></div></div></section>
  </>);
}
