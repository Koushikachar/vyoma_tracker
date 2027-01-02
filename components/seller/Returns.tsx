"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CARD, INPUT, Notice, type Msg } from "@/components/ui";
import { postJson } from "@/lib/post-json";
import type { Order } from "@/components/seller/ship-shared";
// Return pickups: the courier collects a delivered parcel from the customer and brings it back to your pickup address. Paid from the wallet.
const STATE: Record<string, string> = { NEW: "Pickup booked", IN_TRANSIT: "On the way back", NDR: "Pickup failed", DELIVERED: "Back with you", RTO: "Not collected" };
export default function Returns({ orders, canEdit }: { orders: Order[]; canEdit: boolean }) {
  const r = useRouter(), [q, setQ] = useState(""), [busy, setBusy] = useState(""), [msg, setMsg] = useState<Msg>(null), [price, setPrice] = useState<{ id: string; price: number; to: string } | null>(null);
  const returns = orders.filter(o => o.returnOf), taken = new Set(returns.map(o => o.returnOf));
  const can = useMemo(() => { const s = q.trim().toLowerCase(); return orders.filter(o => o.status === "DELIVERED" && !o.returnOf && !taken.has(o.id) && (!s || [o.orderNo, o.trackId, o.customerName, o.awb].some(x => x?.toLowerCase().includes(s)))).slice(0, 20); }, [orders, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const call = async (body: object, key: string) => { setBusy(key); setMsg(null); const j = await postJson("/api/seller/ship", body); setBusy(""); if (!j.success) setMsg({ ok: false, t: j.error!.message }); return j; };
  const check = async (o: Order) => { setPrice(null); const j = await call({ action: "return-quote", id: o.id }, `q${o.id}`); if (j.success) setPrice({ id: o.id, price: j.price as number, to: j.to as string }); };
  const book = async () => { if (!price) return; const j = await call({ action: "return-book", id: price.id, price: price.price }, `b${price.id}`); if (j.success) { setMsg({ ok: true, t: j.demo ? `Demo return booked. Tracking number ${j.trackId}: open Track to follow it. No money was taken.` : `Return pickup booked with ${j.courier}. Tracking number ${j.trackId ?? j.awb}. ₹${j.charged} was taken from your wallet.` }); setPrice(null); r.refresh(); } };
  const cancel = async (o: Order) => { if (!confirm(`Cancel the return pickup ${o.trackId ?? o.awb}?`)) return; const j = await call({ action: "cancel", id: o.id }, `c${o.id}`); if (j.success) { setMsg({ ok: true, t: `Return cancelled.${j.refunded ? ` ₹${j.refunded} is back in your wallet.` : ""}` }); r.refresh(); } };
  const ghost = "btn-outline h-10 rounded-xl px-3 text-sm";
  return (<div className="space-y-5">
    <Notice msg={msg} />
    {canEdit && <section className={CARD} aria-label="Book a return pickup"><h2 className="font-semibold">Book a return pickup</h2>
      <p className="mt-1 text-sm text-muted">Pick a delivered order. The courier collects it from the customer and brings it back to your main pickup address. You pay only when you book.</p>
      <label className="mt-3 block text-xs text-muted">Find an order<input className={`${INPUT} mt-1`} placeholder="Order number, tracking number or customer name" value={q} onChange={e => { setQ(e.target.value); setPrice(null); }} /></label>
      {can.length === 0 ? <p className="mt-3 text-sm text-muted">{q ? "No delivered order matches." : "No delivered orders yet. Orders can be returned once they are delivered."}</p> :
        <ul className="mt-3 divide-y divide-line">{can.map(o => <li key={o.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0"><div className="font-medium">{o.orderNo}{o.trackId && <span className="ml-2 text-xs text-muted">{o.trackId}</span>}</div><div className="truncate text-xs text-muted">{o.customerName ?? "Customer"} · {o.pincode} · ₹{o.amount.toLocaleString("en-IN")}</div></div>
          {price?.id === o.id ? <div className="flex flex-wrap items-center gap-2"><span className="text-sm">₹{price.price} · back to {price.to}</span><button disabled={!!busy} onClick={book} className="btn-primary h-10 rounded-xl px-4">{busy === `b${o.id}` ? "Booking…" : `Book pickup for ₹${price.price}`}</button></div>
            : <button disabled={!!busy} onClick={() => check(o)} className={ghost}>{busy === `q${o.id}` ? "Checking…" : "Check return price"}</button>}</li>)}</ul>}
    </section>}
    <section className={CARD} aria-label="Your returns"><h2 className="font-semibold">Your returns</h2>
      {returns.length === 0 ? <p className="mt-2 text-sm text-muted">No returns yet.</p> : <ul className="mt-2 divide-y divide-line">{returns.map(o => <li key={o.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0"><div className="font-medium">{o.trackId ?? o.orderNo} <span className="ml-1 rounded-full bg-brand/10 px-2 py-0.5 text-xs text-brand">{o.awb ? STATE[o.status] ?? o.status : "Checking with courier"}</span></div>
          <div className="truncate text-xs text-muted">{o.orderNo} · {o.customerName ?? "Customer"} · {o.carrierName ?? ""} {o.awb ?? ""}</div></div>
        <div className="flex gap-2">{o.trackId && <a href={`/track/${o.trackId}`} target="_blank" className={ghost}>Track</a>}{canEdit && o.awb && !o.awb.startsWith("VYT-") && o.status === "NEW" && <button disabled={!!busy} onClick={() => cancel(o)} className={`${ghost} text-red-500`}>Cancel</button>}</div></li>)}</ul>}
    </section></div>);
}
