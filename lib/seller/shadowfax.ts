import { sfxCall } from "@/lib/carriers/shadowfax";
import { BookingError, phone10, type Booked, type Parcel, type Pickup } from "@/lib/seller/booking";
import type { LiveQuote, LiveShip } from "@/lib/seller/live-rates";
// Prices, booking, label and cancel on the platform's Shadowfax account. Price, booking, label, tracking and cancel were checked on Shadowfax's test system;
// book and cancel one real parcel before relying on it.
// Collection is "warehouse" pickup: Shadowfax's "seller" pickup is their marketplace product, which a direct (D2C) account does not have.
// Shadowfax's price call has no COD charge, so the admin enters it from the contract (Shipping & wallets): the higher of a minimum and a % of the order value.
const SF = "Shadowfax", name = "Shadowfax Regular", no = (reason: string): LiveQuote => ({ carrier: SF, courier: name, eligible: false, reasons: [reason], cost: 0, etaDays: null, parts: "" });
const kg = (s: { weightKg: number; dims?: { l: number; b: number; h: number } }) => Math.max(s.weightKg, s.dims ? (s.dims.l * s.dims.b * s.dims.h) / 5000 : 0); // the higher of real and volumetric weight
const served = async (token: string, service: string, pin: string) => { const r = await sfxCall(token, "GET", `/v1/clients/serviceability/?service=${service}&pincodes=${pin}`, undefined, 10_000); if (r.http >= 400 || !Array.isArray(r.body)) throw new Error(`serviceability HTTP ${r.http}`); return r.body.some((x: any) => String(x?.code) === pin); };
export async function shadowfaxQuotes(token: string, s: LiveShip, cod: { min: number; percent: number } | null): Promise<LiveQuote[]> {
  if (s.boxes) return [no("Shadowfax is for B2C parcels only")]; if (s.cod && !cod) return [no("COD with Shadowfax is not set up yet")];
  try { const [from, to] = await Promise.all([served(token, "warehouse_pickup", s.origin), served(token, "customer_delivery", s.pincode)]); if (!from) return [no(`Does not collect from your pickup pincode ${s.origin}`)]; if (!to) return [no("Does not deliver to this pincode")];
    const w = Math.round(kg(s) * 1000) / 1000, r = await sfxCall(token, "POST", "/v1/clients/rate_calculator/", { origin_pincode: Number(s.origin), destination_pincode: Number(s.pincode), service: "forward", weight: w }, 10_000);
    const freight = Number(r.body?.shipping_rate) + Number(r.body?.gst), codFee = s.cod && cod ? Math.max(cod.min, (s.amount * cod.percent) / 100) : 0; if (r.http >= 400 || !(freight > 0)) return [no("Shadowfax did not return a price")]; const cost = Math.round((freight + codFee) * 100) / 100;
    return [{ carrier: SF, courier: name, service: "Regular", eligible: true, reasons: [], cost, etaDays: null, parts: `Live price with tax for ${w} kg${codFee ? ", with COD charge" : ""}` }];
  } catch { return [no("Shadowfax could not be reached")]; }
}
export async function bookShadowfax(token: string, p: Parcel, from: Pickup): Promise<Booked> {
  const phone = phone10(from.phone); if (!phone) throw new BookingError("Add a valid 10-digit phone to this pickup location first.", true);
  const place = { name: from.contactName || from.name, contact: phone, address_line_1: from.addressLine, city: from.city, pincode: Number(from.pincode) };
  const json = { order_details: { client_order_id: p.orderNo, product_value: p.amount, payment_mode: p.cod ? "cod" : "prepaid", cod_amount: p.cod ? p.amount : 0, actual_weight: Math.max(1, Math.ceil(p.weightKg * 1000)), volumetric_weight: Math.ceil((p.l * p.b * p.h) / 5000 * 1000), order_service: "Regular", ...(p.eway ? { eway_bill: p.eway } : {}) },
    customer_details: { name: p.name, contact: p.phone, address_line_1: p.address, city: p.city, state: p.state, pincode: Number(p.pincode) }, pickup_details: { pickup_type: "warehouse", ...place }, return_details: { return_type: "seller", ...place },
    product_details: [{ sku_name: p.product, sku_id: p.orderNo, price: p.amount, ...(p.invoiceNo ? { invoice_no: p.invoiceNo } : {}) }] };
  let r: Awaited<ReturnType<typeof sfxCall>>; try { r = await sfxCall(token, "POST", "/v3/clients/orders/", json, 20_000); } catch { throw new BookingError("Shadowfax did not answer in time.", false); }
  if (r.http === 401 || r.http === 403) throw new BookingError("Shadowfax refused our login.", true, undefined, "login");
  const awb = r.body?.data?.awb_number ?? r.body?.AWB; if (typeof awb === "string" && awb) return { awb, courier: SF, label: null }; // a repeated order number returns the AWB it already has
  if (r.body?.message === "Failure" && r.http < 500) { const e = r.body.errors; throw new BookingError(`Shadowfax refused: ${(typeof e === "string" ? e : JSON.stringify(e ?? "no reason given")).slice(0, 180)}`, true); } // Shadowfax answers refusals with HTTP 200 and message "Failure"
  throw new BookingError("Shadowfax sent an unclear answer.", false);
}
// Checked on Shadowfax's test system: "Request has been marked as cancelled", responseCode 200. Any other 2xx code also means accepted (the docs say it may be queued).
export async function cancelShadowfax(token: string, awb: string) {
  const r = await sfxCall(token, "POST", "/v3/clients/orders/cancel/", { request_id: awb, cancel_remarks: "Cancelled by the seller" }).catch(() => null), code = Number(r?.body?.responseCode);
  const ok = r?.http === 200 && code >= 200 && code < 300 && !/not|fail|invalid/i.test(String(r.body?.responseMsg ?? "")); if (!ok) console.error("[shadowfax] cancel not confirmed", r?.http, code, String(r?.body?.responseMsg ?? "").slice(0, 120)); return ok;
}
export async function shadowfaxLabel(token: string, awb: string) { const r = await sfxCall(token, "POST", "/client/generate_label/", { awb_number: awb, file_type: "pdf" }).catch(() => null); const u = r?.body?.data?.label_url; return typeof u === "string" && /^https:\/\//.test(u) ? u : null; }
