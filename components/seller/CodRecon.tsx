"use client";
import { postJson } from "@/lib/post-json";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Saved from "@/components/seller/Saved";
import { Upload, Download } from "lucide-react";
import { readCsv, pick, num, csvOut, cell } from "@/lib/seller/csv";
type O = { orderNo: string; paymentType: string; amount: number; awb: string | null; status: string };
const inr = (v: number) => `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const KINDS = [["ALL", "All"], ["MATCHED", "Matched"], ["SHORT", "Short-paid"], ["EXCESS", "Over-paid"], ["PENDING", "Not settled"], ["UNKNOWN", "Not in orders"]] as const;
const CLS: Record<string, string> = { MATCHED: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400", SHORT: "bg-red-500/15 text-red-500", EXCESS: "bg-amber-500/15 text-amber-600 dark:text-amber-400", PENDING: "bg-brand/15 text-brand", UNKNOWN: "bg-line text-muted" };
type SavedCod = { id: string; awb: string; orderNo: string | null; expected: number; received: number; diff: number; ref: string; kind: string; status: string; note: string | null };
export default function CodRecon({ orders, saved }: { orders: O[]; saved: SavedCod[] }) {
  const router = useRouter(); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const file = useRef<HTMLInputElement>(null); const [lines, setLines] = useState<{ awb: string; amount: number; ref: string }[] | null>(null); const [kind, setKind] = useState("ALL"); const [err, setErr] = useState("");
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => { const t = await e.target.files?.[0]?.text(); e.target.value = ""; if (!t) return;
    const r = readCsv(t).map(x => ({ awb: pick(x, ["awb", "tracking", "trackingid", "waybill"]), amount: num(pick(x, ["amount", "codamount", "remitted", "settled", "remittance"])), ref: pick(x, ["reference", "utr", "settlementid", "remittanceid"]) })).filter(x => x.awb && Number.isFinite(x.amount));
    if (!r.length) return setErr("No usable rows. The file needs an awb column and an amount column."); setErr(""); setLines(r); };
  // Expected = COD orders marked delivered. A delivered status is NOT proof of remittance, so each is matched to the courier's settlement line by AWB.
  const rows = useMemo(() => { if (!lines) return []; const got = new Map<string, { amount: number; ref: string }>(); for (const l of lines) { const p = got.get(l.awb); got.set(l.awb, { amount: (p?.amount ?? 0) + l.amount, ref: p?.ref || l.ref }); }
    const exp = orders.filter(o => o.paymentType === "COD" && o.awb && o.status === "DELIVERED"); const seen = new Set<string>();
    const a = exp.map(o => { seen.add(o.awb!); const g = got.get(o.awb!); const d = g ? Math.round((g.amount - o.amount) * 100) / 100 : null;
      return { awb: o.awb!, orderNo: o.orderNo, expected: o.amount, received: g?.amount ?? null, diff: d, ref: g?.ref ?? "", kind: !g ? "PENDING" : Math.abs(d!) <= 1 ? "MATCHED" : d! < 0 ? "SHORT" : "EXCESS" }; });
    return [...a, ...[...got].filter(([k]) => !seen.has(k)).map(([k, g]) => ({ awb: k, orderNo: "—", expected: 0, received: g.amount, diff: g.amount, ref: g.ref, kind: "UNKNOWN" }))]; }, [lines, orders]);
  const shown = rows.filter(r => kind === "ALL" || r.kind === kind); const n = (k: string) => rows.filter(r => r.kind === k).length;
  const expTotal = rows.reduce((s, r) => s + r.expected, 0), recTotal = rows.reduce((s, r) => s + (r.received ?? 0), 0);
  const short = rows.filter(r => r.kind === "SHORT").reduce((s, r) => s + -(r.diff ?? 0), 0), pend = rows.filter(r => r.kind === "PENDING").reduce((s, r) => s + r.expected, 0);
  const post = (b: object) => postJson("/api/seller/records", b);
  const issues = rows.filter(r => r.kind === "SHORT" || r.kind === "EXCESS" || r.kind === "UNKNOWN");
  const saveIssues = async () => { const j = await post({ action: "cod-save", lines: issues.map(r => ({ awb: r.awb, orderNo: r.orderNo === "—" ? undefined : r.orderNo, expected: r.expected, received: r.received ?? 0, ref: r.ref, kind: r.kind })) }); setMsg(j.success ? { ok: true, t: `${j.added} saved${j.skipped ? `, ${j.skipped} were already saved` : ""}.` } : { ok: false, t: j.error?.message ?? "Failed." }); if (j.success) router.refresh(); };
  const change = async (id: string, status: string, note: string) => { const j = await post({ action: "cod-status", id, status, note }); if (j.success) router.refresh(); else setMsg({ ok: false, t: j.error?.message ?? "Failed." }); return !!j.success; };
  const btn = "inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-card/70 px-3.5 text-sm font-medium transition hover:border-brand disabled:opacity-40";
  return (<section className="space-y-5" aria-label="COD reconciliation">
    <p className="text-sm text-muted">Upload your courier&apos;s COD settlement file. We match each line to your delivered COD orders by AWB and show what is missing, short or extra.</p>
    <div className="flex flex-wrap gap-2"><button onClick={() => file.current?.click()} className="btn-primary h-10 rounded-xl px-3.5"><Upload size={16} />Upload settlement CSV</button><input ref={file} type="file" accept=".csv,text/csv" hidden onChange={onFile} />
      <button onClick={() => csvOut("settlement-template.csv", ["awb,amount,reference", "AWB123456,1499,UTR0001"])} className={btn}><Download size={16} />CSV template</button>
      <button disabled={!shown.length} onClick={() => csvOut("cod-variance.csv", ["AWB,Order,Expected,Received,Difference,Reference,Result", ...shown.map(r => [r.awb, r.orderNo, r.expected, r.received ?? "", r.diff ?? "", r.ref, r.kind].map(cell).join(","))])} className={btn}><Download size={16} />Export report</button><button disabled={!issues.length} onClick={saveIssues} className={btn}>Save issues for follow-up ({issues.length})</button></div>
    {err && <p role="alert" className="text-sm text-red-500">{err}</p>}
    {msg && <p role="status" className={`text-sm ${msg.ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>{msg.t}</p>}
    {!lines ? <div className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-muted">No file yet. Expected amounts come from your COD orders that are marked delivered.</div> : <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[["Expected", inr(expTotal), ""], ["Received", inr(recTotal), ""], ["Short-paid", inr(short), short ? "text-red-500" : ""], ["Not yet settled", inr(pend), pend ? "text-brand" : ""]].map(([l, v, c]) => <div key={l} className="rounded-2xl border border-line bg-card/70 p-4"><div className="text-xs text-muted">{l}</div><div className={`mt-1 text-xl font-bold ${c}`}>{v}</div></div>)}</div>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 text-sm" role="group" aria-label="Result">{KINDS.map(([k, l]) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)} className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 transition ${kind === k ? "border-brand/50 bg-brand/10 font-medium text-brand" : "border-line text-muted hover:text-fg"}`}>{l} <span className="opacity-60">{k === "ALL" ? rows.length : n(k)}</span></button>)}</div>
      {!shown.length ? <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">Nothing in this group.</p> : <>
        <div className="hidden overflow-x-auto rounded-2xl border border-line bg-card/70 md:block"><table className="w-full text-left text-sm"><thead className="text-xs text-muted"><tr className="border-b border-line">{["AWB", "Order", "Expected", "Received", "Difference", "Reference", "Result"].map(h => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead><tbody className="divide-y divide-line">{shown.map(r => <tr key={r.awb}><td className="px-4 py-3 font-mono text-xs">{r.awb}</td><td className="px-4 py-3">{r.orderNo}</td><td className="px-4 py-3">{inr(r.expected)}</td><td className="px-4 py-3">{r.received == null ? "—" : inr(r.received)}</td><td className="px-4 py-3">{r.diff == null ? "—" : inr(r.diff)}</td><td className="px-4 py-3 text-xs text-muted">{r.ref || "—"}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs ${CLS[r.kind]}`}>{KINDS.find(k => k[0] === r.kind)![1]}</span></td></tr>)}</tbody></table></div>
        <ul className="space-y-3 md:hidden">{shown.map(r => <li key={r.awb} className="rounded-2xl border border-line bg-card/70 p-4"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="truncate font-mono text-xs">{r.awb}</div><div className="text-xs text-muted">{r.orderNo}</div></div><span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs ${CLS[r.kind]}`}>{KINDS.find(k => k[0] === r.kind)![1]}</span></div><div className="mt-2 flex justify-between text-sm"><span>Expected {inr(r.expected)}</span><span>Received {r.received == null ? "—" : inr(r.received)}</span></div></li>)}</ul></>}</>}
    <Saved heading="Saved COD issues" statuses={["OPEN", "DISPUTED", "ADJUSTED", "RESOLVED"]} onChange={change} items={saved.map(s => ({ id: s.id, title: `${s.awb}${s.orderNo ? ` · ${s.orderNo}` : ""}`, sub: `${s.kind === "SHORT" ? "Short-paid" : s.kind === "EXCESS" ? "Over-paid" : "Not in your orders"}: expected ${inr(s.expected)}, received ${inr(s.received)} (difference ${inr(s.diff)})${s.ref ? ` · ref ${s.ref}` : ""}`, status: s.status, note: s.note }))} />
    <p className="text-xs text-muted">Differences of ₹1 or less count as matched. A delivered status alone is not proof the courier paid you, so check any &quot;Not settled&quot; item with the courier before escalating.</p>
  </section>);
}
