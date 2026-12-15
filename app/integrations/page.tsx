import type { Metadata } from "next";
import { CreditCard, MessageCircle, Radar, Store, Truck } from "lucide-react";
import PageHeader from "@/components/PageHeader";
export const metadata: Metadata = { title: "Integrations", description: "Which services Vyoma Route connects to, and what each needs." };
const G = [
  [Radar, "Tracking", [["Ekart", "Your Ekart Elite account: client ID, username and password"], ["Ship24 (many couriers)", "Needs a Ship24 key and plan"], ["Delhivery", "B2C: your Delhivery One API token. B2B: your API username and password, tracked by LR number"], ["Xpressbees", "Your Xpressbees panel email and password"], ["DHL, FedEx, UPS", "Need each carrier's developer credentials"], ["Other Indian couriers", "Through Ship24 coverage; not guaranteed for every courier"]]],
  [Truck, "Courier actions", [["Book, label and cancel", "B2C: Delhivery, Xpressbees and Ekart. B2B: Delhivery and Ekart. On the seller's own account (Scale plan)"], ["Delhivery re-attempt / address change", "Needs the seller's own Delhivery token"], ["Other couriers", "Not available yet. Handle manually in the courier's portal"]]],
  [MessageCircle, "Messaging", [["WhatsApp Business Platform", "Needs a Meta account, number and approved templates"], ["Email (SMTP)", "Used for account and password emails"]]],
  [Store, "Stores", [["WooCommerce", "Read-only API keys from the store"], ["Shopify", "Planned, not available yet"]]],
  [CreditCard, "Payments", [["Razorpay", "Needs Razorpay account and webhook set-up"]]],
] as const;
const soon = (s: string) => /planned|not available/i.test(s);
export default function Integrations() {
  return (<main className="pb-20">
    <PageHeader eyebrow="Integrations" title={<>Connected to the <span className="grad">tools you use</span></>} intro="An integration is only live once it has been configured and tested with real credentials. We do not claim coverage we cannot deliver." />
    <div data-stagger className="mx-auto grid max-w-6xl gap-5 px-4 sm:px-6 md:grid-cols-2">{G.map(([I, h, rows]) =>
      <section key={h} className="rounded-3xl border border-line bg-card/80 p-6">
        <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#2A1B8D] text-white"><I size={20} /></span><h2 className="text-lg font-bold">{h}</h2></div>
        <ul className="mt-5 space-y-3">{rows.map(([n, s]) => <li key={n} className="flex gap-3"><span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${soon(s) ? "bg-line" : "bg-[#FF7A00]"}`} />
          <div><div className="text-sm font-semibold">{n}{soon(s) && <span className="ml-2 rounded-full bg-line px-2 py-0.5 text-[11px] font-medium text-muted">Soon</span>}</div><div className="text-sm text-muted">{s}</div></div></li>)}</ul></section>)}</div>
  </main>);
}
