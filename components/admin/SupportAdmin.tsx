"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/ui";
import { postJson } from "@/lib/post-json";
import { fmtDateTime } from "@/lib/format";
import { TOPICS, type Ticket } from "@/components/seller/Support";
// Sellers' tickets, waiting ones first. Answer, or close.
export default function SupportAdmin({ tickets }: { tickets: (Ticket & { seller: string })[] }) {
  const r = useRouter(), [tab, setTab] = useState("OPEN"), [open, setOpen] = useState(""), [text, setText] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const send = async (id: string, close: boolean) => { setBusy(true); setMsg(null); const j = await postJson("/api/control/support", { id, body: text, close }); setBusy(false); setMsg(j.success ? { ok: true, t: close ? "Ticket closed." : "Answer sent. The seller got an email." } : { ok: false, t: j.error?.message ?? "Failed." }); if (j.success) { setText(""); r.refresh(); } };
  const list = tickets.filter(t => t.status === tab);
  return (<div className="space-y-4"><Notice msg={msg} />
    <div role="tablist" aria-label="Ticket status" className="flex w-fit flex-wrap gap-1 rounded-xl border border-line bg-card p-1">{([["OPEN", "Waiting for us"], ["ANSWERED", "Answered"], ["CLOSED", "Closed"]] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`h-9 rounded-lg px-3 text-sm font-medium ${tab === k ? "bg-brand text-white" : "text-muted hover:text-fg"}`}>{l} <span className="tabular-nums opacity-80">{tickets.filter(t => t.status === k).length}</span></button>)}</div>
    {!list.length ? <p className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-muted">Nothing here.</p> :
      <ul className="space-y-3">{list.map(t => <li key={t.id} className="rounded-2xl border border-line bg-card p-5">
        <button type="button" onClick={() => { setOpen(open === t.id ? "" : t.id); setText(""); }} aria-expanded={open === t.id} className="w-full text-left"><div className="font-semibold">{t.subject}</div><div className="text-xs text-muted">{t.seller} · {TOPICS[t.category] ?? t.category}{t.orderRef ? ` · ${t.orderRef}` : ""} · {fmtDateTime(t.updatedAt)}</div></button>
        {open === t.id && <div className="mt-3 space-y-3">{t.messages.map(x => <div key={x.id} className={`rounded-xl p-3 text-sm ${x.fromTeam ? "bg-brand/10" : "border border-line"}`}><div className="text-xs text-muted">{x.author} · {fmtDateTime(x.createdAt)}</div><p className="mt-1 whitespace-pre-wrap break-words">{x.body}</p></div>)}
          <textarea className="h-28 w-full rounded-xl border border-line bg-card p-3 text-sm" aria-label="Answer" maxLength={3000} value={text} onChange={e => setText(e.target.value)} placeholder="Write an answer" />
          <div className="flex flex-wrap gap-2"><button disabled={busy || text.trim().length < 2} onClick={() => send(t.id, false)} className="btn-primary h-10 rounded-xl px-4">Send answer</button><button disabled={busy} onClick={() => send(t.id, true)} className="btn-outline h-10 rounded-xl px-4">{text.trim() ? "Send and close" : "Close"}</button></div></div>}
      </li>)}</ul>}</div>);
}
