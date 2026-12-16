"use client";
import { Notice } from "@/components/ui";
import type { Case } from "@/components/seller/ship-shared";
import { useOrders } from "@/components/seller/use-orders";
import { fmtDate } from "@/lib/format";
import { phone10 } from "@/lib/seller/ship-rules";
const CASE_LABEL: Record<string, string> = { OPEN: "Waiting for customer", CUSTOMER_REPLIED: "Customer replied", RESOLVED: "Resolved" };
const CHOICE: Record<string, string> = { REATTEMPT: "Please re-attempt delivery", UPDATE_ADDRESS: "Address needs correction", CANCEL: "Cancel the order" };
const btn = "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-line bg-card/70 px-3.5 text-sm font-medium transition hover:border-brand";
// Failed deliveries: ask the customer, then pass the answer to the courier.
export default function NdrInbox({ cases, waEnabled }: { cases: Case[]; waEnabled: boolean }) {
  const { msg, setMsg, act, copy } = useOrders(), ordered = [...cases].sort((a, z) => Number(a.status === "RESOLVED") - Number(z.status === "RESOLVED"));
  const whatsapp = (c: Case) => { const d = phone10(c.phone); if (!d || !c.trackToken) return; const t = `Hi${c.customerName ? ` ${c.customerName.split(" ")[0]}` : ""}, we could not deliver your order ${c.orderNo}. Please tell us how to proceed: ${location.origin}/t/${c.trackToken}`; window.open(`https://wa.me/91${d}?text=${encodeURIComponent(t)}`, "_blank", "noopener"); };
  return (<section className="space-y-3" aria-label="NDR inbox">
      <Notice msg={msg} />
      <p className="text-sm text-muted">Failed deliveries appear here after you refresh a shipment. Send the customer their link, then pass the answer to the courier from here.</p>
      {!ordered.length ? <div className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-muted">No failed deliveries right now. 🎉</div> :
        <ul className="space-y-3">{ordered.map(c => <li key={c.id} className={`rounded-2xl border bg-card/70 p-4 backdrop-blur sm:p-5 ${c.status === "RESOLVED" ? "border-line opacity-70" : c.status === "CUSTOMER_REPLIED" ? "border-brand/50" : "border-amber-500/40"}`}>
          <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><div className="font-semibold">{c.orderNo}<span className="ml-2 text-sm font-normal text-muted">{c.customerName ?? ""}</span></div><div className="text-xs text-muted">Opened {fmtDate(c.createdAt)}</div></div>
            <span className={`rounded-full px-2.5 py-0.5 text-xs ${c.status === "CUSTOMER_REPLIED" ? "bg-brand/15 text-brand" : c.status === "RESOLVED" ? "bg-line text-muted" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"}`}>{CASE_LABEL[c.status]}</span></div>
          {c.reason && <p className="mt-3 text-sm"><span className="text-muted">Courier note: </span>{c.reason}</p>}
          {c.customerChoice && <div className="mt-3 rounded-xl bg-brand/10 p-3 text-sm"><div className="font-medium">{CHOICE[c.customerChoice]}</div>{c.customerNote && <p className="mt-1 whitespace-pre-wrap break-words text-muted">{c.customerNote}</p>}</div>}
          {c.status !== "RESOLVED" && <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => c.trackToken ? copy(`${location.origin}/t/${c.trackToken}`, "Customer link copied.") : setMsg({ ok: false, t: "Refresh this shipment once to create its customer link." })} className={btn}>Copy customer link</button>
            <button onClick={() => whatsapp(c)} disabled={!phone10(c.phone) || !c.trackToken} className={btn}>Message on WhatsApp</button>
            {c.courierAction && <span className="w-full text-xs text-emerald-600 dark:text-emerald-400">Courier request sent: {c.courierAction}</span>}
            {waEnabled && <button onClick={() => act({ action: "wa-ndr", id: c.id }, "WhatsApp message sent.")} className={btn}>Send WhatsApp (API)</button>}
            {c.viaWallet && (c.customerChoice === "REATTEMPT" || c.customerChoice === "UPDATE_ADDRESS") && /delhivery/i.test(`${c.carrierCode} ${c.carrierName}`) && <button onClick={() => act({ action: "courier-reattempt", id: c.id }, "Request sent to Delhivery.")} className={btn}>{c.customerChoice === "REATTEMPT" ? "Ask Delhivery to re-attempt" : "Send new address to Delhivery"}</button>}
            <button onClick={() => act({ action: "resolve", id: c.id }, "Case marked as resolved.")} className={`${btn} border-emerald-500/40 text-emerald-600 dark:text-emerald-400`}>Mark resolved</button></div>}
        </li>)}</ul>}
    </section>);
}
