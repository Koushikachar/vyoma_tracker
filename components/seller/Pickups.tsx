"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CARD, INPUT, Notice, type Msg } from "@/components/ui";
import { postJson } from "@/lib/post-json";
import { fmtDate } from "@/lib/format";
// Choose the day the courier collects your booked parcels.
export type PickupReq = { id: string; date: string; couriers: string; parcels: number; place: string };
export default function Pickups({ places, days, requests, canEdit }: { places: { id: string; name: string; city: string; isDefault: boolean }[]; days: string[]; requests: PickupReq[]; canEdit: boolean }) {
  const r = useRouter(), [place, setPlace] = useState(places.find(p => p.isDefault)?.id ?? places[0]?.id ?? ""), [day, setDay] = useState(days[0] ?? ""), [busy, setBusy] = useState(false), [msg, setMsg] = useState<Msg>(null);
  const go = async () => { setBusy(true); setMsg(null); const j = await postJson("/api/seller/ship", { action: "pickup", pickupId: place, date: day }); setBusy(false);
    if (!j.success) { setMsg({ ok: false, t: j.error!.message }); return; } const failed = (j.failed as string[]) ?? []; setMsg({ ok: true, t: `Pickup requested for ${fmtDate(day)} with ${(j.couriers as string[]).join(", ")} (${j.parcels} parcels).${failed.length ? ` Not accepted: ${failed.join(" · ")}` : ""}` }); r.refresh(); };
  if (!places.length) return null;
  return (<section className={CARD} aria-label="Schedule a pickup"><h2 className="font-semibold">Schedule a pickup</h2>
    <p className="mt-1 text-sm text-muted">We ask Delhivery for the next working day when you book. Choose another day here if you need to. Xpressbees, Ekart and Shadowfax collect by themselves after booking. To cancel a pickup, open a ticket under Help and support.</p>
    <div className="mt-3"><Notice msg={msg} /></div>
    {canEdit && <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <label className="text-xs text-muted">Pickup address<select className={`field ${INPUT} mt-1`} value={place} onChange={e => setPlace(e.target.value)}>{places.map(p => <option key={p.id} value={p.id}>{p.name}, {p.city}</option>)}</select></label>
      <label className="text-xs text-muted">Day<select className={`field ${INPUT} mt-1`} value={day} onChange={e => setDay(e.target.value)}>{days.map((d, i) => <option key={d} value={d}>{i === 0 ? "Today" : fmtDate(d)}</option>)}</select></label>
      <button disabled={busy || !place || !day} onClick={go} className="btn-primary h-11 rounded-xl">{busy ? "Requesting…" : "Request pickup"}</button></div>}
    {requests.length > 0 && <ul className="mt-4 divide-y divide-line text-sm">{requests.map(x => <li key={x.id} className="flex justify-between gap-3 py-2"><span>{fmtDate(x.date)} · {x.place}</span><span className="text-muted">{x.couriers} · {x.parcels} parcels</span></li>)}</ul>}
  </section>);
}
