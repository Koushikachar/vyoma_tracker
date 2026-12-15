import { ekartCall, ekartLogin } from "@/lib/carriers/ekart";
import { xbCall, xbLogin } from "@/lib/carriers/xpressbees";
// Books, cancels and prints labels on the SELLER's own courier account, so the courier bills the seller directly.
// Xpressbees and Ekart follow their official API docs. Delhivery follows its documented endpoints, cross-checked with two open-source clients.
// shortcut: no real parcel has been booked through this yet, book and cancel one per courier before relying on it.
export type Pickup = { name: string; contactName: string | null; phone: string | null; addressLine: string; city: string; state: string; pincode: string };
export type Parcel = { orderNo: string; name: string; phone: string; address: string; city: string; state: string; pincode: string; product: string; qty: number; amount: number; cod: boolean; weightKg: number; l: number; b: number; h: number; gst?: number }; // gst = % included in the amount, needed by Ekart
export type Booked = { awb: string; courier: string; label: string | null };
// sure = the courier clearly said no, so trying again is safe. Otherwise the parcel may exist and a retry could book (and bill) it twice.
export class BookingError extends Error { constructor(message: string, public sure: boolean) { super(message); } }
export const phone10 = (p?: string | null) => { const d = (p ?? "").replace(/\D/g, "").slice(-10); return /^[6-9]\d{9}$/.test(d) ? d : null; };
const DL = "https://track.delhivery.com";
const clean = (v: string) => v.replace(/[&#%;\\\s]+/g, " ").trim(); // Delhivery rejects or truncates fields with these characters
const grams = (p: Parcel) => String(Math.max(1, Math.ceil(p.weightKg * 1000)));
const https = (u: unknown) => (typeof u === "string" && /^https:\/\//.test(u) ? u : null);
const say = (...v: unknown[]) => v.flat().filter(x => typeof x === "string" && x).join("; ").slice(0, 200);

async function dl(token: string, path: string, body?: string, type = "application/json") {
  const r = await fetch(DL + path, { method: body ? "POST" : "GET", body, cache: "no-store", signal: AbortSignal.timeout(20_000), headers: { Authorization: `Token ${token}`, Accept: "application/json", ...(body ? { "content-type": type } : {}) } });
  return { http: r.status, body: await r.json().catch(() => null) as any };
}
export async function bookDelhivery(token: string, p: Parcel, from: Pickup, mode: string): Promise<Booked> {
  const order = clean(p.orderNo);
  const data = { shipments: [{ name: clean(p.name), add: clean(p.address), pin: p.pincode, city: clean(p.city), state: clean(p.state), country: "India", phone: p.phone, order, payment_mode: p.cod ? "COD" : "Prepaid", cod_amount: p.cod ? String(p.amount) : "0", total_amount: String(p.amount),
    products_desc: clean(p.product), quantity: String(p.qty), seller_inv: order, waybill: "", weight: grams(p), shipment_length: String(p.l), shipment_width: String(p.b), shipment_height: String(p.h), shipping_mode: mode === "E" ? "Express" : "Surface" }], pickup_location: { name: from.name } };
  let r: Awaited<ReturnType<typeof dl>>; try { r = await dl(token, "/api/cmu/create.json", `format=json&data=${encodeURIComponent(JSON.stringify(data))}`, "application/x-www-form-urlencoded"); } catch { throw new BookingError("Delhivery did not answer in time.", false); }
  if (r.http === 401 || r.http === 403) throw new BookingError("Delhivery rejected your token. Reconnect it in Connections.", true);
  const pkg = r.body?.packages?.[0]; if (/^success$/i.test(pkg?.status ?? "") && pkg.waybill) return { awb: String(pkg.waybill), courier: "Delhivery", label: null };
  const why = say(pkg?.remarks, r.body?.rmk); if (r.http >= 500 || (!/^fail/i.test(pkg?.status ?? "") && r.body?.success !== false)) throw new BookingError("Delhivery sent an unclear answer.", false);
  throw new BookingError(/warehouse/i.test(why) ? `Delhivery does not know the pickup location "${from.name}". Press "Register pickup with Delhivery", then book again.` : `Delhivery refused: ${why || "no reason given"}`, true);
}
export async function registerDelhiveryPickup(token: string, from: Pickup) {
  const phone = phone10(from.phone); if (!phone) throw new BookingError("Add a valid 10-digit phone to this pickup location first.", true);
  const add = clean(from.addressLine); const r = await dl(token, "/api/backend/clientwarehouse/create/", JSON.stringify({ name: from.name, registered_name: from.name, phone, address: add, city: from.city, pin: from.pincode, country: "India", return_address: add, return_city: from.city, return_state: from.state, return_pin: from.pincode, return_country: "India" })).catch(() => null);
  if (r?.body?.success === true) return; const why = say(r?.body?.error, r?.body?.message); throw new BookingError(/already|exist/i.test(why) ? "This pickup is already registered with Delhivery." : `Delhivery did not register the pickup${why ? `: ${why}` : "."}`, true);
}
export async function bookXpressbees(email: string, password: string, p: Parcel, from: Pickup, courierId: string): Promise<Booked> {
  const phone = phone10(from.phone); if (!phone) throw new BookingError("Add a valid 10-digit phone to this pickup location first.", true);
  try { await xbLogin(email, password); } catch { throw new BookingError("Xpressbees did not accept your login. Reconnect it in Connections.", true); } // nothing was sent yet
  const who = (x: { name: string; address: string; city: string; state: string; pincode: string; phone: string }) => x;
  const json = { order_number: p.orderNo, unique_order_number: "yes", shipping_charges: 0, discount: 0, cod_charges: 0, payment_type: p.cod ? "cod" : "prepaid", order_amount: p.amount, collectable_amount: p.cod ? String(p.amount) : "0", package_weight: Number(grams(p)), package_length: p.l, package_breadth: p.b, package_height: p.h, request_auto_pickup: "yes",
    consignee: who({ name: p.name, address: p.address, city: p.city, state: p.state, pincode: p.pincode, phone: p.phone }), pickup: { warehouse_name: from.name, ...who({ name: from.contactName || from.name, address: from.addressLine, city: from.city, state: from.state, pincode: from.pincode, phone }) }, is_rto_different: "no",
    order_items: [{ name: p.product, qty: String(p.qty), price: String(Math.round((p.amount / p.qty) * 100) / 100), sku: "" }], courier_id: courierId };
  let r: Awaited<ReturnType<typeof xbCall>>; try { r = await xbCall(email, password, "/shipments2", json, 20_000); } catch { throw new BookingError("Xpressbees did not answer in time.", false); }
  const d = r.body?.data; if (r.body?.status === true && d?.awb_number) return { awb: String(d.awb_number), courier: "Xpressbees", label: https(d.label) };
  if (r.http >= 500 || r.body?.status !== false) throw new BookingError("Xpressbees sent an unclear answer.", false);
  throw new BookingError(`Xpressbees refused: ${say(r.body.message, r.body.error, typeof d === "string" ? d : "").replace(/<[^>]+>/g, " ").trim() || "no reason given"}`, true);
}
export async function cancelDelhivery(token: string, awb: string) { const r = await dl(token, "/api/p/edit", JSON.stringify({ waybill: awb, cancellation: "true" })).catch(() => null); const s = r?.body?.status; return s === true || /^(true|success)$/i.test(String(s)); }
export async function cancelXpressbees(email: string, password: string, awb: string) { const r = await xbCall(email, password, "/shipments2/cancel", { awb }, 20_000).catch(() => null); return r?.body?.status === true; }
export async function delhiveryLabel(token: string, awb: string) { const r = await dl(token, `/api/p/packing_slip?wbns=${encodeURIComponent(awb)}&pdf=true`).catch(() => null); return https(r?.body?.packages?.[0]?.pdf_download_link); }
const EK = "/api/v1/package";
const taken = (a: any, from: Pickup) => String(a?.alias ?? "").toLowerCase() === from.name.toLowerCase() && a.deleted !== true;
export async function bookEkart(login: string, gstin: string, sellerName: string, p: Parcel & { gst: number }, from: Pickup, service: string): Promise<Booked> {
  const phone = phone10(from.phone); if (!phone) throw new BookingError("Add a valid 10-digit phone to this pickup location first.", true);
  if (phone === p.phone) throw new BookingError("Ekart needs the pickup phone and the customer phone to be different.", true);
  try { // Ekart only collects from addresses saved on the account, so save this one the first time. Nothing is booked yet.
    await ekartLogin(login); const list = await (await ekartCall(login, "GET", "/api/v2/addresses")).json(); if (!Array.isArray(list)) throw new BookingError("Ekart could not read your pickup addresses. Please try again.", true);
    const known = list.find(a => taken(a, from));
    if (known && String(known.pincode) !== from.pincode) throw new BookingError(`Ekart already has a pickup called "${from.name}" at another pincode. Rename this pickup location first.`, true);
    if (!known) { const a = await (await ekartCall(login, "POST", "/api/v2/address", { alias: from.name, phone: Number(phone), address_line1: from.addressLine, pincode: Number(from.pincode), city: from.city, state: from.state, country: "India" })).json().catch(() => null); if (a?.status !== true) throw new BookingError(`Ekart did not accept the pickup address: ${say(a?.remark, a?.description) || "no reason given"}`, true); }
  } catch (e) { throw e instanceof BookingError ? e : new BookingError(/auth HTTP/.test(String((e as { internal?: string }).internal)) ? "Ekart did not accept your login. Reconnect it in Connections." : "Ekart could not be reached. Nothing was booked.", true); }
  const tax = Math.round((p.amount * p.gst * 100) / (100 + p.gst)) / 100, net = Math.round((p.amount - tax) * 100) / 100; const size = (n: number) => Math.max(1, Math.ceil(n));
  const json = { seller_name: sellerName, seller_address: `${from.addressLine}, ${from.city}, ${from.state} ${from.pincode}`, seller_gst_tin: gstin, consignee_gst_amount: 0, order_number: p.orderNo, invoice_number: p.orderNo, invoice_date: new Date(Date.now() + 19_800_000).toISOString().slice(0, 10), // date in India
    consignee_name: p.name, consignee_alternate_phone: phone, /* Ekart refuses the customer's own number here */ payment_mode: p.cod ? "COD" : "Prepaid", category_of_goods: p.product, products_desc: p.product, total_amount: p.amount, tax_value: tax, taxable_amount: net, commodity_value: String(net), cod_amount: p.cod ? p.amount : 0, quantity: p.qty, return_reason: "",
    weight: Number(grams(p)), length: size(p.l), width: size(p.b), height: size(p.h), service, drop_location: { name: p.name, address: p.address, city: p.city, state: p.state, country: "India", phone: Number(p.phone), pin: Number(p.pincode) }, pickup_location: { name: from.name }, return_location: { name: from.name } };
  let r: Response; try { r = await ekartCall(login, "PUT", `${EK}/create`, json, 20_000); } catch { throw new BookingError("Ekart did not answer in time.", false); }
  const b = await r.json().catch(() => null) as any; if (b?.status === true && b.tracking_id) return { awb: String(b.tracking_id), courier: "Ekart", label: null };
  if (r.status >= 500 || (r.ok && b?.status !== false)) throw new BookingError("Ekart sent an unclear answer.", false);
  throw new BookingError(`Ekart refused: ${say(b?.remark, b?.description, b?.message) || "no reason given"}`, true);
}
export async function cancelEkart(login: string, awb: string) { const r = await ekartCall(login, "DELETE", `${EK}/cancel?tracking_id=${encodeURIComponent(awb)}`, undefined, 20_000).catch(() => null); const b = await r?.json().catch(() => null); return r?.ok === true && (b?.data?.[0]?.status ?? b?.status) === true; }
// Ekart sends the PDF itself, not a link.
export async function ekartLabel(login: string, awb: string) { const r = await ekartCall(login, "POST", `${EK}/label?json_only=false`, { ids: [awb] }, 20_000).catch(() => null); const pdf = r?.ok ? Buffer.from(await r.arrayBuffer()) : null; return pdf?.subarray(0, 5).toString() === "%PDF-" ? pdf.toString("base64") : null; }
