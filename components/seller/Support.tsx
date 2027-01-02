"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CARD, INPUT, Notice, type Msg } from "@/components/ui";
import { postJson } from "@/lib/post-json";
import { fmtDateTime } from "@/lib/format";
// Help and support: tickets to our team, with the whole conversation.
export type Ticket = { id: string; subject: string; category: string; orderRef: string | null; status: string; updatedAt: string; messages: { id: string; fromTeam: boolean; author: string; body: string; createdAt: string }[] };
export const TOPICS: Record<string, string> = { SHIPMENT: "A shipment", PICKUP: "Pickup", WALLET: "Wallet or payment", WEIGHT: "Weight charge", COD: "COD money", ACCOUNT: "My account", OTHER: "Something else" };
const STATE: Record<string, string> = { OPEN: "Waiting for our team", ANSWERED: "We answered", CLOSED: "Closed" };
export default function Support({ tickets }: { tickets: Ticket[] }) {
  const r = useRouter(), [f, setF] = useState({ subject: "", category: "SHIPMENT", orderRef: "", body: "" }), [open, setOpen] = useState(""), [reply, setReply] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState<Msg>(null);
  const send = async (b: object, ok: string) => { setBusy(true); setMsg(null); const j = await postJson("/api/seller/support", b); setBusy(false); setMsg(j.success ? { ok: true, t: ok } : { ok: false, t: j.error!.message }); if (j.success) r.refresh(); return j.success; };
  return (<div className="space-y-5"><Notice msg={msg} />
    <form className={CARD} aria-label="New ticket" onSubmit={async e => { e.preventDefault(); if (await send({ action: "open", ...f, orderRef: f.orderRef || undefined }, "Ticket sent. We usually answer within one working day.")) setF({ subject: "", category: "SHIPMENT", orderRef: "", body: "" }); }}>
      <h2 className="font-semibold">Ask our team</h2><p className="mt-1 text-sm text-muted">Tell us what happened. We answer here and by email.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-muted">Topic<select className={`field ${INPUT} mt-1`} value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{Object.entries(TOPICS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="text-xs text-muted">Order or tracking number (optional)<input className={`${INPUT} mt-1`} maxLength={60} placeholder="e.g. VR2X9K… or A1" value={f.orderRef} onChange={e => setF({ ...f, orderRef: e.target.value })} /></label>
        <label className="text-xs text-muted sm:col-span-2">Subject<input className={`${INPUT} mt-1`} required minLength={3} maxLength={120} placeholder="e.g. Parcel not picked up yet" value={f.subject} onChange={e => setF({ ...f, subject: e.target.value })} /></label>
        <label className="text-xs text-muted sm:col-span-2">What happened?<textarea className={`${INPUT} mt-1 h-28 py-2`} required minLength={5} maxLength={3000} value={f.body} onChange={e => setF({ ...f, body: e.target.value })} /></label></div>
      <button disabled={busy} className="btn-primary mt-3 h-11 rounded-xl">{busy ? "Sending…" : "Send ticket"}</button></form>
    <section className={CARD} aria-label="Your tickets"><h2 className="font-semibold">Your tickets</h2>
      {!tickets.length ? <p className="mt-2 text-sm text-muted">No tickets yet.</p> : <ul className="mt-2 divide-y divide-line">{tickets.map(t => <li key={t.id} className="py-3">
        <button type="button" onClick={() => { setOpen(open === t.id ? "" : t.id); setReply(""); }} aria-expanded={open === t.id} className="flex w-full flex-col gap-1 text-left sm:flex-row sm:items-center sm:justify-between">
          <span className="min-w-0"><span className="font-medium">{t.subject}</span><span className="block truncate text-xs text-muted">{TOPICS[t.category] ?? t.category}{t.orderRef ? ` · ${t.orderRef}` : ""} · {fmtDateTime(t.updatedAt)}</span></span>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs ${t.status === "ANSWERED" ? "bg-brand/15 text-brand" : t.status === "CLOSED" ? "bg-line text-muted" : "bg-amber-500/15 text-amber-700 dark:text-amber-400"}`}>{STATE[t.status] ?? t.status}</span></button>
        {open === t.id && <div className="mt-3 space-y-3">
          {t.messages.map(x => <div key={x.id} className={`rounded-xl p-3 text-sm ${x.fromTeam ? "bg-brand/10" : "border border-line"}`}><div className="text-xs text-muted">{x.author} · {fmtDateTime(x.createdAt)}</div><p className="mt-1 whitespace-pre-wrap break-words">{x.body}</p></div>)}
          <textarea className={`${INPUT} h-24 py-2`} aria-label="Your reply" maxLength={3000} placeholder={t.status === "CLOSED" ? "Write to open this ticket again" : "Write a reply"} value={reply} onChange={e => setReply(e.target.value)} />
          <div className="flex flex-wrap gap-2"><button disabled={busy || reply.trim().length < 5} onClick={async () => { if (await send({ action: "reply", id: t.id, body: reply }, "Reply sent.")) setReply(""); }} className="btn-primary h-10 rounded-xl px-4">Send reply</button>
            {t.status !== "CLOSED" && <button disabled={busy} onClick={() => send({ action: "close", id: t.id }, "Ticket closed.")} className="btn-outline h-10 rounded-xl px-4">Close ticket</button>}</div></div>}
      </li>)}</ul>}</section></div>);
}
