import type { Metadata } from "next";
import { CreditCard, MessageCircle, Radar, Store, Truck } from "lucide-react";
import PageHeader from "@/components/PageHeader";
export const metadata: Metadata = { title: "Integrations", description: "Which services Vyoma Route connects to, and what each needs." };
const G = [
  [Radar, "Tracking", [["Ekart", "Your Ekart Elite account: client ID, username and password"], ["Ship24 (many couriers)", "Needs a Ship24 key and plan"], ["Delhivery", "B2C: your Delhivery One API token. B2B: your API username and password, tracked by LR number"], ["Xpressbees", "Your Xpressbees panel email and password"], ["Shadowfax", "The API token from Shadowfax 360 (API Integration page)"], ["DHL, FedEx, UPS", "Need each carrier's developer credentials"], ["Other Indian couriers", "Through Ship24 coverage; not guaranteed for every courier"]]],
  [Truck, "Courier actions", [["Book, label and cancel", "B2C: Delhivery, Xpressbees, Ekart and Shadowfax. B2B: Delhivery and Ekart. Paid from your wallet"], ["Delhivery re-attempt / address change", "For Delhivery B2C parcels booked here"], ["Other couriers", "Not available yet. Contact us and we arrange it"]]],
  [MessageCircle, "Messaging", [["WhatsApp Business Platform", "Needs a Meta account, number and approved templates"], ["Email (SMTP)", "Used for account and password emails"]]],
  [Store, "Stores", [["WooCommerce", "Read-only API keys from the store"], ["Shopify", "A read-only app you create in your own store"]]],
  [CreditCard, "Payments", [["PayU", "Wallet top-ups with UPI, cards and net banking"]]],
] as const;
const soon = (s: string) => /planned|not available/i.test(s);
export default function Integrations() {
  return (<>
    <PageHeader tone="ink" title="Our courier accounts, ready when you are." intro="An integration is only live once it has been configured and tested with real credentials. We do not claim coverage we cannot deliver." />
    <div className="mx-auto max-w-7xl space-y-16 px-5 pb-24 sm:px-8">{G.map(([I, h, rows]) =>
      <section key={h} className="grid gap-6 lg:grid-cols-[1fr_2.4fr] lg:gap-16"><h2 className="flex items-center gap-3 self-start text-2xl font-bold sm:text-3xl lg:sticky lg:top-28"><I size={28} className="text-brand" aria-hidden />{h}</h2>
        <ul className="divide-y divide-line border-y border-line">{rows.map(([n, d]) => <li key={n} className="grid gap-1 py-5 sm:grid-cols-[16rem_1fr] sm:gap-8"><span className="font-semibold">{n}{soon(d) && <span className="ml-2 rounded-md bg-line px-2 py-0.5 text-xs font-semibold">Not yet</span>}</span><span className="text-muted">{d}</span></li>)}</ul></section>)}</div>
  </>);
}
