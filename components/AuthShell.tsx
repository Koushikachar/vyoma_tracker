import { BadgeIndianRupee, Printer, RotateCcw, Truck } from "lucide-react";
// Split sign-in layout: yellow brand field with what a seller gets on desktop, just the form on phones.
const GETS: [typeof Truck, string, string][] = [
  [Truck, "Four couriers, one screen", "Live prices from Delhivery, Xpressbees, Ekart and Shadowfax for each parcel."],
  [BadgeIndianRupee, "Pay from your wallet", "No courier contract and no monthly fee. COD money comes back to your bank."],
  [Printer, "Labels and pickups done", "Print every label in one PDF and choose the day the courier collects."],
  [RotateCcw, "Failed deliveries and returns", "Ask the customer, re-attempt, or book a return pickup from the same place."],
];
export default function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="grid w-full gap-4 px-2 py-2 sm:px-4 lg:min-h-[calc(100svh-6rem)] lg:grid-cols-[1.05fr_1fr]">
      <section aria-label="What you get" className="relative hidden overflow-hidden rounded-[2rem] bg-sun px-10 py-12 text-ink lg:flex lg:flex-col lg:justify-center xl:px-16">
        <p className="max-w-lg text-balance font-display text-4xl font-bold leading-[1.08] tracking-tight xl:text-5xl">Ship with every courier from one account.</p>
        <ul className="mt-10 max-w-lg space-y-6">{GETS.map(([I, t, d]) => <li key={t} className="flex gap-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ink text-sun"><I size={20} aria-hidden /></span><span><span className="block font-semibold">{t}</span><span className="mt-0.5 block text-ink/80">{d}</span></span></li>)}</ul>
      </section>
      <section className="flex items-center justify-center px-3 py-10 sm:px-6"><div className="hero-in w-full max-w-md space-y-5">
        <div><h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>{subtitle && <p className="mt-2 text-muted">{subtitle}</p>}</div>
        {children}</div></section>
    </div>
  );
}
