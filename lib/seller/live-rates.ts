import { xbCall } from "@/lib/carriers/xpressbees";
import { b2bCall } from "@/lib/carriers/delhivery/b2b";
import { ekartCall } from "@/lib/carriers/ekart";
import type { Quote } from "@/lib/seller/recommend";
// Live prices from the courier accounts it is given (the platform's). A courier that fails or does not serve the
// pincode is reported with the reason; a price is never guessed. All three couriers' prices were checked live.
export type Box = { n: number; l: number; b: number; h: number }; // n boxes of one size, in cm
export const boxCount = (b: Box[]) => b.reduce((s, x) => s + x.n, 0);
export type LiveShip = { origin: string; pincode: string; weightKg: number; cod: boolean; amount: number; dims?: { l: number; b: number; h: number }; boxes?: Box[] }; // boxes = B2B shipment; weightKg is then the total. // with dims, weightKg is the real weight; without, it is the billable weight
export type LiveQuote = Omit<Quote, "perf"> & { carrier: string; service?: string }; // carrier = name used to match the seller's own delivery history; service = what to book (Delhivery mode or Xpressbees courier id)
const num = (v: unknown) => { const n = v === null || v === "" || v === undefined ? NaN : Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null; };
const no = (carrier: string, courier: string, reason: string): LiveQuote => ({ carrier, courier, eligible: false, reasons: [reason], cost: 0, etaDays: null, parts: "" });
const PICKUP = (code: string) => `Does not collect from your pickup pincode ${code}`;
const get = (path: string, token: string) => fetch(`https://track.delhivery.com${path}`, { headers: { Authorization: `Token ${token}`, Accept: "application/json" }, signal: AbortSignal.timeout(10_000), cache: "no-store" });

// Reverse pickup: Delhivery collects from the customer (from) and brings the parcel back to the seller's pickup address (to). Price for "DTO" (back to origin), surface only.
export async function delhiveryReturnQuote(token: string, from: string, to: string, grams: number): Promise<{ cost: number } | { reason: string }> {
  try {
    const j = await (await get(`/c/api/pin-codes/json/?filter_codes=${from}`, token)).json().catch(() => null); const c = j?.delivery_codes?.[0]?.postal_code;
    if (Array.isArray(j?.delivery_codes) && (!c || c.pickup === "N")) return { reason: `Delhivery does not collect returns from pincode ${from}` };
    const r = await get(`/api/kinko/v1/invoice/charges/.json?${new URLSearchParams({ md: "S", ss: "DTO", o_pin: from, d_pin: to, cgm: String(grams), pt: "Pre-paid" })}`, token);
    const p = await r.json().catch(() => null); const cost = r.ok ? num((Array.isArray(p) ? p[0] : p)?.total_amount) : null; return cost ? { cost } : { reason: "Delhivery did not return a price for this return" };
  } catch { return { reason: "Delhivery could not be reached" }; }
}
export async function delhiveryQuotes(token: string, s: LiveShip): Promise<LiveQuote[]> {
  const D = "Delhivery"; const vol = s.dims ? (s.dims.l * s.dims.b * s.dims.h) / 5000 : 0; const grams = Math.ceil(Math.max(s.weightKg, vol) * 1000);
  try {
    const [pin, origin] = await Promise.all([s.pincode, s.origin].map(c => get(`/c/api/pin-codes/json/?filter_codes=${c}`, token)));
    if (pin.status === 401 || pin.status === 403) return [no(D, D, "Delhivery is not available right now")];
    const from = (await origin.json().catch(() => null))?.delivery_codes; if (Array.isArray(from) && (!from.length || from[0]?.postal_code?.pickup === "N")) return [no(D, D, PICKUP(s.origin))];
    const codes = (await pin.json().catch(() => null))?.delivery_codes;
    if (Array.isArray(codes)) { if (!codes.length) return [no(D, D, "Does not deliver to this pincode")]; if (codes[0]?.postal_code?.[s.cod ? "cod" : "pre_paid"] === "N") return [no(D, D, s.cod ? "No COD at this pincode" : "No prepaid delivery at this pincode")]; }
    return await Promise.all((["S", "E"] as const).map(async md => { const name = `${D} ${md === "S" ? "Surface" : "Express"}`;
      const r = await get(`/api/kinko/v1/invoice/charges/.json?${new URLSearchParams({ md, ss: "Delivered", o_pin: s.origin, d_pin: s.pincode, cgm: String(grams), pt: s.cod ? "COD" : "Pre-paid", ...(s.cod ? { cod: String(s.amount) } : {}) })}`, token);
      const j = await r.json().catch(() => null); const cost = r.ok ? num((Array.isArray(j) ? j[0] : j)?.total_amount) : null;
      return cost ? { carrier: D, courier: name, service: md, eligible: true, reasons: [], cost, etaDays: null, parts: `Live price for ${grams} g` } : no(D, name, "Delhivery did not return a price"); }));
  } catch { return [no(D, D, "Delhivery could not be reached")]; }
}
export async function xpressbeesQuotes(email: string, password: string, s: LiveShip): Promise<LiveQuote[]> {
  const X = "Xpressbees"; const grams = Math.ceil(s.weightKg * 1000);
  try {
    const { body } = await xbCall(email, password, "/courier/serviceability", { origin: s.origin, destination: s.pincode, payment_type: s.cod ? "cod" : "prepaid", order_amount: String(s.amount || 1), weight: String(grams), length: String(s.dims?.l ?? 10), breadth: String(s.dims?.b ?? 10), height: String(s.dims?.h ?? 10) }); // without dims the size is small, because the weight is already the billable one
    if (body?.status !== true || !Array.isArray(body.data)) { const why = String(body?.message ?? (typeof body?.data === "string" ? body.data : "No price returned")); return [no(X, X, /origin pincode/i.test(why) ? PICKUP(s.origin) : why.slice(0, 120))]; }
    const q = body.data.flatMap((c: any): LiveQuote[] => { const cost = num(c.total_charges); const name = String(c.name ?? "").trim(); return cost ? [{ carrier: X, service: String(c.id ?? ""), courier: !name ? X : /xpress\s*bees/i.test(name) ? name : `${X} ${name}`, eligible: true, reasons: [], cost, etaDays: null, parts: `Live price${c.chargeable_weight ? `, charged for ${c.chargeable_weight} g` : ` for ${grams} g`}` }] : []; });
    return q.length ? q : [no(X, X, "Does not deliver to this pincode")];
  } catch (e) { return [no(X, X, /login/.test(String((e as { internal?: string }).internal)) ? "Xpressbees is not available right now" : "Xpressbees could not be reached")]; }
}
// Ekart prices any pincode, even ones that do not exist, so coverage is checked first with its pincode call.
export async function ekartQuotes(login: string, s: LiveShip): Promise<LiveQuote[]> {
  const E = "Ekart"; const pin = async (code: string) => { const r = await ekartCall(login, "GET", `/api/v2/serviceability/${code}`); const j = await r.json().catch(() => null); if (!r.ok || typeof j?.status !== "boolean") throw new Error("pincode check failed"); return j.status ? j.details : null; };
  try { const [a, b] = await Promise.all([pin(s.origin), pin(s.pincode)]);
    if (!a?.forward_pickup) return [no(E, E, PICKUP(s.origin))]; if (!b?.forward_drop) return [no(E, E, "Does not deliver to this pincode")];
    if (s.cod && !b.cod) return [no(E, E, "No COD at this pincode")]; if (s.cod && s.amount > Number(b.max_cod_amount)) return [no(E, E, `COD limit here is ₹${b.max_cod_amount}`)];
  } catch (e) { return [no(E, E, /auth HTTP/.test(String((e as { internal?: string }).internal)) ? "Ekart is not available right now" : "Ekart could not be reached")]; }
  return Promise.all((["SURFACE", "EXPRESS"] as const).map(async service => { const name = `${E} ${service === "SURFACE" ? "Surface" : "Express"}`;
    try {
      const r = await ekartCall(login, "POST", "/data/v3/serviceability", { pickupPincode: s.origin, dropPincode: s.pincode, length: String(Math.ceil(s.dims?.l ?? 10)), width: String(Math.ceil(s.dims?.b ?? 10)), height: String(Math.ceil(s.dims?.h ?? 10)), weight: String(Math.ceil(s.weightKg * 1000)), paymentType: s.cod ? "COD" : "Prepaid", serviceType: service, codAmount: s.cod ? String(s.amount) : "0", invoiceAmount: String(s.amount || 1) });
      const j = await r.json().catch(() => null); if (!r.ok) return no(E, name, /rate card/i.test(j?.description ?? "") ? "Not in your Ekart rate card" : "Ekart did not return a price"); if (!Array.isArray(j) || !j.length) return no(E, name, "Not available for this parcel");
      const best = j.map(x => ({ cost: num(x?.forwardDeliveredCharges?.totalForwardDeliveredEstimate), days: num(x?.tat?.max) })).filter(x => x.cost).sort((a, b) => a.cost! - b.cost!)[0];
      const n = s.boxes ? boxCount(s.boxes) : 1; if (best && n > 1) { // the call above measures one box; this one measures them all
        if (n > 20) return no(E, name, "Ekart takes up to 20 boxes in one shipment"); const up = Math.ceil; const x = await ekartCall(login, "POST", "/data/pricing/estimate", { billingClientType: "EXISTING_CLIENT", shippingDirection: "FORWARD", serviceType: service, pickupPincode: Number(s.origin), dropPincode: Number(s.pincode), mps: true, length: up(s.boxes![0].l), width: up(s.boxes![0].b), height: up(s.boxes![0].h), weight: up(s.weightKg * 1000), packages: s.boxes!.map(b => ({ length: up(b.l), width: up(b.b), height: up(b.h), count: b.n })), invoiceAmount: s.amount, paymentMode: s.cod ? "COD" : "Prepaid", codAmount: s.cod ? s.amount : 0 });
        best.cost = x.ok ? num((await x.json().catch(() => null))?.total) : null; if (!best.cost) return no(E, name, "Ekart did not return a price"); }
      return best ? { carrier: E, courier: name, service, eligible: true, reasons: [], cost: best.cost!, etaDays: best.days, parts: `Live price with tax${s.boxes ? ` for ${n} box${n > 1 ? "es" : ""}` : ""}` } : no(E, name, "Ekart did not return a price");
    } catch { return no(E, name, "Ekart could not be reached"); } }));
}
// Delhivery B2B also prices delivery pincodes that do not exist, so coverage is checked first.
export async function delhiveryB2bQuotes(cred: string, s: LiveShip): Promise<LiveQuote[]> {
  const D = "Delhivery", name = "Delhivery B2B"; const covered = (r: { http: number; body: any }) => { const p = r.body?.data?.pincode_serviceability_data; return r.http === 200 && Array.isArray(p) && p.some(x => x?.center && x.center !== "NSZ"); }; // NSZ = non-serviceable zone
  try {
    const [from, to] = await Promise.all([s.origin, s.pincode].map(p => b2bCall(cred, "GET", `/pincode-service/${p}`))); if ([from, to].some(r => r.http >= 500 || r.http === 429)) return [no(D, name, "Delhivery could not be reached")];
    if (!covered(from)) return [no(D, name, PICKUP(s.origin))]; if (!covered(to)) return [no(D, name, "Does not deliver to this pincode")];
    const r = await b2bCall(cred, "POST", "/freight/estimate", { dimensions: (s.boxes ?? []).map(b => ({ length_cm: Math.ceil(b.l), width_cm: Math.ceil(b.b), height_cm: Math.ceil(b.h), box_count: b.n })), weight_g: Math.ceil(s.weightKg * 1000), cheque_payment: false, source_pin: s.origin, consignee_pin: s.pincode, payment_mode: s.cod ? "cod" : "prepaid", ...(s.cod ? { cod_amount: s.amount } : {}), inv_amount: s.amount });
    const cost = r.http === 200 ? num(r.body?.data?.total) : null; if (!cost) return [no(D, name, String(r.body?.error?.message ?? "Delhivery did not return a price").slice(0, 120))];
    return [{ carrier: D, courier: name, service: "B2B", eligible: true, reasons: [], cost, etaDays: null, parts: `Live price with tax, charged for ${r.body.data.charged_wt} kg` }];
  } catch (e) { return [no(D, name, /login failed: HTTP/.test(String((e as { internal?: string }).internal)) ? "Delhivery is not available right now" : "Delhivery could not be reached")]; }
}
