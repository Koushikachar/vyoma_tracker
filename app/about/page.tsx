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
  return (<>
    <PageHeader title="Shipping should be the easy part." intro="Vyoma Route brings merchants and couriers together in one simpler, more connected place: your own rates and one tracking timeline, whatever the courier." />
    <section className="mx-auto grid max-w-7xl gap-8 px-5 sm:px-8 lg:grid-cols-2 lg:gap-20"><h2 data-reveal className="text-balance text-4xl font-bold sm:text-5xl">A sunrise, and a road that leads to it.</h2>
      <p className="text-lg text-muted">Our mark is a rising sun over two roads that meet: every parcel heading somewhere, and every merchant moving forward. We build the tools that make that journey clear, for the seller and for their customer.</p></section>
    <section className="mt-20 px-2 sm:px-4"><div className="relative h-72 overflow-hidden rounded-[2rem] bg-route sm:h-[28rem]"><Horizon tone="dark" className="absolute inset-x-0 bottom-0 h-full w-full" /></div></section>
    <section className="mx-auto mt-24 max-w-7xl px-5 sm:px-8"><h2 className="text-4xl font-bold sm:text-5xl">What we stand for.</h2>
      <dl className="mt-10 grid gap-x-16 border-t border-line sm:grid-cols-2">{VALUES.map(([t, d]) => <div key={t} className="border-b border-line py-8"><dt className="font-display text-2xl font-bold text-brand">{t}</dt><dd className="mt-2 text-lg text-muted">{d}</dd></div>)}</dl></section>
    <section className="mx-auto mt-24 grid max-w-7xl gap-8 px-5 pb-24 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:gap-20"><div className="lg:sticky lg:top-28 lg:self-start"><h2 className="text-balance text-4xl font-bold sm:text-5xl">How we work.</h2><p className="mt-4 text-lg text-muted">We only call an integration live when it actually is.</p></div>
      <ul className="divide-y divide-line border-y border-line">{PRINCIPLES.map(([t, d]) => <li key={t} className="py-8"><h3 className="text-2xl font-bold">{t}</h3><p className="mt-2 max-w-xl text-lg text-muted">{d}</p></li>)}</ul></section>
    <section className="px-2 sm:px-4"><div className="flex flex-col items-start justify-between gap-8 rounded-[2rem] bg-sun px-6 py-12 text-ink sm:px-12 sm:py-16 lg:flex-row lg:items-center"><h2 className="max-w-2xl text-balance text-3xl font-bold sm:text-5xl">Try it with your next order.</h2><div className="flex flex-col gap-3 sm:flex-row"><Link href="/seller/login?new=1" className="inline-flex h-14 shrink-0 items-center justify-center rounded-2xl bg-ink px-7 font-semibold text-white transition-colors hover:bg-route">Start free</Link><Link href="/#track" className="inline-flex h-14 items-center justify-center rounded-2xl border-2 border-ink/80 px-7 font-semibold transition-colors hover:bg-ink hover:text-white">Track a parcel</Link></div></div></section>
  </>);
}
