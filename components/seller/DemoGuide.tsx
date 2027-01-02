"use client";
import type { View } from "@/components/seller/Intelligence";
import type { Order } from "@/components/seller/ship-shared";
import { CARD } from "@/components/ui";
// Shown while demo orders are loaded: every feature to try, one click away, and how our tracking number is made.
export default function DemoGuide({ orders, go }: { orders: Order[]; go: (v: View) => void }) {
  const demo = orders.filter(o => o.orderNo.startsWith("DEMO-")); if (!demo.length) return null;
  const vr = demo.find(o => o.trackId && !o.returnOf)?.trackId, old = demo.some(o => o.awb && !o.trackId);
  const steps: [string, string, View | null][] = [
    ["Book a parcel", "Open Ship a parcel, pick DEMO-1007, fill the address, choose any courier and press Book. You get a VR tracking number. Demo bookings use a test courier: no money moves.", "ship"],
    ["Track it", "Open the VR number on the tracking page, or paste it in Track a parcel on the home page.", null],
    ["Save a failed delivery", "DEMO-1003: the customer asked for a re-attempt after 6 pm.", "ndr"],
    ["Book a return", "Open Returns, pick DEMO-1001, check the price and book. The return gets its own VR number.", "returns"],
    ["Dispute a weight charge", "DEMO-1009 was charged for 1.5 kg. Dispute it with a photo; an admin decides in Shipping and wallets.", "weight"],
    ["Set a courier rule", "For example: COD over ₹2,000 always goes with Delhivery first.", "courier"],
    ["Ask for help", "Send a ticket. An admin answers under Support tickets, and you get an email.", "support"],
  ];
  return (<section className={CARD} aria-label="Try the demo"><h2 className="font-semibold">Try every feature with the demo orders</h2>
    {old && <p className="mt-2 rounded-xl bg-amber-500/10 p-3 text-sm">These demo orders were loaded before tracking numbers existed. In Orders, remove the demo data and load it again.</p>}
    <ol className="mt-3 grid gap-x-8 sm:grid-cols-2">{steps.map(([t, d, v], i) => <li key={t} className="flex gap-3 border-t border-line py-3">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand/15 text-sm font-semibold text-brand">{i + 1}</span>
      <div className="min-w-0"><div className="font-medium">{t}</div><p className="text-sm text-muted">{d}</p>
        {v ? <button onClick={() => go(v)} className="mt-1 text-sm font-semibold text-brand hover:underline">Open</button> : vr && <a href={`/track/${vr}`} target="_blank" className="mt-1 inline-block text-sm font-semibold text-brand hover:underline">Track {vr}</a>}</div></li>)}</ol>
    <details className="mt-3 rounded-xl border border-line p-3 text-sm"><summary className="cursor-pointer font-medium">How the VR tracking number is made</summary>
      <p className="mt-2 text-muted">When a parcel is booked, we create its number: <b>VR</b> plus 10 random letters and digits, for example VR7K2M9QX4TD. We leave out I, L, O and U so it is easy to read out on the phone. It is saved with the order and points to the courier&apos;s own number behind it. Anyone can track it on our tracking page, whichever courier carries the parcel. If you cancel and book with another courier, the VR number stays the same, so the link you sent the customer keeps working.</p></details>
  </section>);
}
