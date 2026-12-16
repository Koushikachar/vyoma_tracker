"use client";
import { useState } from "react";
import { Check, Package, Boxes } from "lucide-react";
// A working miniature of the Ship tab. Prices are examples and are labelled as such.
type Row = { name: string; note: string; price: number; best: number }; // best = 1 is the recommended one
const DATA: Record<"parcel" | "cargo", { from: string; what: string; rows: Row[] }> = {
  parcel: { from: "Surat to Delhi", what: "0.5 kg parcel, cash on delivery", rows: [{ name: "Delhivery Surface", note: "Strong record in this pincode", price: 116, best: 1 }, { name: "Xpressbees Surface", note: "Pickup requested for you", price: 94, best: 2 }, { name: "Ekart Surface", note: "Up to 7 days", price: 88, best: 3 }] },
  cargo: { from: "Udupi to Delhi", what: "3 boxes, 20 kg, with invoice", rows: [{ name: "Ekart Surface", note: "Up to 7 days", price: 742, best: 2 }, { name: "Delhivery B2B", note: "LR number and box labels", price: 690, best: 1 }] },
};
const pill = (on: boolean) => `inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors ${on ? "bg-route text-white" : "text-ink/75 hover:text-ink"}`;
export default function CompareDemo() {
  const [kind, setKind] = useState<"parcel" | "cargo">("parcel"); const [sort, setSort] = useState<"best" | "price">("best"); const [booked, setBooked] = useState<string | null>(null);
  const d = DATA[kind]; const order = [...d.rows].sort((a, b) => a[sort] - b[sort]);
  const change = (f: () => void) => { setBooked(null); f(); };
  return (
    <div className="w-full rounded-3xl bg-white p-4 text-ink shadow-[0_40px_80px_-40px_rgb(11_15_74/.6)] sm:p-6">
      <div role="group" aria-label="What are you shipping?" className="flex gap-1 rounded-xl bg-mist p-1"><button type="button" aria-pressed={kind === "parcel"} onClick={() => change(() => setKind("parcel"))} className={pill(kind === "parcel")}><Package size={16} />Parcel</button><button type="button" aria-pressed={kind === "cargo"} onClick={() => change(() => setKind("cargo"))} className={pill(kind === "cargo")}><Boxes size={16} />B2B cargo</button></div>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2"><div><div className="font-display text-lg font-bold">{d.from}</div><div className="text-sm text-ink/70">{d.what}</div></div>
        <div role="group" aria-label="Sort couriers" className="flex gap-4 text-sm font-semibold">{([["best", "Recommended"], ["price", "Cheapest"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={sort === k} onClick={() => change(() => setSort(k))} className={`border-b-2 pb-0.5 transition-colors ${sort === k ? "border-flame text-ink" : "border-transparent text-ink/65 hover:text-ink"}`}>{l}</button>)}</div></div>
      <ul className="relative mt-4 transition-[height] duration-500" style={{ height: d.rows.length * 80 }}>{d.rows.map(r => { const i = order.indexOf(r), top = i === 0, on = booked === r.name; return (
        <li key={kind + r.name} className={`demo-row absolute inset-x-0 top-0 flex h-[72px] items-center justify-between gap-3 rounded-2xl px-3 sm:px-4 ${top ? "bg-sun" : "bg-mist"}`} style={{ transform: `translateY(${i * 80}px)` }}>
          <div className="min-w-0"><div className="text-sm font-bold leading-tight">{r.name}</div><div className="truncate text-xs text-ink/75">{top ? (sort === "best" ? "Recommended. " : "Lowest price. ") : ""}{r.note}</div></div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3"><span className="font-display text-lg font-bold tabular-nums">₹{r.price}</span><button type="button" aria-label={`Book ${r.name} in this demo`} onClick={() => setBooked(on ? null : r.name)} className={`inline-flex h-10 w-[76px] items-center justify-center gap-1 rounded-xl text-sm font-semibold transition-colors ${on ? "bg-emerald-700 text-white" : "bg-ink text-white hover:bg-route"}`}>{on ? <><Check size={15} />Booked</> : "Book"}</button></div></li>); })}</ul>
      <p aria-live="polite" className="min-h-10 text-sm text-ink/75">{booked ? `${booked} is booked. In the real workspace you now get the label and a tracking link.` : "Try it: switch to B2B cargo, sort by price, or press Book. Prices are examples."}</p>
    </div>);
}
