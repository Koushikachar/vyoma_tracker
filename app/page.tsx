import { CATALOG } from "@/lib/carriers/catalog";
import Link from "next/link";
import { ArrowRight, Truck } from "lucide-react";
import Horizon from "@/components/Horizon";
import { SUBSCRIPTIONS } from "@/lib/seller/plans";
import TrackForm from "@/components/tracking/TrackForm";
import CompareDemo from "@/components/marketing/CompareDemo";
import Film from "@/components/marketing/Film";
import { BookScene, MoneyScene, RescueScene, TrackScene } from "@/components/marketing/Scenes";
const couriers = CATALOG.filter(c => c.code !== "ship24").map(c => c.name);
const PANELS = [
  { t: "Book parcels and cargo from one screen", d: "Enter the order once. Pick a courier, print the label, request the pickup. Send one small parcel or a load of boxes in different sizes with its invoice and e-way bill.", plan: "Works on every plan, including Free", cls: "bg-route text-white", soft: "text-white/85", Scene: BookScene },
  { t: "Give customers a tracking page that looks like yours", d: "Your name, colour and logo, in plain language. No courier jargon, and no more “where is my order?” calls for parcels that are already on the way.", plan: "Branded pages start on the Growth plan", cls: "bg-flame text-ink", soft: "text-ink/85", Scene: TrackScene },
  { t: "Save the delivery before it comes back", d: "A failed delivery becomes a case. Send the customer a link, they choose a new time or address, and you pass it to the courier.", plan: "The failed-delivery inbox starts on the Growth plan", cls: "bg-sun text-ink", soft: "text-ink/85", Scene: RescueScene },
  { t: "Find the COD money you are still owed", d: "Ship from your wallet and see the COD money coming to your bank. Parcels you ship elsewhere count too: check the courier’s settlement file for short or late payments.", plan: "File checks are part of the Scale plan", cls: "bg-ink text-white", soft: "text-white/85", Scene: MoneyScene },
];
const TOOLS: [string, string][] = [["Return pickups", "The courier collects a delivered parcel from the customer and brings it back to you."], ["Your courier rules", "Say which courier goes first for COD, heavy parcels or certain pincodes, or hide one."], ["Every label in one PDF", "Print up to 25 labels from different couriers at once, plus the pickup manifest."], ["Pick the pickup day", "Choose the day the courier collects, for each pickup address."], ["Weight disputes with photos", "Charged for extra weight? Send photos of the parcel on a scale and we check it."], ["One tracking number", "Every parcel gets a VR number that works whichever courier carries it."], ["Help from people", "Open a ticket from your workspace. We answer there and by email."], ["Bulk booking", "Book many orders at once with the best courier for each one."]];
const STEPS: [string, string][] = [["Add your address and some money", "Tell us where to collect and who you are, then top up your wallet with UPI, card or net banking. No courier contract needed."], ["Bring in your orders", "Type them in, import a CSV, or pull new orders from Shopify or WooCommerce."], ["Compare, book, send the link", "See live prices for that exact parcel and book one, or let us pick the best. Then share the tracking link on WhatsApp."]];
const FAQ: [string, string][] = [["Do I need my own courier account?", "No. We book on ours, and you pay from your wallet."], ["What does the price include?", "The price you see is the price taken from your wallet, with our service fee and GST included. If the courier later finds a different weight or brings the parcel back, that cost is charged separately."], ["Can I track parcels without booking here?", "Yes. Paste any tracking number at the top of this page. Coverage depends on the courier."]];
const start = "inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-ink px-7 font-semibold text-white transition-colors hover:bg-route";
export default function Home() {
  return (<>
    <section className="px-2 pt-2 sm:px-4"><div className="relative overflow-hidden rounded-[2rem] bg-sun text-ink">
      <Horizon className="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full opacity-90 sm:h-44" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 pb-32 pt-10 sm:px-8 sm:pb-40 sm:pt-14 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <div className="hero-in"><h1 className="text-balance text-[2.6rem] font-bold leading-[1.04] sm:text-6xl xl:text-[4.25rem]">All your couriers, <span className="whitespace-nowrap">side by side.</span></h1>
          <p className="mt-6 max-w-xl text-lg text-ink/85">Delhivery, Xpressbees, Ekart and Shadowfax on one screen. Add money to your wallet, pick a price, and we book the parcel and arrange the pickup.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row"><Link href="/seller/login?new=1" className={start}>Start free<ArrowRight size={18} /></Link><Link href="/pricing" className="inline-flex h-14 items-center justify-center rounded-2xl border-2 border-ink/80 px-7 font-semibold transition-colors hover:bg-ink hover:text-white">See pricing</Link></div></div>
        <div className="hero-in hero-in-2"><CompareDemo /></div></div></div>
      <div className="relative z-10 mx-auto -mt-16 max-w-4xl px-3 sm:-mt-20"><h2 className="sr-only">Track a parcel</h2><TrackForm /></div></section>

    <section aria-label="Couriers we can look up" className="mt-12 overflow-hidden py-6"><p className="mx-auto mb-5 max-w-7xl px-5 text-muted sm:px-8">Track parcels from all of these, even ones you did not book here.</p>
      <div className="marquee flex font-display text-2xl font-bold text-fg/75 sm:text-3xl">{[...couriers, ...couriers].map((c, i) => <span key={i} aria-hidden={i >= couriers.length || undefined} className="flex items-center gap-10 whitespace-nowrap pr-10">{c}<i className="h-2.5 w-2.5 rounded-full bg-accent" /></span>)}</div></section>

    <section className="px-2 pt-16 sm:px-4 sm:pt-24"><div className="mx-auto max-w-7xl px-3 sm:px-4"><h2 data-reveal className="max-w-3xl text-balance text-4xl font-bold sm:text-5xl">From a new order to money in the bank.</h2></div>
      <div data-stack className="mx-auto mt-10 max-w-7xl space-y-4 sm:mt-14">{PANELS.map(({ t, d, plan, cls, soft, Scene }) =>
        <article key={t} className="stack-panel lg:sticky lg:top-24"><div data-stack-in className={`grid items-center gap-10 rounded-[2rem] px-5 py-10 sm:px-10 sm:py-14 lg:min-h-[34rem] lg:grid-cols-[1fr_1.15fr] lg:gap-16 lg:px-16 ${cls}`}>
          <div><h3 className="text-balance text-3xl font-bold sm:text-4xl xl:text-5xl">{t}</h3><p className={`mt-5 max-w-md text-lg ${soft}`}>{d}</p>{SUBSCRIPTIONS && <p className="mt-6 text-sm font-semibold">{plan}</p>}</div>
          <div><Scene /></div></div></article>)}</div></section>

    <section className="mx-auto grid max-w-7xl gap-10 px-5 pt-24 sm:px-8 sm:pt-32 lg:grid-cols-[1fr_1.4fr] lg:gap-20"><h2 data-reveal className="text-balance text-4xl font-bold sm:text-5xl lg:sticky lg:top-32 lg:self-start">And the everyday jobs, done.</h2>
      <dl className="grid gap-x-10 sm:grid-cols-2">{TOOLS.map(([t, d]) => <div key={t} className="border-t border-line py-5"><dt className="text-lg font-semibold">{t}</dt><dd className="mt-1 text-muted">{d}</dd></div>)}</dl></section>

    <section className="mx-auto max-w-7xl px-5 pt-24 sm:px-8 sm:pt-32"><div className="grid items-end gap-6 md:grid-cols-[1.3fr_1fr]"><h2 data-reveal className="text-balance text-4xl font-bold sm:text-5xl">Watch one order go all the way.</h2><p data-reveal className="text-lg text-muted">Fourteen seconds, from the order arriving to the doorbell.</p></div>
      <div data-grow className="mt-10"><Film /></div></section>

    <section className="mx-auto grid max-w-7xl gap-12 px-5 pt-24 sm:px-8 sm:pt-32 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
      <div className="lg:sticky lg:top-32 lg:self-start"><h2 className="text-balance text-4xl font-bold sm:text-5xl">Three steps to your first booking.</h2><p className="mt-5 max-w-md text-lg text-muted">Start with ₹500. You only pay for the parcels you send.</p></div>
      <ol className="relative space-y-16 pl-16 sm:pl-24 lg:space-y-28 lg:pb-10"><span aria-hidden className="absolute bottom-0 left-5 top-2 w-1 rounded-full bg-line sm:left-7"><span data-draw className="absolute inset-0 origin-top rounded-full bg-accent" /><span data-rider className="absolute -left-[18px] top-0 grid h-10 w-10 place-items-center rounded-full bg-accent text-ink shadow-[0_10px_20px_-8px_rgb(11_15_74/.5)]"><Truck size={20} /></span></span>
        {STEPS.map(([t, d]) => <li key={t}><h3 className="text-2xl font-bold sm:text-3xl">{t}</h3><p className="mt-3 max-w-md text-lg text-muted">{d}</p></li>)}</ol></section>

    <section className="mx-auto grid max-w-7xl gap-8 px-5 pt-24 sm:px-8 sm:pt-32 lg:grid-cols-[1fr_1.2fr] lg:gap-20"><h2 className="text-balance text-4xl font-bold sm:text-5xl">Fair questions.</h2>
      <div className="divide-y divide-line border-y border-line">{FAQ.map(([q, a]) => <details key={q} className="faq group"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-6 text-lg font-semibold">{q}<span aria-hidden className="relative h-4 w-4 shrink-0 before:absolute before:inset-x-0 before:top-[7px] before:h-0.5 before:bg-accent after:absolute after:inset-y-0 after:left-[7px] after:w-0.5 after:bg-accent after:transition-transform group-open:after:scale-y-0" /></summary><p className="max-w-xl pb-6 text-muted">{a}</p></details>)}</div></section>

    <section className="px-2 pb-4 pt-24 sm:px-4 sm:pt-32"><div className="relative mx-auto overflow-hidden rounded-[2rem] bg-route text-white"><Horizon tone="dark" className="pointer-events-none absolute inset-x-0 bottom-0 h-48 w-full sm:h-72" />
      <div className="relative mx-auto max-w-3xl px-5 pb-60 pt-16 text-center sm:pb-80 sm:pt-24"><h2 className="text-balance text-4xl font-bold sm:text-6xl">Your next parcel could cost less.</h2><p className="mx-auto mt-5 max-w-xl text-lg text-white/85">Open a free workspace, check the prices for your next parcel, and book when you like one.</p>
        <Link href="/seller/login?new=1" className="mt-8 inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-sun px-7 font-semibold text-ink transition-colors hover:bg-white">Start free<ArrowRight size={18} /></Link></div></div></section>
  </>);
}
