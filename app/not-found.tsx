import Link from "next/link";
import Horizon from "@/components/Horizon";
export default function NotFound() {
  return (<main className="relative overflow-hidden">
    <div data-stagger className="relative z-10 mx-auto max-w-xl px-6 pt-20 text-center sm:pt-28">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Error 404</p>
      <h1 className="mt-3 font-display text-7xl font-bold sm:text-8xl"><span className="grad">Off route</span></h1>
      <p className="mt-4 text-lg text-muted">This page has taken a wrong turn. Let&apos;s get you back on the road.</p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row"><Link href="/" className="inline-flex h-12 items-center justify-center rounded-xl bg-[#FF7A00] px-6 text-sm font-semibold text-white transition hover:brightness-105">Back home</Link><Link href="/#track" className="btn-outline h-12 rounded-xl px-6">Track a shipment</Link></div>
    </div>
    <Horizon className="mt-14 block h-32 w-full sm:h-48" />
  </main>);
}
