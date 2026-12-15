import { createHash } from "crypto";
import { getCred } from "../credentials";
import { http, istDate } from "../http";
import { TrackingError, VyomaStatus, NormalizedEvent, NormalizedShipment } from "../types";
// Delhivery B2B (cargo): tracked by a 9-digit LR number. Login, path and response shape were checked against a live shipment.
// Status names are from the official docs (one.delhivery.com/developer-portal, B2B). An unlisted one shows as UNKNOWN, never guessed.
const BASE = "https://ltl-clients-api.delhivery.com";
const STATUS: Record<string, VyomaStatus> = {
  MANIFESTED: "ORDER_CREATED", NOT_PICKED: "ORDER_CREATED", PICKED_UP: "PICKED_UP", LEFT_ORIGIN: "IN_TRANSIT", IN_TRANSIT: "IN_TRANSIT", REACH_DESTINATION: "AT_DESTINATION_HUB",
  OFD: "OUT_FOR_DELIVERY", UNDEL_REATTEMPT: "DELIVERY_ATTEMPTED", PART_DEL: "EXCEPTION", DELIVERED: "DELIVERED", LOST: "EXCEPTION",
  RETURNED_INTRANSIT: "RTO", RECEIVED_AT_RETURN_CENTER: "RTO", RETURN_OFD: "RTO", RETURN_DELIVERED: "RETURNED", RETURNED_DELIVERED: "RETURNED",
};
const statusOf = (s: unknown): VyomaStatus => STATUS[String(s ?? "").toUpperCase()] ?? "UNKNOWN";
export const b2bReady = () => !!getCred("delhivery_b2b");
export const isLrn = (id: string) => /^[1-9]\d{8}$/.test(id); // the carrier's own rule

const sessions = new Map<string, { jwt: string; exp: number }>(); // one per account, keyed by username AND password
export async function b2bLogin(cred: string, force = false) { // cred = "USERNAME:PASSWORD"
  const key = createHash("sha256").update(cred).digest("hex"), hit = sessions.get(key); if (!force && hit && hit.exp > Date.now()) return hit.jwt;
  const i = cred.indexOf(":"); let body: any;
  try { body = await http(`${BASE}/ums/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: cred.slice(0, i), password: cred.slice(i + 1) }) }); }
  catch (e) { throw new TrackingError("PROVIDER_UNAVAILABLE", 503, `delhivery b2b login failed: ${(e as TrackingError).internal ?? (e as Error).message}`); } // a 404 here means unknown user, not unknown shipment
  if (typeof body?.data?.jwt !== "string") throw new TrackingError("PROVIDER_UNAVAILABLE", 503, "delhivery b2b login: no token");
  sessions.set(key, { jwt: body.data.jwt, exp: Date.now() + 12 * 3600_000 }); return body.data.jwt as string; // tokens live 24 hours
}
// Raw call for prices and booking, where the caller needs the carrier's own error text. Signs in again once if the token is refused.
export async function b2bCall(cred: string, method: string, path: string, data?: object, timeoutMs = 10_000): Promise<{ http: number; body: any }> {
  const go = async (force: boolean) => { const form = data instanceof FormData; const r = await fetch(BASE + path, { method, body: form ? data as FormData : data && JSON.stringify(data), headers: { Authorization: `Bearer ${await b2bLogin(cred, force)}`, ...(form || !data ? {} : { "content-type": "application/json" }) }, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" }); return { http: r.status, body: await r.json().catch(() => null) }; };
  const r = await go(false); return r.http === 401 || /token decode/i.test(String(r.body?.error?.message)) ? go(true) : r;
}
export async function fetchLrn(id: string) {
  const get = async (force: boolean) => http(`${BASE}/lrn/track?lrnum=${encodeURIComponent(id)}&all_wbns=true`, { headers: { Authorization: `Bearer ${await b2bLogin(getCred("delhivery_b2b")!.token, force)}` } });
  const body = await get(false).catch(e => { if (e instanceof TrackingError && /^HTTP 40[01]$/.test(e.internal ?? "")) return get(true); throw e; }); // a bad token is answered with 400 "Token Decode Error"
  if (!body?.data?.lrnum) throw new TrackingError("SHIPMENT_NOT_FOUND", 404);
  return body.data;
}
export function normalizeLrn(d: any, trackingId: string): NormalizedShipment {
  const boxes: any[] = Array.isArray(d.wbns) ? d.wbns : []; const now = statusOf(d.status);
  const dates = (k: string) => boxes.map(b => istDate(b[k])).filter((x): x is string => !!x).sort();
  const events: NormalizedEvent[] = []; const add = (e: Omit<NormalizedEvent, "source">) => { if (!events.some(x => x.eventTime === e.eventTime && x.description === e.description && x.location === e.location)) events.push({ ...e, source: "delhivery" }); };
  const booked = dates("manifested_date")[0], picked = dates("pickup_date")[0];
  if (booked) add({ eventTime: booked, status: "ORDER_CREATED", rawStatus: "MANIFESTED", description: boxes.length > 1 ? `Shipment booked (${boxes.length} boxes)` : "Shipment booked" });
  if (picked && now !== "ORDER_CREATED" && +new Date(picked) <= Date.now()) add({ eventTime: picked, status: "PICKED_UP", rawStatus: "PICKED_UP", description: "Picked up" }); // before pickup this may be a planned date
  for (const b of boxes) { const eventTime = istDate(b.scan_timestamp); if (eventTime) add({ eventTime, status: statusOf(b.status), rawStatus: String(b.status ?? ""), description: b.scan_remark, location: b.location }); } // the API gives only each box's latest scan
  events.sort((a, b) => +new Date(a.eventTime) - +new Date(b.eventTime));
  return { trackingId, carrier: { code: "delhivery", name: "Delhivery" }, currentStatus: now, currentStatusRaw: String(d.status ?? ""),
    lastUpdatedAt: events.at(-1)?.eventTime ?? new Date().toISOString(), estimatedDeliveryAt: dates("estimated_date").at(-1), events };
}
