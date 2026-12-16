import Link from "next/link";
import Horizon from "@/components/Horizon";
export default function NotFound() {
  return (<div className="px-2 pt-2 sm:px-4"><div className="relative overflow-hidden rounded-[2rem] bg-sun text-ink">
    <div className="hero-in relative z-10 mx-auto max-w-3xl px-5 pb-56 pt-20 text-center sm:pb-72 sm:pt-28">
      <h1 className="text-balance text-5xl font-bold sm:text-7xl">This page took a wrong turn.</h1>
      <p className="mt-5 text-lg">Error 404. The address may be old or mistyped.</p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row"><Link href="/" className="inline-flex h-14 items-center justify-center rounded-2xl bg-ink px-7 font-semibold text-white transition-colors hover:bg-route">Go to the home page</Link><Link href="/#track" className="inline-flex h-14 items-center justify-center rounded-2xl border-2 border-ink/80 px-7 font-semibold transition-colors hover:bg-ink hover:text-white">Track a parcel</Link></div></div>
    <Horizon className="pointer-events-none absolute inset-x-0 bottom-0 h-40 w-full sm:h-60" /></div></div>);
}
