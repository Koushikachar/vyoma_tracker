import { getCred } from "../credentials";
import { CarrierAdapter, TrackingError, VyomaStatus, NormalizedEvent } from "../types";
// Shadowfax forward (D2C parcels), from the public docs at developer.shadowfax.in. Not yet checked against a live account.
// Token: Shadowfax 360 > Resources. Set SHADOWFAX_API_TOKEN, or paste it in the admin panel. SHADOWFAX_STAGING=true uses Shadowfax's test system.
export const sfxBase = () => process.env.SHADOWFAX_STAGING === "true" ? "https://dale.staging.shadowfax.in/api" : "https://dale.shadowfax.in/api";
export async function sfxCall(token: string, method: string, path: string, json?: object, timeoutMs = 15_000) {
  const r = await fetch(sfxBase() + path, { method, cache: "no-store", signal: AbortSignal.timeout(timeoutMs), headers: { Authorization: `Token ${token}`, Accept: "application/json", ...(json ? { "content-type": "application/json" } : {}) }, body: json && JSON.stringify(json) });
  return { http: r.status, body: await r.json().catch(() => null) as any };
}
// Every status code in Shadowfax's docs. One we have not seen stays UNKNOWN, never guessed.
const S: Record<string, VyomaStatus> = { new: "ORDER_CREATED", assigned_for_pickup: "ORDER_CREATED", assigned_for_seller_pickup: "ORDER_CREATED", ofp: "ORDER_CREATED", pending_inscan: "ORDER_CREATED", seller_initiated_delay: "ORDER_CREATED", seller_not_contactable: "ORDER_CREATED", pickup_not_attempted: "ORDER_CREATED", pickup_on_hold: "ORDER_CREATED",
  picked: "PICKED_UP", received_from_client_warehouse: "PICKED_UP", recd_at_rev_hub: "IN_TRANSIT", recd_at_fwd_hub: "IN_TRANSIT", recd_at_fwd_dc: "AT_DESTINATION_HUB", assigned_for_delivery: "OUT_FOR_DELIVERY", ofd: "OUT_FOR_DELIVERY", delivered: "DELIVERED",
  cid: "DELIVERY_ATTEMPTED", nc: "DELIVERY_ATTEMPTED", na: "DELIVERY_ATTEMPTED", reopen_ndr: "DELIVERY_ATTEMPTED", cancelled_by_customer: "DELIVERY_ATTEMPTED", partially_delivered: "EXCEPTION", on_hold: "EXCEPTION", ewb_on_hold: "EXCEPTION", pincode_updated: "EXCEPTION", qc_failed: "EXCEPTION", lost: "EXCEPTION",
  rts: "RTO", rts_in_process: "RTO", rts_nd: "RTO", rto: "RTO", rto_nd: "RTO", rts_d: "RETURNED", rto_d: "RETURNED" };
export const mapShadowfax = (s: unknown): VyomaStatus => S[String(s ?? "").toLowerCase()] ?? "UNKNOWN";
export const shadowfax: CarrierAdapter = {
  code: "shadowfax", name: "Shadowfax", timeoutMs: 15_000,
  isConfigured: () => !!getCred("shadowfax")?.token,
  async detect(id) { return { carrier: "shadowfax", confidence: /^SF\d{10}$/i.test(id) ? 0.6 : 0 }; }, // only one example format is published, so customers can also pick Shadowfax in the list
  async fetchTracking(id) {
    const t0 = Date.now(), c = getCred("shadowfax"); if (!c) throw new TrackingError("UNSUPPORTED_CARRIER", 400);
    let r: Awaited<ReturnType<typeof sfxCall>>; try { r = await sfxCall(c.token, "GET", `/v4/clients/orders/${encodeURIComponent(id)}/track/`, undefined, 8000); } catch { throw new TrackingError("PROVIDER_UNAVAILABLE", 504, "timeout/network"); }
    if (r.http === 429) throw new TrackingError("RATE_LIMITED", 429, "carrier 429");
    if (r.http === 404 || /not belong|not found|invalid/i.test(String(r.body?.message ?? "")) && !r.body?.order_details) throw new TrackingError("SHIPMENT_NOT_FOUND", 404);
    if (r.http >= 400 || !r.body?.order_details) throw new TrackingError("PROVIDER_UNAVAILABLE", 503, `carrier HTTP ${r.http}`);
    return { carrier: "shadowfax", payload: r.body, latencyMs: Date.now() - t0 };
  },
  normalize(raw, trackingId) {
    const d = raw.payload as any, o = d.order_details ?? {};
    const events: NormalizedEvent[] = (Array.isArray(d.tracking_details) ? d.tracking_details : []).filter((e: any) => e?.created && !Number.isNaN(+new Date(e.created))).map((e: any) => ({ eventTime: new Date(e.created).toISOString(), status: mapShadowfax(e.status_id), rawStatus: String(e.status_id ?? ""), description: e.remarks || e.status, location: e.location, source: "shadowfax" }))
      .sort((a: NormalizedEvent, b: NormalizedEvent) => +new Date(a.eventTime) - +new Date(b.eventTime));
    return { trackingId, carrier: { code: "shadowfax", name: "Shadowfax" }, currentStatus: mapShadowfax(o.status ?? events.at(-1)?.rawStatus), currentStatusRaw: String(o.status ?? events.at(-1)?.rawStatus ?? ""), lastUpdatedAt: events.at(-1)?.eventTime ?? new Date().toISOString(),
      estimatedDeliveryAt: o.promised_delivery_date ? new Date(o.promised_delivery_date).toISOString() : undefined, origin: events[0]?.location, destination: undefined, events };
  },
  async healthCheck() { return getCred("shadowfax") ? { status: "HEALTHY" as const } : { status: "NOT_CONFIGURED" as const }; }, // a real probe needs a known AWB
};
