import { boxCount, type Box } from "@/lib/seller/live-rates";
import { phone10 } from "@/lib/seller/ship-rules";
import { b2bCall, b2bLogin, isLrn } from "@/lib/carriers/delhivery/b2b";
import { ekartCall, ekartLogin } from "@/lib/carriers/ekart";
import { xbCall, xbLogin } from "@/lib/carriers/xpressbees";
// Books, cancels and prints labels on the platform's courier accounts; the seller pays from the wallet.
// Xpressbees and Ekart follow their official API docs. Delhivery follows its documented endpoints, cross-checked with two open-source clients.
// shortcut: no real parcel has been booked through this yet, book and cancel one per courier before relying on it.
export type Pickup = { name: string; contactName: string | null; phone: string | null; addressLine: string; city: string; state: string; pincode: string };
export type Parcel = { orderNo: string; name: string; phone: string; address: string; city: string; state: string; pincode: string; product: string; qty: number; amount: number; cod: boolean; weightKg: number; l: number; b: number; h: number; gst?: number; boxes?: Box[]; invoiceFile?: string; invoiceNo?: string; eway?: string; buyerGst?: string }; // gst = % included in the amount, needed by Ekart; boxes = B2B, where weightKg is the total; invoiceFile = base64 PDF, PNG or JPG
export type Booked = { awb: string; courier: string; label: string | null };
// sure = the courier clearly said no, so trying again is safe. Otherwise the parcel may exist and a retry could book (and bill) it twice.
// job = a Delhivery B2B booking that is still running. why = what our code should do about it; never read that from the message.
export class BookingError extends Error { constructor(message: string, public sure: boolean, public job?: string, public why?: "pickup" | "login" | "exists") { super(message); } }
export { phone10 };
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
  const data = { shipments: [{ name: clean(p.name), add: clean(p.address), pin: p.pincode, city: clean(p.city), state: clean(p.state), country: "India", phone: p.phone, order, payment_mode: mode === "R" ? "Pickup" : p.cod ? "COD" : "Prepaid", cod_amount: p.cod && mode !== "R" ? String(p.amount) : "0", total_amount: String(p.amount),
    products_desc: clean(p.product), quantity: String(p.qty), seller_inv: order, waybill: "", weight: grams(p), shipment_length: String(p.l), shipment_width: String(p.b), shipment_height: String(p.h), shipping_mode: mode === "E" ? "Express" : "Surface" }], pickup_location: { name: from.name } }; // for a return, pickup_location is where the parcel goes back to
  let r: Awaited<ReturnType<typeof dl>>; try { r = await dl(token, "/api/cmu/create.json", `format=json&data=${encodeURIComponent(JSON.stringify(data))}`, "application/x-www-form-urlencoded"); } catch { throw new BookingError("Delhivery did not answer in time.", false); }
  if (r.http === 401 || r.http === 403) throw new BookingError("Delhivery refused our login.", true, undefined, "login");
  const pkg = r.body?.packages?.[0]; if (/^success$/i.test(pkg?.status ?? "") && pkg.waybill) return { awb: String(pkg.waybill), courier: "Delhivery", label: null };
  const why = say(pkg?.remarks, r.body?.rmk); if (r.http >= 500 || (!/^fail/i.test(pkg?.status ?? "") && r.body?.success !== false)) throw new BookingError("Delhivery sent an unclear answer.", false);
  throw new BookingError(/warehouse/i.test(why) ? `Delhivery does not know the pickup location "${from.name}". Please try again in a few minutes.` : `Delhivery refused: ${why || "no reason given"}`, true, undefined, /warehouse/i.test(why) ? "pickup" : undefined);
}
export async function registerDelhiveryPickup(token: string, from: Pickup) {
  const phone = phone10(from.phone); if (!phone) throw new BookingError("Add a valid 10-digit phone to this pickup location first.", true);
  const add = clean(from.addressLine); const r = await dl(token, "/api/backend/clientwarehouse/create/", JSON.stringify({ name: from.name, registered_name: from.name, phone, address: add, city: from.city, pin: from.pincode, country: "India", return_address: add, return_city: from.city, return_state: from.state, return_pin: from.pincode, return_country: "India" })).catch(() => null);
  if (r?.body?.success === true) return; const why = say(r?.body?.error, r?.body?.message); throw new BookingError(/already|exist/i.test(why) ? "This pickup is already registered with Delhivery." : `Delhivery did not register the pickup${why ? `: ${why}` : "."}`, true, undefined, /already|exist/i.test(why) ? "exists" : undefined);
}
export async function bookXpressbees(email: string, password: string, p: Parcel, from: Pickup, courierId: string): Promise<Booked> {
  const phone = phone10(from.phone); if (!phone) throw new BookingError("Add a valid 10-digit phone to this pickup location first.", true);
  try { await xbLogin(email, password); } catch { throw new BookingError("Xpressbees refused our login.", true, undefined, "login"); } // nothing was sent yet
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
// Asks for another delivery attempt, with a corrected address or without (address = null). Delhivery works on it later, so "accepted" is all it says now.
export async function reattemptDelhivery(token: string, awb: string, address: string | null): Promise<string> {
  const add = (address ?? "").replace(/\s+/g, " ").trim(); if (address !== null && !add) throw new BookingError("The customer did not write the new address.", true); if (add.length > 60) throw new BookingError("The corrected address is longer than Delhivery's 60-character limit. Please contact us.", true);
  const item = address === null ? { waybill: awb, act: "RE-ATTEMPT" } : { waybill: awb, act: "EDIT_DETAILS", action_data: { add } }; const r = await dl(token, "/api/p/update", JSON.stringify({ data: [item] })).catch(() => null);
  if (!r || r.http >= 300) { console.error("[delhivery] NDR action failed", r?.http); throw new BookingError("Delhivery did not accept the request. The parcel may not be ready for a re-attempt yet.", false); } return `${item.act}${r.body?.request_id ? ` · ${r.body.request_id}` : ""}`;
}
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
  } catch (e) { throw e instanceof BookingError ? e : /auth HTTP/.test(String((e as { internal?: string }).internal)) ? new BookingError("Ekart refused our login.", true, undefined, "login") : new BookingError("Ekart could not be reached. Nothing was booked.", true); }
  const tax = Math.round((p.amount * p.gst * 100) / (100 + p.gst)) / 100, net = Math.round((p.amount - tax) * 100) / 100; const size = (n: number) => Math.max(1, Math.ceil(n));
  const n = p.boxes ? boxCount(p.boxes) : 1; if (n > 20) throw new BookingError("Ekart takes up to 20 boxes in one shipment.", true);
  const json = { seller_name: sellerName, seller_address: `${from.addressLine}, ${from.city}, ${from.state} ${from.pincode}`, seller_gst_tin: gstin, consignee_gst_amount: tax, order_number: p.orderNo, invoice_number: p.invoiceNo || p.orderNo, ...(p.eway ? { ewbn: p.eway } : {}), ...(p.buyerGst ? { consignee_gst_tin: p.buyerGst } : {}), invoice_date: new Date(Date.now() + 19_800_000).toISOString().slice(0, 10), // date in India
    consignee_name: p.name, consignee_alternate_phone: phone, /* Ekart refuses the customer's own number here */ payment_mode: p.cod ? "COD" : "Prepaid", category_of_goods: p.product, products_desc: p.product, total_amount: p.amount, tax_value: tax, taxable_amount: net, commodity_value: String(net), cod_amount: p.cod ? p.amount : 0, quantity: p.qty, return_reason: "",
    weight: Number(grams(p)), length: size(p.l), width: size(p.b), height: size(p.h), service, /* same fields as Ekart's own panel sends for several boxes */ ...(n > 1 ? { mps: true, length: undefined, width: undefined, height: undefined, total_package_count: n, packages: p.boxes!.map(b => ({ length: size(b.l), width: size(b.b), height: size(b.h), count: b.n, wbns: [] })), items: [{ product_name: p.product, description: p.product, quantity: p.qty, weight: Number(grams(p)), total_price: p.amount, total_tax: tax }] } : {}), drop_location: { name: p.name, address: p.address, city: p.city, state: p.state, country: "India", phone: Number(p.phone), pin: Number(p.pincode) }, pickup_location: { name: from.name }, return_location: { name: from.name } };
  let r: Response; try { r = await ekartCall(login, "PUT", `${EK}/create`, json, 20_000); } catch { throw new BookingError("Ekart did not answer in time.", false); }
  const b = await r.json().catch(() => null) as any; if (b?.status === true && b.tracking_id) return { awb: String(b.tracking_id), courier: "Ekart", label: null };
  if (r.status >= 500 || (r.ok && b?.status !== false)) throw new BookingError("Ekart sent an unclear answer.", false);
  throw new BookingError(`Ekart refused: ${say(b?.remark, b?.description, b?.message) || "no reason given"}`, true);
}
export async function cancelEkart(login: string, awb: string) { const r = await ekartCall(login, "DELETE", `${EK}/cancel?tracking_id=${encodeURIComponent(awb)}`, undefined, 20_000).catch(() => null); const b = await r?.json().catch(() => null); return r?.ok === true && (b?.data?.[0]?.status ?? b?.status) === true; }
// Ekart sends the PDF itself, not a link.
export async function ekartLabel(login: string, awb: string) { const r = await ekartCall(login, "POST", `${EK}/label?json_only=false`, { ids: [awb] }, 20_000).catch(() => null); const pdf = r?.ok ? Buffer.from(await r.arrayBuffer()) : null; return pdf?.subarray(0, 5).toString() === "%PDF-" ? pdf.toString("base64") : null; }
// Delhivery B2B books in the background: POST /manifest gives a job id, GET /manifest gives the LR number.
// shortcut: the finished job's exact shape is not in the docs, so the LR is searched for by name; an answer we cannot read is treated as unclear, never as failed.
const findLr = (x: any): string | null => { if (!x || typeof x !== "object") return null; for (const k of ["lrnum", "lrn", "lr_number"]) if (isLrn(String(x[k]))) return String(x[k]); for (const v of Object.values(x)) { const f = findLr(v); if (f) return f; } return null; };
const failed = (x: any): boolean => !!x && typeof x === "object" && ((x.success === false) || /^(fail|error)/i.test(String(x.status ?? x.type ?? "")) || Object.values(x).some(failed));
const reasons = (x: any): string[] => !x || typeof x !== "object" ? [] : Object.entries(x).flatMap(([k, v]) => typeof v === "string" && /^(reason|message|value|error|remark)/i.test(k) ? [v] : reasons(v));
const refusedB2b = (why: string, pickup: string) => new BookingError(/warehouse|pickup.?location|facility/i.test(why) ? `Delhivery B2B does not know the pickup location "${pickup}". Please try again in a few minutes.` : `Delhivery refused: ${why || "no reason given"}`, true, undefined, /warehouse|pickup.?location|facility/i.test(why) ? "pickup" : undefined);
// One look at a running booking: the LR number, null while it is still running (or unreadable), or a clear refusal.
export async function checkB2bJob(cred: string, job: string, pickup = "you chose"): Promise<string | null> {
  const s = await b2bCall(cred, "GET", `/manifest?job_id=${encodeURIComponent(job)}`, undefined, 6000).catch(() => null); if (s?.http !== 200) return null;
  const lr = findLr(s.body), bad = failed(s.body?.data); if (bad && !lr) throw refusedB2b(say(reasons(s.body.data)), pickup); return bad ? null : lr;
}
export async function bookDelhiveryB2b(cred: string, p: Parcel, from: Pickup, waitMs = 3000): Promise<Booked> {
  try { await b2bLogin(cred); } catch { throw new BookingError("Delhivery B2B refused our login, or could not be reached. Nothing was booked.", true, undefined, "login"); }
  const form = new FormData(); const put = (k: string, v: unknown) => form.set(k, typeof v === "string" ? v : JSON.stringify(v)); const order = clean(p.orderNo), boxes = p.boxes?.length ? p.boxes : [{ n: 1, l: p.l, b: p.b, h: p.h }];
  const file = p.invoiceFile ? Buffer.from(p.invoiceFile, "base64") : null; const type = !file ? null : file.subarray(0, 5).toString() === "%PDF-" ? ["application/pdf", "pdf"] : file.subarray(0, 4).toString("hex") === "89504e47" ? ["image/png", "png"] : file.subarray(0, 3).toString("hex") === "ffd8ff" ? ["image/jpeg", "jpg"] : null;
  if (file && !type) throw new BookingError("The invoice must be a PDF, PNG or JPG file.", true);
  put("pickup_location_name", from.name); put("payment_mode", p.cod ? "cod" : "prepaid"); if (p.cod) put("cod_amount", String(p.amount)); put("weight", grams(p)); put("enable_paperless_movement", file ? "True" : "False"); // without a file the paper invoice travels with the boxes
  if (file) { put("doc_data", [{ doc_type: "INVOICE_COPY", doc_meta: { invoice_num: [p.invoiceNo || order] } }]); form.set("doc_file", new Blob([new Uint8Array(file)], { type: type![0] }), `invoice.${type![1]}`); }
  put("dropoff_location", { consignee_name: clean(p.name), address: clean(p.address), city: clean(p.city), state: clean(p.state), zip: p.pincode, phone: p.phone, email: "" });
  put("shipment_details", [{ order_id: order, box_count: boxCount(boxes), description: clean(p.product), weight: Number(grams(p)), waybills: [], master: false }]); put("dimensions", boxes.map(b => ({ box_count: b.n, length: b.l, width: b.b, height: b.h })));
  put("invoices", [{ ewaybill: p.eway ?? "", inv_num: p.invoiceNo || order, inv_amt: p.amount, inv_qr_code: "" }]);
  let r: Awaited<ReturnType<typeof b2bCall>>; try { r = await b2bCall(cred, "POST", "/manifest", form, 20_000); } catch { throw new BookingError("Delhivery did not answer in time.", false); }
  if (r.http >= 400 && r.http < 500) throw refusedB2b(say(r.body?.error?.message, r.body?.message), from.name);
  const job = r.body?.data?.job_id ?? r.body?.job_id ?? r.body?.request_id; if (r.http >= 300 || r.body?.success === false || typeof job !== "string") throw new BookingError("Delhivery sent an unclear answer.", false);
  const end = Date.now() + 28_000; for (let i = 0; i < 8 && Date.now() < end; i++) { await new Promise(ok => setTimeout(ok, waitMs)); const lr = await checkB2bJob(cred, job, from.name); if (lr) return { awb: lr, courier: "Delhivery", label: null }; }
  throw new BookingError("Delhivery accepted the booking but has not given the LR number yet.", false, job);
}
export async function registerB2bPickup(cred: string, from: Pickup) {
  const phone = phone10(from.phone); if (!phone) throw new BookingError("Add a valid 10-digit phone to this pickup location first.", true);
  const r = await b2bCall(cred, "POST", "/client-warehouse/create/", { name: from.name, pin_code: from.pincode, city: from.city, state: from.state, country: "India", address_details: { address: from.addressLine, contact_person: from.contactName || from.name, phone_number: phone }, same_as_fwd_add: true }, 20_000).catch(() => null);
  if (r && r.http < 300 && r.body?.success !== false) return; const why = say(reasons(r?.body)); throw new BookingError(/already|exist/i.test(why) ? "This pickup is already registered with Delhivery B2B." : `Delhivery did not register the pickup${why ? `: ${why}` : "."}`, true, undefined, /already|exist/i.test(why) ? "exists" : undefined);
}
export async function cancelDelhiveryB2b(cred: string, lr: string) { const r = await b2bCall(cred, "DELETE", `/lrn/cancel/${encodeURIComponent(lr)}`, undefined, 20_000).catch(() => null); return r?.http === 200 && r.body?.success === true; }
// One PNG per box plus one for the documents. The links are on Delhivery's own API host.
export async function b2bLabels(cred: string, lr: string): Promise<string[] | null> {
  try { const urls = (await b2bCall(cred, "GET", `/label/get_urls/a4/${encodeURIComponent(lr)}`)).body?.data; if (!Array.isArray(urls) || !urls.length || urls.length > 40) return null; // 40 labels is about 3 MB, near the hosting reply limit
    const img = await Promise.all(urls.map(async (u: string) => { const x = new URL(u); if (x.origin !== "https://ltl-clients-api.delhivery.com") return null; const b = await b2bCall(cred, "GET", x.pathname + x.search, undefined, 20_000); const s = String(typeof b.body?.data === "string" ? b.body.data : "").replace(/^data:image\/png;base64,/, ""); return s.startsWith("iVBOR") ? s : null; }));
    return img.every(x => x) ? img as string[] : null; } catch { return null; }
}
// One Delhivery pickup covers every parcel at that address; Delhivery allows one open request per address per day, at most 7 days ahead.
export async function requestPickup(b2b: boolean, cred: string, warehouse: string, date: string, time: string, count: number) {
  const r = b2b ? await b2bCall(cred, "POST", "/pickup_requests", { client_warehouse: warehouse, pickup_date: date, start_time: `${time}:00`, expected_package_count: count }, 20_000).catch(() => null)
    : await dl(cred, "/fm/request/new/", JSON.stringify({ pickup_location: warehouse, pickup_date: date, pickup_time: `${time}:00`, expected_package_count: count })).catch(() => null);
  if (!r) throw new BookingError("Delhivery did not answer. Check your pickups in Delhivery One before trying again.", false);
  if (r.http < 300 && r.body && r.body.success !== false && !r.body.error) return; const why = say(reasons(r.body));
  throw new BookingError(/already/i.test(why) ? "A Delhivery pickup is already booked for this address. One pickup covers all your parcels there." : /warehouse|location/i.test(why) ? `Delhivery does not know the pickup location "${warehouse}". Please try again in a few minutes.` : `Delhivery did not accept the pickup${why ? `: ${why}` : "."}`, true, undefined, /already/i.test(why) ? "exists" : undefined);
}
