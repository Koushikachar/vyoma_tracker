import { getCred, safeBaseUrl } from "../credentials";
import { CarrierAdapter, TrackingError, VyomaStatus, NormalizedEvent } from "../types";
// UNVERIFIED against a live account: written to Ekart Elite's tracking API (GET /api/v1/track/{id}, times in ms since epoch).
// The key is sent as "Authorization: Bearer <EKART_API_KEY>". Test with a real key and a real tracking ID before trusting the status mapping.
const DEFAULT_BASE = "https://app.elite.ekartlogistics.in";
const RULES: [RegExp, VyomaStatus][] = [
  [/rto.*(deliver|received)|returned to (seller|origin)/i, "RETURNED"], [/rto|return/i, "RTO"], [/out for delivery/i, "OUT_FOR_DELIVERY"], [/undeliver|not delivered|attempt/i, "DELIVERY_ATTEMPTED"],
  [/delivered/i, "DELIVERED"], [/created|manifest|booked|pickup (scheduled|pending)/i, "ORDER_CREATED"], [/picked/i, "PICKED_UP"], [/destination|delivery hub|reached.*hub/i, "AT_DESTINATION_HUB"],
  [/transit|dispatch|shipped|bagged|received at/i, "IN_TRANSIT"], [/hold|damag|lost|delay|misrout|cancel/i, "EXCEPTION"],
];
export const mapEkart = (s: string): VyomaStatus => RULES.find(([r]) => r.test(s))?.[1] ?? "UNKNOWN";
const iso = (ms?: number) => (ms ? new Date(ms).toISOString() : undefined);
export const ekart: CarrierAdapter = {
  code: "ekart", name: "Ekart",
  isConfigured: () => !!getCred("ekart")?.token, // no key = never reported as live
  async detect(id) { return { carrier: "ekart", confidence: /^(FMP[A-Z]|MYS[A-Z]|SRT[A-Z]|EKL)[A-Z0-9]{6,}$/i.test(id) ? 0.9 : 0 }; }, // Flipkart/Ekart IDs carry these prefixes
  async fetchTracking(id) {
    const t0 = Date.now(); let res: Response; const c = getCred("ekart"); if (!c) throw new TrackingError("UNSUPPORTED_CARRIER", 400);
    const base = safeBaseUrl(c.baseUrl, "ekartlogistics.in") ?? DEFAULT_BASE; // admin-supplied URL restricted to ekartlogistics.in (SSRF guard)
    try { res = await fetch(`${base}/api/v1/track/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${c.token}`, Accept: "application/json" }, signal: AbortSignal.timeout(8000), cache: "no-store" }); }
    catch { throw new TrackingError("PROVIDER_UNAVAILABLE", 504, "timeout/network"); }
    if (res.status === 429) throw new TrackingError("RATE_LIMITED", 429, "carrier 429");
    if (res.status === 404 || res.status === 400) throw new TrackingError("SHIPMENT_NOT_FOUND", 404);
    if (!res.ok) throw new TrackingError("PROVIDER_UNAVAILABLE", 503, `carrier HTTP ${res.status}`); // 401/403/5xx all map to a safe message
    const payload = await res.json().catch(() => null);
    if (!payload?.track?.status) throw new TrackingError("SHIPMENT_NOT_FOUND", 404);
    return { carrier: "ekart", payload, latencyMs: Date.now() - t0 };
  },
  normalize(raw, trackingId) {
    const p = raw.payload as any; const t = p.track;
    const events: NormalizedEvent[] = (t.details ?? []).filter((d: any) => d?.ctime).map((d: any) => ({ eventTime: iso(d.ctime)!, status: mapEkart(`${d.status ?? ""} ${d.desc ?? ""}`), rawStatus: String(d.status ?? ""), description: d.desc, location: d.location, source: "ekart" }))
      .sort((a: NormalizedEvent, b: NormalizedEvent) => +new Date(a.eventTime) - +new Date(b.eventTime));
    return { trackingId, carrier: { code: "ekart", name: "Ekart" }, currentStatus: mapEkart(`${t.status} ${t.desc ?? ""}`), currentStatusRaw: String(t.status),
      lastUpdatedAt: iso(t.ctime) ?? events.at(-1)?.eventTime ?? new Date().toISOString(), estimatedDeliveryAt: iso(p.edd),
      origin: events[0]?.location, destination: undefined, events };
  },
  async healthCheck() { return getCred("ekart") ? { status: "HEALTHY" as const } : { status: "NOT_CONFIGURED" as const }; }, // real probe needs a known tracking ID
};
