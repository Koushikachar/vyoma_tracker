"use client";
import { CARD, INPUT, Notice } from "@/components/ui";
import { postJson } from "@/lib/post-json";
import { fmtDateTime } from "@/lib/format";
import { useState } from "react";
import { useRouter } from "next/navigation";
type Conn = { old: string[]; shop: string | null; shopSynced: string | null; woo: string | null; wooSynced: string | null }; // old = courier logins saved before every parcel went through our accounts
const inp = INPUT;
const card = CARD;
export default function Connections({ conn }: { conn: Conn }) {
  const r = useRouter(); const [busy, setBusy] = useState(""); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [w, setW] = useState({ url: "", key: "", secret: "" }), [h, setH] = useState({ shop: "", key: "", secret: "" }); const legacy = h.key.trim().startsWith("shpat_");
  const added = (j: any) => `Imported ${j.added} new order(s)${j.skipped ? `, ${j.skipped} already there` : ""}${j.capped ? ". Your order limit was reached" : ""}${j.left ? `. ${j.left} left out: not paid yet, abroad, or without an address` : ""}.`;
  const run = async (id: string, body: object, ok: (j: any) => string, after?: () => void) => { setBusy(id); setMsg(null);
    try { const j = await postJson("/api/seller/connections", body);
      if (j.success) { setMsg({ ok: true, t: ok(j) }); after?.(); r.refresh(); } else setMsg({ ok: false, t: j.error?.message ?? "Failed." }); }
    finally { setBusy(""); } };
  const btn = "h-11 rounded-xl px-4 text-sm font-semibold transition disabled:opacity-50";
  return (<section className="space-y-4" aria-label="Connections">
    <p className="text-sm text-muted">Bring in orders from your store. You do not need a courier account: every parcel is booked on ours. Keys are encrypted and never shown again.</p>
    <Notice msg={msg} />
    <div className={card}><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Shopify store</h2><span className={`rounded-full px-2.5 py-0.5 text-xs ${conn.shop ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-line text-muted"}`}>{conn.shop ? "Connected" : "Not connected"}</span></div>
      {conn.shop ? <><p className="mt-1 break-all text-sm text-muted">{conn.shop}{conn.shopSynced ? ` · last import ${fmtDateTime(conn.shopSynced)}` : ""}</p>
        <div className="mt-3 flex flex-wrap gap-3"><button disabled={!!busy} onClick={() => run("ssync", { action: "sync-shopify" }, added)} className={`${btn} bg-brand text-bg hover:opacity-90`}>{busy === "ssync" ? "Importing…" : "Import new orders"}</button><button disabled={!!busy} onClick={() => confirm("Disconnect this store?") && run("sx", { action: "disconnect", kind: "SHOPIFY" }, () => "Store disconnected.")} className={`${btn} border border-line`}>Disconnect</button></div></> :
        <><p className="mt-1 text-sm text-muted">Imports your open orders that are paid or cash on delivery.</p>
          <details className="mt-2 text-sm"><summary className="cursor-pointer font-medium text-brand">How to get the client ID and secret</summary><ol className="mt-2 list-decimal space-y-1 pl-5 text-muted"><li>Sign in to Shopify as the store owner and open the Dev Dashboard (dev.shopify.com).</li><li>Create an app. Give it the permission <b>read_orders</b> and release the version.</li><li>In the app, open Settings, Access requests, Protected customer data. Ask for name, address and phone.</li><li>Install the app on your store.</li><li>Copy the client ID and the secret from the app’s Settings.</li></ol><p className="mt-2 text-muted">Made a custom app before 2026? Paste its token (shpat_…) as the client ID and leave the secret empty.</p></details>
          <div className="mt-3 grid gap-3 sm:grid-cols-3"><input className={inp} placeholder="yourstore.myshopify.com" value={h.shop} onChange={e => setH({ ...h, shop: e.target.value })} aria-label="Shopify store address" /><input className={inp} type="password" autoComplete="off" placeholder="Client ID" value={h.key} onChange={e => setH({ ...h, key: e.target.value })} aria-label="Shopify client ID" /><input className={inp} type="password" autoComplete="off" disabled={legacy} placeholder={legacy ? "Not needed" : "Client secret"} value={h.secret} onChange={e => setH({ ...h, secret: e.target.value })} aria-label="Shopify client secret" /></div>
          <button disabled={!!busy || !h.shop || !h.key || (!h.secret && !legacy)} onClick={() => run("sc", { action: "connect-shopify", ...h }, () => "Store connected. Press “Import new orders”.", () => setH({ shop: "", key: "", secret: "" }))} className={`${btn} mt-3 bg-brand text-bg hover:opacity-90`}>{busy === "sc" ? "Checking…" : "Connect store"}</button></>}</div>
    <div className={card}><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">WooCommerce store</h2><span className={`rounded-full px-2.5 py-0.5 text-xs ${conn.woo ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-line text-muted"}`}>{conn.woo ? "Connected" : "Not connected"}</span></div>
      {conn.woo ? <><p className="mt-1 break-all text-sm text-muted">{conn.woo}{conn.wooSynced ? ` · last import ${fmtDateTime(conn.wooSynced)}` : ""}</p>
        <div className="mt-3 flex flex-wrap gap-3"><button disabled={!!busy} onClick={() => run("sync", { action: "sync-woo" }, added)} className={`${btn} bg-brand text-bg hover:opacity-90`}>{busy === "sync" ? "Importing…" : "Import new orders"}</button>
          <button disabled={!!busy} onClick={() => confirm("Disconnect this store?") && run("wx", { action: "disconnect", kind: "WOOCOMMERCE" }, () => "Store disconnected.")} className={`${btn} border border-line`}>Disconnect</button></div></> :
        <><p className="mt-1 text-sm text-muted">In WooCommerce go to Settings → Advanced → REST API, add a key with <b>Read</b> permission, and paste it here. Imports your processing and on-hold orders.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3"><input className={inp} placeholder="https://yourstore.com" value={w.url} onChange={e => setW({ ...w, url: e.target.value })} aria-label="Store address" /><input className={inp} type="password" autoComplete="off" placeholder="Consumer key (ck_…)" value={w.key} onChange={e => setW({ ...w, key: e.target.value })} aria-label="Consumer key" /><input className={inp} type="password" autoComplete="off" placeholder="Consumer secret (cs_…)" value={w.secret} onChange={e => setW({ ...w, secret: e.target.value })} aria-label="Consumer secret" /></div>
          <button disabled={!!busy || !w.url || !w.key || !w.secret} onClick={() => run("wc", { action: "connect-woo", ...w }, () => "Store connected. Press “Import new orders”.", () => setW({ url: "", key: "", secret: "" }))} className={`${btn} mt-3 bg-brand text-bg hover:opacity-90`}>{busy === "wc" ? "Checking…" : "Connect store"}</button></>}</div>
    {conn.old.length > 0 && <div className={card}><h2 className="font-semibold">Old courier logins</h2><p className="mt-1 text-sm text-muted">Only used to track parcels you booked outside Vyoma Route. Remove them if you have none.</p>
      <ul className="mt-3 flex flex-wrap gap-3">{conn.old.map(k => { const name = k.replace(/_/g, " "); return <li key={k}><button disabled={!!busy} onClick={() => confirm(`Remove the saved ${name} login?`) && run(k, { action: "disconnect", kind: k }, () => `${name} login removed.`)} className={`${btn} border border-line`}>Remove {name}</button></li>; })}</ul></div>}
  </section>);
}
