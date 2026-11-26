import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import Horizon from "@/components/Horizon";
export const metadata = { title: "About Vyoma Route | Vyoma Route" };
// Brand values straight from the brandbook.
const VALUES: [string, string][] = [["Clarity", "Make shipping easier to understand."], ["Trust", "Be dependable, precise and transparent."], ["Momentum", "Help merchants move forward."], ["Access", "Build for businesses of every size."]];
const PRINCIPLES: [string, string][] = [
  ["Official APIs only", "Carriers are connected through official or authorized APIs. No scraping, no guesswork."],
  ["One status model", "Every carrier event is normalized into one standard set of statuses, from booked to delivered."],
  ["Nothing hidden", "The original carrier wording is always kept, one click away under “View carrier details”."],
];
export default function Page() {
  return (<main className="pb-20">
    <PageHeader eyebrow="About us" title={<>The shipping platform for <span className="grad">growing online brands</span></>} intro="Vyoma Route brings merchants and shipping operations together in one simpler, more connected experience: one tracking ID, one clear timeline, whatever the carrier." />
    <section className="mx-auto max-w-6xl px-4 sm:px-6"><div data-reveal className="relative overflow-hidden rounded-[2rem] bg-[#2A1B8D] text-white">
      <div className="contours relative grid gap-8 px-6 pt-10 pb-40 sm:px-12 sm:pt-14 sm:pb-48 md:grid-cols-2">
        <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#FFC107]">Horizon &amp; orientation</p><h2 className="mt-3 text-3xl font-bold sm:text-4xl">A sunrise and a road that leads to it.</h2></div>
        <p className="text-white/80 md:pt-9">Our mark is a rising sun over two converging roads: every shipment heading somewhere, and every merchant moving forward. We build the tools that make that journey clear, for the seller and for their customer.</p></div>
      <Horizon tone="dark" className="pointer-events-none absolute inset-x-0 bottom-0 h-40 w-full sm:h-48" /></div></section>
    <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">What we stand for</p><h2 className="mt-2 text-3xl font-bold sm:text-4xl">Our values</h2>
      <div data-stagger className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{VALUES.map(([t, d]) => <div key={t} className="relative rounded-2xl border border-line bg-card/80 p-6 pl-8"><span className="absolute left-0 top-6 h-10 w-1 rounded-r-full bg-accent" />
        <h3 className="font-display text-sm font-bold uppercase tracking-[0.15em] text-brand">{t}</h3><p className="mt-2 text-sm text-muted">{d}</p></div>)}</div></section>
    <section className="mx-auto mt-20 grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
      <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">How we work</p><h2 className="mt-2 text-3xl font-bold sm:text-4xl">Built on trust</h2><p className="mt-3 text-muted">Live carrier integrations go live as soon as their credentials are connected, and we only call an integration live when it actually is.</p></div>
      <ol data-stagger className="space-y-4">{PRINCIPLES.map(([t, d], i) => <li key={t} className="flex gap-4 rounded-2xl border border-line bg-card/80 p-5"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/10 font-display font-bold text-brand">0{i + 1}</span><div><h3 className="font-semibold">{t}</h3><p className="mt-1 text-sm text-muted">{d}</p></div></li>)}</ol>
    </section>
    <section className="mx-auto mt-20 max-w-3xl px-4 text-center sm:px-6"><h2 className="text-3xl font-bold">Ready to ship smarter?</h2><p className="mt-3 text-muted">Track a parcel now, or set up your seller workspace in minutes.</p>
      <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row"><Link href="/#track" className="inline-flex h-12 items-center justify-center rounded-xl bg-[#FF7A00] px-6 text-sm font-semibold text-white transition hover:brightness-105">Track a shipment</Link><Link href="/seller/login" className="btn-outline h-12 rounded-xl px-6">For sellers</Link></div></section>
  </main>);
}
