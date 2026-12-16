import { createHash } from "crypto";
import { getCred } from "../credentials";
import { istDate } from "../http";
import { guess } from "../status";
import { CarrierAdapter, TrackingError, VyomaStatus, NormalizedEvent } from "../types";
// Xpressbees merchant panel API (shipment.xpressbees.com). Docs: https://documenter.getpostman.com/view/15188467/2s9YyzcxWT
// Login and prices were checked live; tracking follows the sample reply in the docs and still needs a check with one real AWB.
// Credential string (env or admin panel): "EMAIL:PASSWORD".
const BASE = "https://shipment.xpressbees.com/api";
const CODES: Record<string, VyomaStatus> = { PP: "ORDER_CREATED", IT: "IN_TRANSIT", EX: "EXCEPTION", OFD: "OUT_FOR_DELIVERY", DL: "DELIVERED", RT: "RTO", "RT-IT": "RTO", "RT-DL": "RETURNED", LT: "EXCEPTION", DG: "EXCEPTION" };
const statusOf = (code: unknown, text: string): VyomaStatus => CODES[String(code ?? "").toUpperCase()] ?? guess(text);
// Keyed by email AND password, so a wrong password can never reuse another login's token.
const tokens = new Map<string, { token: string; exp: number }>();
const keyOf = (email: string, password: string) => createHash("sha256").update(`${email}\n${password}`).digest("hex");
async function call(path: string, init: RequestInit, timeoutMs = 8000) {
  let res: Response; try { res = await fetch(`${BASE}${path}`, { ...init, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" }); } catch { throw new TrackingError("PROVIDER_UNAVAILABLE", 504, "timeout/network"); }
  if (res.status === 429) throw new TrackingError("RATE_LIMITED", 429, "carrier 429");
  return { http: res.status, body: await res.json().catch(() => null) as any }; // this API answers validation errors with HTTP 404, so callers read body.status
}
export async function xbLogin(email: string, password: string, force = false) {
  const key = keyOf(email, password), hit = tokens.get(key); if (!force && hit && hit.exp > Date.now()) return hit.token;
  const { http, body } = await call("/users/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  const token = typeof body?.data === "string" ? body.data : body?.data?.token ?? body?.token;
  if (body?.status !== true || typeof token !== "string") throw new TrackingError("PROVIDER_UNAVAILABLE", 503, `xpressbees login HTTP ${http} (check email / password)`);
  tokens.set(key, { token, exp: Date.now() + 3600_000 }); return token; // tokens live 3 hours; one re-login on 401
}
export async function xbCall(email: string, password: string, path: string, json?: object, timeoutMs?: number) {
  const go = async (force: boolean) => call(path, { method: json ? "POST" : "GET", headers: { "content-type": "application/json", Authorization: `Bearer ${await xbLogin(email, password, force)}` }, body: json && JSON.stringify(json) }, timeoutMs);
  const r = await go(false); return r.http === 401 ? go(true) : r;
}
export const splitCred = (raw: string) => { const i = raw.indexOf(":"); return { email: raw.slice(0, i), password: raw.slice(i + 1) }; }; // the password may contain ':'

export const xpressbees: CarrierAdapter = {
  code: "xpressbees", name: "Xpressbees", timeoutMs: 20_000, // login + lookup, and a possible re-login
  isConfigured: () => !!getCred("xpressbees")?.token.includes(":"),
  async detect() { return { carrier: "xpressbees", confidence: 0 }; }, // AWB format not confirmed yet: customers pick Xpressbees in the list
  async fetchTracking(id) {
    const t0 = Date.now(); const c = getCred("xpressbees"); if (!c) throw new TrackingError("UNSUPPORTED_CARRIER", 400);
    const { email, password } = splitCred(c.token); const { http, body } = await xbCall(email, password, `/shipments2/track/${encodeURIComponent(id)}`);
    if (http === 401 || http === 403 || http >= 500) throw new TrackingError("PROVIDER_UNAVAILABLE", 503, `carrier HTTP ${http}`);
    if (body?.status !== true || !body.data) throw new TrackingError("SHIPMENT_NOT_FOUND", 404, String(body?.message ?? `HTTP ${http}`).slice(0, 120));
    return { carrier: "xpressbees", payload: body.data, latencyMs: Date.now() - t0 };
  },
  normalize(raw, trackingId) {
    const d = raw.payload as any;
    const events: NormalizedEvent[] = (Array.isArray(d.history) ? d.history : []).flatMap((h: any) => { const eventTime = istDate(h.event_time); return eventTime ? [{ eventTime, status: statusOf(h.status_code, `${h.message ?? ""}`), rawStatus: String(h.status_code ?? h.message ?? ""), description: h.message, location: h.location, source: "xpressbees" }] : []; })
      .sort((a: NormalizedEvent, b: NormalizedEvent) => +new Date(a.eventTime) - +new Date(b.eventTime));
    const last = events.at(-1); let now = statusOf(undefined, String(d.status ?? "")); if (now === "DELIVERED" && /^RT\b/i.test(last?.rawStatus ?? "")) now = "RETURNED"; // "delivered" back to the seller
    return { trackingId, carrier: { code: "xpressbees", name: "Xpressbees" }, currentStatus: now !== "UNKNOWN" ? now : last?.status ?? "UNKNOWN", currentStatusRaw: String(d.status ?? last?.rawStatus ?? ""),
      lastUpdatedAt: last?.eventTime ?? istDate(d.created) ?? new Date().toISOString(), estimatedDeliveryAt: istDate(d.pdd), origin: events[0]?.location, destination: undefined, events };
  },
  async healthCheck() { const c = getCred("xpressbees"); if (!c) return { status: "NOT_CONFIGURED" as const }; const { email, password } = splitCred(c.token);
    const t0 = Date.now(); try { await xbLogin(email, password, true); return { status: "HEALTHY" as const, latencyMs: Date.now() - t0 }; } catch { return { status: "DOWN" as const }; } },
};
