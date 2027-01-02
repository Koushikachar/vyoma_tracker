"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CARD, INPUT, Notice, type Msg } from "@/components/ui";
import { postJson } from "@/lib/post-json";
import { fmtDate } from "@/lib/format";
import { shrink } from "@/components/seller/Kyc";
// Extra weight the courier billed on parcels booked here. Already taken from the wallet; accept it, or dispute it with photos within 7 days.
export type WeightChargeRow = { id: string; awb: string; declaredKg: number; chargedKg: number; paise: number; status: string; adminNote: string | null; createdAt: string; open: boolean };
const STATE: Record<string, string> = { OPEN: "Waiting for you", ACCEPTED: "Accepted", DISPUTED: "Dispute sent, we are checking", WON: "You won: money returned", LOST: "Dispute rejected" };
export default function WeightCharges({ rows, canEdit }: { rows: WeightChargeRow[]; canEdit: boolean }) {
  const r = useRouter(), [open, setOpen] = useState(""), [note, setNote] = useState(""), [pics, setPics] = useState<string[]>([]), [busy, setBusy] = useState(""), [msg, setMsg] = useState<Msg>(null);
  const reply = async (id: string, accept: boolean) => { setBusy(id); setMsg(null); const j = await postJson("/api/seller/records", { action: "weight-reply", id, accept, note, photos: pics.map(p => p.split(",")[1]) }); setBusy("");
    if (!j.success) { setMsg({ ok: false, t: j.error!.message }); return; } setMsg({ ok: true, t: accept ? "Charge accepted." : "Dispute sent. We will check your photos with the courier and tell you the result here." }); setOpen(""); setNote(""); setPics([]); r.refresh(); };
  const add = async (files: FileList | null) => { if (!files) return; const out = [...pics]; for (const f of Array.from(files).slice(0, 3 - pics.length)) out.push(await shrink(f)); setPics(out); };
  if (!rows.length) return null;
  return (<section className={CARD} aria-label="Weight charges"><h2 className="font-semibold">Weight charges from couriers</h2>
    <p className="mt-1 text-sm text-muted">The courier weighed these parcels heavier than you declared, and the difference was taken from your wallet. If your weight was right, dispute within 7 days with photos of the packed parcel on a weighing scale.</p>
    <div className="mt-3"><Notice msg={msg} /></div>
    <ul className="mt-2 divide-y divide-line">{rows.map(c => <li key={c.id} className="py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><div className="font-medium">{c.awb} <span className="ml-1 rounded-full bg-brand/10 px-2 py-0.5 text-xs text-brand">{c.open || c.status !== "OPEN" ? STATE[c.status] ?? c.status : "Closed"}</span></div>
        <div className="text-xs text-muted">You declared {c.declaredKg.toFixed(2)} kg · courier billed {c.chargedKg} kg · ₹{(c.paise / 100).toLocaleString("en-IN")} · {fmtDate(c.createdAt)}{c.adminNote ? ` · ${c.adminNote}` : ""}</div></div>
        {canEdit && c.status === "OPEN" && c.open && open !== c.id && <div className="flex gap-2"><button disabled={!!busy} onClick={() => reply(c.id, true)} className="btn-outline h-10 rounded-xl px-3 text-sm">Accept</button><button disabled={!!busy} onClick={() => { setOpen(c.id); setNote(""); setPics([]); }} className="btn-primary h-10 rounded-xl px-3 text-sm">Dispute</button></div>}</div>
      {open === c.id && <div className="mt-3 space-y-3 rounded-xl border border-line p-3">
        <label className="block text-xs text-muted">What is wrong?<textarea className={`${INPUT} mt-1 h-20 py-2`} maxLength={300} placeholder="e.g. Packed weight is 480 g, box 20 × 15 × 5 cm" value={note} onChange={e => setNote(e.target.value)} /></label>
        <label className="block text-xs text-muted">Photos (up to 3): the parcel on a weighing scale, and its size with a tape<input type="file" accept="image/*" multiple disabled={pics.length >= 3} className="mt-1 block w-full text-sm file:mr-3 file:h-11 file:rounded-xl file:border file:border-line file:bg-card file:px-3 file:text-fg" onChange={e => add(e.target.files)} /></label>
        {pics.length > 0 && <div className="flex flex-wrap gap-2">{pics.map((p, i) => <button key={i} type="button" onClick={() => setPics(pics.filter((_, j) => j !== i))} aria-label={`Remove photo ${i + 1}`} className="relative"><img src={p} alt={`Photo ${i + 1}`} className="h-20 w-20 rounded-lg object-cover" /><span className="absolute right-1 top-1 rounded bg-black/60 px-1 text-xs text-white">×</span></button>)}</div>}
        <div className="flex gap-2"><button disabled={!!busy} onClick={() => reply(c.id, false)} className="btn-primary h-11 rounded-xl">{busy === c.id ? "Sending…" : "Send dispute"}</button><button type="button" onClick={() => setOpen("")} className="btn-outline h-11 rounded-xl px-4">Back</button></div></div>}
    </li>)}</ul></section>);
}
