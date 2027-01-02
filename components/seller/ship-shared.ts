import type { Parcel } from "@/lib/seller/parcel";
import { stats } from "@/components/seller/Analytics";
// The order and case the workspace screens work with, as app/seller/page.tsx prepares them, and what the shipping screens share.
export type Order = { id: string; orderNo: string; customerName: string | null; phone: string | null; pincode: string | null; paymentType: string; amount: number; parcel: Parcel | null; awb: string | null; trackId: string | null; returnOf: string | null; viaWallet: boolean; carrierCode: string | null; carrierName: string | null; shippedAt: string | null; deliveredAt: string | null; status: string; riskLevel: string; codStatus: string; riskReasons: string[]; createdAt: string };
export type Case = { id: string; orderNo: string; customerName: string | null; phone: string | null; carrierCode: string | null; carrierName: string | null; viaWallet: boolean; courierAction: string | null; trackToken: string | null; status: string; reason: string | null; customerChoice: string | null; customerNote: string | null; createdAt: string; repliedAt: string | null };
export type ShipPickup = { id: string; name: string; phone: string | null; city: string; pincode: string; isDefault: boolean };
export const perfOf = (orders: Order[], c: string) => { const l = orders.filter(o => (o.carrierName ?? o.carrierCode ?? "").toLowerCase().includes(c.toLowerCase())); if (!l.length) return null; const s = stats(l, new Set()); return { done: s.done, deliveryPct: s.deliveryPct }; };
// Up to 25 labels, from any couriers, as one PDF in a new tab. Returns the problem, if any.
export async function printAll(ids: string[]): Promise<string | null> {
  if (!ids.length) return "No booked parcels to print."; const w = window.open("", "_blank");
  const r = await fetch("/api/seller/labels", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids }) }).catch(() => null);
  if (!r?.ok || !w) { w?.close(); return r ? (await r.json().catch(() => null))?.error?.message ?? "The labels could not be loaded." : "Network error. Please try again."; }
  w.opener = null; w.location.href = URL.createObjectURL(await r.blob()); const missing = Number(r.headers.get("x-missing")); return missing ? `${missing} label${missing > 1 ? "s" : ""} could not be loaded yet. Try those again in a minute.` : null;
}
// Opens a label in a new tab. The tab is opened first, or the browser blocks it as a popup. Returns the problem, if any.
export async function openLabel(get: () => Promise<any>): Promise<string | null> {
  const w = window.open("", "_blank"); const j = await get().catch(() => ({})); if (!j.success || !w) { w?.close(); return j.success ? "Please allow popups for this site." : j.error?.message ?? "The label could not be loaded."; } w.opener = null;
  if (j.images) { for (const x of j.images as string[]) { const i = w.document.createElement("img"); i.src = `data:image/png;base64,${x}`; i.style.cssText = "display:block;max-width:100%;break-after:page"; w.document.body.append(i); } w.document.title = "Labels"; } else w.location.href = j.url ?? URL.createObjectURL(new Blob([Uint8Array.from(atob(j.pdf), c => c.charCodeAt(0))], { type: "application/pdf" }));
  return null;
}
