import { createHash } from "crypto";
import { getCred, safeBaseUrl } from "../credentials";
import { istDate } from "../http";
import { CarrierAdapter, TrackingError, VyomaStatus, NormalizedEvent } from "../types";
// Ekart Elite, tracked through YOUR merchant account. Checked live with real waybills. Official docs: https://app.elite.ekartlogistics.in/api/docs
//   1. POST /integrations/v2/auth/token/{CLIENT_ID}  {username, password}  -> access_token (about 24h), cached below
//   2. GET  /data/v1/elite/track/{waybill}  "Authorization: Bearer <token>"  -> shipments booked on your account
//   3. If the account lookup finds nothing, the public GET /api/v1/track/{id} is tried as a fallback.
// Credential string (env or admin panel): "CLIENT_ID:USERNAME:PASSWORD". A string without colons is treated as a ready-made token.
const DEFAULT_BASE = "https://app.elite.ekartlogistics.in";
const RULES: [RegExp, VyomaStatus][] = [
  [/rto.*(deliver|received)|returned to (seller|origin)/i, "RETURNED"], [/rto|return/i, "RTO"], [/out for delivery/i, "OUT_FOR_DELIVERY"], [/undeliver|not delivered|attempt/i, "DELIVERY_ATTEMPTED"],
  [/delivered/i, "DELIVERED"], [/created|manifest|booked|order placed|not picked|out for pickup|pickup (scheduled|pending)/i, "ORDER_CREATED"], [/picked/i, "PICKED_UP"], [/destination|delivery hub|reached.*hub/i, "AT_DESTINATION_HUB"],
  [/transit|dispatch|shipped|bagged|received at/i, "IN_TRANSIT"], [/hold|damag|lost|delay|misrout|cancel/i, "EXCEPTION"],
];
export const mapEkart = (s: string): VyomaStatus => RULES.find(([r]) => r.test(s))?.[1] ?? "UNKNOWN";
const iso = (ms?: number) => (ms ? new Date(ms).toISOString() : undefined);

export type EkartCreds = { clientId: string; username: string; password: string } | { token: string };
export const parseEkartCred = (raw: string): EkartCreds => { const p = raw.split(":"); return p.length >= 3 ? { clientId: p[0], username: p[1], password: p.slice(2).join(":") } : { token: raw }; }; // password may contain ':'

const cache = new Map<string, { token: string; exp: number }>(); // the key includes the password, so a wrong password can never reuse another login's token
async function accessToken(base: string, c: EkartCreds, force = false) {
  if ("token" in c) return c.token;
  const key = createHash("sha256").update(JSON.stringify(c)).digest("hex"), cached = cache.get(key);
  if (!force && cached && cached.exp > Date.now() + 5 * 60_000) return cached.token;
  let res: Response;
  try { res = await fetch(`${base}/integrations/v2/auth/token/${encodeURIComponent(c.clientId)}`, { method: "POST", headers: { "content-type": "application/json", Accept: "application/json" }, body: JSON.stringify({ username: c.username, password: c.password }), signal: AbortSignal.timeout(8000), cache: "no-store" }); }
  catch { throw new TrackingError("PROVIDER_UNAVAILABLE", 504, "ekart auth timeout/network"); }
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.access_token) throw new TrackingError("PROVIDER_UNAVAILABLE", 503, `ekart auth HTTP ${res.status} (check client ID / username / password)`);
  cache.set(key, { token: String(j.access_token), exp: Date.now() + (Number(j.expires_in) || 86_400) * 1000 });
  return String(j.access_token);
}
// Calls on a SELLER's own account (login "CLIENT_ID:USERNAME:PASSWORD"), for prices and booking.
export const ekartLogin = (login: string, force = false) => accessToken(DEFAULT_BASE, parseEkartCred(login), force);
export async function ekartCall(login: string, method: string, path: string, json?: object, timeoutMs = 10_000) {
  const go = async (force: boolean) => fetch(DEFAULT_BASE + path, { method, body: json && JSON.stringify(json), headers: { "content-type": "application/json", Authorization: `Bearer ${await ekartLogin(login, force)}` }, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  const r = await go(false); return r.status === 401 ? go(true) : r;
}
const get = async (url: string, token?: string) => { try { return await fetch(url, { headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, signal: AbortSignal.timeout(8000), cache: "no-store" }); } catch { throw new TrackingError("PROVIDER_UNAVAILABLE", 504, "timeout/network"); } };
const check = (res: Response) => { if (res.status === 429) throw new TrackingError("RATE_LIMITED", 429, "carrier 429"); if (!res.ok && res.status !== 404 && res.status !== 400) throw new TrackingError("PROVIDER_UNAVAILABLE", 503, `carrier HTTP ${res.status}`); };
// The account endpoint answers { "<waybill>": {...} }; pick this waybill's entry.
const eliteEntry = (payload: any, id: string) => { if (!payload || typeof payload !== "object") return null; const e = payload[id] ?? payload[id.toUpperCase()] ?? Object.values(payload)[0]; return e && typeof e === "object" && (Array.isArray((e as any).history) || Array.isArray((e as any).shipments)) ? e : null; };

export const ekart: CarrierAdapter = {
  code: "ekart", name: "Ekart",
  isConfigured: () => !!getCred("ekart")?.token, // no credentials = never reported as live
  async detect(id) { return { carrier: "ekart", confidence: /^(FMP[A-Z]|MYS[A-Z]|SRT[A-Z]|EKL)[A-Z0-9]{6,}$/i.test(id) || /^LUA[A-Z]\d{8,}$/i.test(id) ? 0.9 : 0 }; }, // Flipkart/Ekart prefixes + Ekart Elite merchant waybills (LUAP0001234567); others: pick Ekart in the list
  async fetchTracking(id) {
    const t0 = Date.now(); const c = getCred("ekart"); if (!c) throw new TrackingError("UNSUPPORTED_CARRIER", 400);
    const base = safeBaseUrl(c.baseUrl, "ekartlogistics.in") ?? DEFAULT_BASE; // admin-supplied URL restricted to ekartlogistics.in (SSRF guard)
    const creds = parseEkartCred(c.token); const elite = `${base}/data/v1/elite/track/${encodeURIComponent(id)}`;
    let res = await get(elite, await accessToken(base, creds));
    if ((res.status === 401 || res.status === 403) && !("token" in creds)) res = await get(elite, await accessToken(base, creds, true)); // token expired early: sign in again once
    check(res);
    const entry = res.ok ? eliteEntry(await res.json().catch(() => null), id) : null;
    if (entry) return { carrier: "ekart", payload: { kind: "elite", entry }, latencyMs: Date.now() - t0 };
    const pub = await get(`${base}/api/v1/track/${encodeURIComponent(id)}`); check(pub); // not on this account: try Ekart's public tracking
    const p = pub.ok ? await pub.json().catch(() => null) : null;
    if (!p?.track?.status) throw new TrackingError("SHIPMENT_NOT_FOUND", 404);
    return { carrier: "ekart", payload: { kind: "public", ...p }, latencyMs: Date.now() - t0 };
  },
  normalize(raw, trackingId) {
    const p = raw.payload as any;
    if (p.kind === "elite") {
      const e = p.entry; const s0 = e.shipments?.[0] ?? {};
      const events: NormalizedEvent[] = (e.history ?? s0.history ?? []).map((h: any) => ({ eventTime: istDate(h.event_date_iso8601 ?? h.event_date), text: `${h.status ?? ""} ${h.public_description ?? h.description ?? ""}`, h }))
        .filter((x: any) => x.eventTime).map(({ eventTime, text, h }: any) => ({ eventTime, status: mapEkart(text), rawStatus: String(h.status ?? ""), description: h.public_description ?? h.description, location: h.city ?? h.hub_name, source: "ekart" }))
        .sort((a: NormalizedEvent, b: NormalizedEvent) => +new Date(a.eventTime) - +new Date(b.eventTime));
      const last = events.at(-1); const rawNow = String(e.status ?? s0.status ?? last?.rawStatus ?? "");
      const now: VyomaStatus = e.delivered === true ? ((typeof e.rto === "boolean" ? e.rto : events.some(x => /rto|return/i.test(x.rawStatus))) ? "RETURNED" : "DELIVERED") : /* a return is also "delivered", but to the seller */ rawNow ? mapEkart(`${rawNow} ${last?.description ?? ""}`) : last?.status ?? "UNKNOWN";
      return { trackingId, carrier: { code: "ekart", name: "Ekart" }, currentStatus: now, currentStatusRaw: rawNow, lastUpdatedAt: last?.eventTime ?? new Date().toISOString(),
        estimatedDeliveryAt: istDate(e.expected_delivery_date ?? s0.expected_delivery_date), origin: events[0]?.location, destination: undefined, events };
    }
    const t = p.track;
    const events: NormalizedEvent[] = (t.details ?? []).filter((d: any) => d?.ctime).map((d: any) => ({ eventTime: iso(d.ctime)!, status: mapEkart(`${d.status ?? ""} ${d.desc ?? ""}`), rawStatus: String(d.status ?? ""), description: d.desc, location: d.location, source: "ekart" }))
      .sort((a: NormalizedEvent, b: NormalizedEvent) => +new Date(a.eventTime) - +new Date(b.eventTime));
    return { trackingId, carrier: { code: "ekart", name: "Ekart" }, currentStatus: mapEkart(`${t.status} ${t.desc ?? ""}`), currentStatusRaw: String(t.status),
      lastUpdatedAt: iso(t.ctime) ?? events.at(-1)?.eventTime ?? new Date().toISOString(), estimatedDeliveryAt: iso(p.edd), origin: events[0]?.location, destination: undefined, events };
  },
  async healthCheck() { return getCred("ekart") ? { status: "HEALTHY" as const } : { status: "NOT_CONFIGURED" as const }; }, // real probe needs a known waybill
};
