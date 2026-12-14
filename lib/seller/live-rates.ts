import { xbCall } from "@/lib/carriers/xpressbees";
import type { Quote } from "@/lib/seller/recommend";
// Live prices from the SELLER's own courier accounts (Connections tab), never the platform's. A courier that fails or does not serve the
// pincode is reported with the reason; a price is never guessed. Both couriers' prices were checked live.
export type LiveShip = { origin: string; pincode: string; weightKg: number; cod: boolean; amount: number };
export type LiveQuote = Omit<Quote, "perf"> & { carrier: string }; // carrier = name used to match the seller's own delivery history
const num = (v: unknown) => { const n = v === null || v === "" || v === undefined ? NaN : Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null; };
const no = (carrier: string, courier: string, reason: string): LiveQuote => ({ carrier, courier, eligible: false, reasons: [reason], cost: 0, etaDays: null, parts: "" });
const get = (path: string, token: string) => fetch(`https://track.delhivery.com${path}`, { headers: { Authorization: `Token ${token}`, Accept: "application/json" }, signal: AbortSignal.timeout(10_000), cache: "no-store" });

export async function delhiveryQuotes(token: string, s: LiveShip): Promise<LiveQuote[]> {
  const D = "Delhivery"; const grams = Math.ceil(s.weightKg * 1000);
  try {
    const pin = await get(`/c/api/pin-codes/json/?filter_codes=${s.pincode}`, token);
    if (pin.status === 401 || pin.status === 403) return [no(D, D, "Delhivery rejected your token")];
    const codes = (await pin.json().catch(() => null))?.delivery_codes;
    if (Array.isArray(codes)) { if (!codes.length) return [no(D, D, "Does not deliver to this pincode")]; if (codes[0]?.postal_code?.[s.cod ? "cod" : "pre_paid"] === "N") return [no(D, D, s.cod ? "No COD at this pincode" : "No prepaid delivery at this pincode")]; }
    return await Promise.all((["S", "E"] as const).map(async md => { const name = `${D} ${md === "S" ? "Surface" : "Express"}`;
      const r = await get(`/api/kinko/v1/invoice/charges/.json?${new URLSearchParams({ md, ss: "Delivered", o_pin: s.origin, d_pin: s.pincode, cgm: String(grams), pt: s.cod ? "COD" : "Pre-paid", ...(s.cod ? { cod: String(s.amount) } : {}) })}`, token);
      const j = await r.json().catch(() => null); const cost = r.ok ? num((Array.isArray(j) ? j[0] : j)?.total_amount) : null;
      return cost ? { carrier: D, courier: name, eligible: true, reasons: [], cost, etaDays: null, parts: `Live price for ${grams} g` } : no(D, name, "Delhivery did not return a price"); }));
  } catch { return [no(D, D, "Delhivery could not be reached")]; }
}
export async function xpressbeesQuotes(email: string, password: string, s: LiveShip): Promise<LiveQuote[]> {
  const X = "Xpressbees"; const grams = Math.ceil(s.weightKg * 1000);
  try {
    const { body } = await xbCall(email, password, "/courier/serviceability", { origin: s.origin, destination: s.pincode, payment_type: s.cod ? "cod" : "prepaid", order_amount: String(s.amount || 1), weight: String(grams), length: "10", breadth: "10", height: "10" }); // size is fixed and small: the seller enters the billable weight
    if (body?.status !== true || !Array.isArray(body.data)) return [no(X, X, String(body?.message ?? (typeof body?.data === "string" ? body.data : "No price returned")).slice(0, 120))];
    const q = body.data.flatMap((c: any): LiveQuote[] => { const cost = num(c.total_charges); const name = String(c.name ?? "").trim(); return cost ? [{ carrier: X, courier: !name ? X : /xpress\s*bees/i.test(name) ? name : `${X} ${name}`, eligible: true, reasons: [], cost, etaDays: null, parts: `Live price${c.chargeable_weight ? `, charged for ${c.chargeable_weight} g` : ` for ${grams} g`}` }] : []; });
    return q.length ? q : [no(X, X, "Does not deliver to this pincode")];
  } catch (e) { return [no(X, X, /login/.test(String((e as { internal?: string }).internal)) ? "Xpressbees rejected your login" : "Xpressbees could not be reached")]; }
}
