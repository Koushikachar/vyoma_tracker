"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CARD, INPUT, Notice, type Msg } from "@/components/ui";
import type { CourierRule } from "@/lib/seller/courier-rules";
import { postJson } from "@/lib/post-json";
import { COURIERS, type CourierCode } from "@/lib/seller/ship-rules";
// Editing the seller's courier rules. "Book the best one for me" and booking many orders follow the first rule that fits a parcel.
type Row = { name: string; pay: "any" | "cod" | "prepaid"; minValue: string; maxValue: string; pincodes: string; maxKg: string; prefer: string[]; block: CourierCode[] };
const NAMES = Object.entries(COURIERS) as [CourierCode, string][];
const toRow = (r: CourierRule): Row => ({ name: r.name, pay: r.pay, minValue: r.minValue == null ? "" : String(r.minValue), maxValue: r.maxValue == null ? "" : String(r.maxValue), pincodes: r.pincodes.join(", "), maxKg: r.maxKg == null ? "" : String(r.maxKg), prefer: [0, 1, 2].map(i => r.prefer[i] ?? ""), block: r.block });
const blank = (): Row => ({ name: "", pay: "any", minValue: "", maxValue: "", pincodes: "", maxKg: "", prefer: ["", "", ""], block: [] });
const num = (s: string) => (s.trim() === "" ? null : Number(s));
export default function CourierRules({ rules, canEdit }: { rules: CourierRule[]; canEdit: boolean }) {
  const r = useRouter(), [rows, setRows] = useState<Row[]>(rules.map(toRow)), [busy, setBusy] = useState(false), [msg, setMsg] = useState<Msg>(null);
  const up = (i: number, x: Partial<Row>) => setRows(rows.map((y, j) => (j === i ? { ...y, ...x } : y)));
  const save = async () => { setBusy(true); setMsg(null);
    const j = await postJson("/api/seller/rates", { action: "courier-rules", rules: rows.map(x => ({ name: x.name.trim(), pay: x.pay, minValue: num(x.minValue), maxValue: num(x.maxValue), pincodes: x.pincodes.split(/[,\s]+/).filter(Boolean), maxKg: num(x.maxKg), prefer: [...new Set(x.prefer.filter(Boolean))], block: x.block })) });
    setBusy(false); setMsg(j.success ? { ok: true, t: "Rules saved. New bookings follow them." } : { ok: false, t: j.error!.message }); if (j.success) r.refresh(); };
  const sel = `field ${INPUT} mt-1`;
  return (<section className={CARD} aria-label="Courier rules"><h2 className="font-semibold">Courier rules</h2>
    <p className="mt-1 text-sm text-muted">Choose which courier goes first for which parcels, or hide a courier for some of them. The first rule that fits a parcel decides; with no rule, the best price and delivery record decide.</p>
    <div className="mt-3"><Notice msg={msg} /></div>
    <ol className="mt-3 space-y-4">{rows.map((x, i) => <li key={i} className="rounded-xl border border-line p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs text-muted sm:col-span-2">Rule {i + 1} name<input className={`${INPUT} mt-1`} maxLength={40} placeholder="e.g. Big COD orders" disabled={!canEdit} value={x.name} onChange={e => up(i, { name: e.target.value })} /></label>
        <label className="text-xs text-muted">Payment<select className={sel} disabled={!canEdit} value={x.pay} onChange={e => up(i, { pay: e.target.value as Row["pay"] })}><option value="any">Any</option><option value="cod">Cash on delivery</option><option value="prepaid">Prepaid</option></select></label>
        <label className="text-xs text-muted">Weight up to (kg)<input className={`${INPUT} mt-1`} inputMode="decimal" placeholder="Any" disabled={!canEdit} value={x.maxKg} onChange={e => up(i, { maxKg: e.target.value })} /></label>
        <label className="text-xs text-muted">Order value from (₹)<input className={`${INPUT} mt-1`} inputMode="decimal" placeholder="Any" disabled={!canEdit} value={x.minValue} onChange={e => up(i, { minValue: e.target.value })} /></label>
        <label className="text-xs text-muted">Order value up to (₹)<input className={`${INPUT} mt-1`} inputMode="decimal" placeholder="Any" disabled={!canEdit} value={x.maxValue} onChange={e => up(i, { maxValue: e.target.value })} /></label>
        <label className="text-xs text-muted sm:col-span-2">Delivery pincodes starting with<input className={`${INPUT} mt-1`} placeholder="Any, or e.g. 11, 4000" disabled={!canEdit} value={x.pincodes} onChange={e => up(i, { pincodes: e.target.value })} /></label>
        {x.prefer.map((p, k) => <label key={k} className="text-xs text-muted">{k === 0 ? "Use first" : k === 1 ? "Then" : "Then"}<select className={sel} disabled={!canEdit} value={p} onChange={e => up(i, { prefer: x.prefer.map((y, m) => (m === k ? e.target.value : y)) })}><option value="">No preference</option>{NAMES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>)}
        <fieldset className="text-xs text-muted sm:col-span-2 lg:col-span-4"><legend>Never use for these parcels</legend><div className="mt-1 flex flex-wrap gap-4">{NAMES.map(([c, n]) => <label key={c} className="flex min-h-11 items-center gap-2 text-sm text-fg"><input type="checkbox" className="h-5 w-5" disabled={!canEdit} checked={x.block.includes(c)} onChange={e => up(i, { block: e.target.checked ? [...x.block, c] : x.block.filter(b => b !== c) })} />{n}</label>)}</div></fieldset>
      </div>
      {canEdit && <div className="mt-3 flex flex-wrap gap-2">{i > 0 && <button type="button" onClick={() => setRows(rows.map((y, j) => (j === i - 1 ? x : j === i ? rows[i - 1] : y)))} className="btn-outline h-10 rounded-xl px-3">Move up</button>}<button type="button" onClick={() => setRows(rows.filter((_, j) => j !== i))} className="h-10 rounded-xl px-3 text-sm font-medium text-red-600 dark:text-red-400">Remove</button></div>}
    </li>)}</ol>
    {!rows.length && <p className="mt-3 text-sm text-muted">No rules yet.</p>}
    {canEdit && <div className="mt-4 flex flex-wrap gap-3">{rows.length < 20 && <button type="button" onClick={() => setRows([...rows, blank()])} className="btn-outline h-11 rounded-xl px-4">Add a rule</button>}<button disabled={busy} onClick={save} className="btn-primary h-11 rounded-xl">{busy ? "Saving…" : "Save rules"}</button></div>}
  </section>);
}
