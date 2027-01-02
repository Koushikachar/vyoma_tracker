import type { Order } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { audit } from "@/lib/seller/audit";
import { BookingError, type Booked, type Parcel as ToBook } from "@/lib/seller/booking";
import { costQuotes, holderOf, platformShippers, sellerQuotes, sharedOrderNo, sharedPickup, shipperFor, takes, type Label, type Shipper } from "@/lib/seller/couriers";
import { addOrders, OrderLimit, withRisk } from "@/lib/seller/intake";
import { kycApproved } from "@/lib/seller/kyc";
import { boxCount, type LiveShip } from "@/lib/seller/live-rates";
import { demoAwb, demoGuard } from "@/lib/seller/demo";
import { parcelOf } from "@/lib/seller/parcel";
import type { Plan } from "@/lib/seller/plans";
import { BOOKING, courierProblem, COURIERS, DEMO_PREFIX, ewayProblem, newTrackId, sizeProblem, type CourierCode } from "@/lib/seller/ship-rules";
import { getRules, istDay, post, releaseOrder, sellPaise, testMode } from "@/lib/seller/wallet";
import { rateLimit } from "@/lib/tracking/rate-limit";
import { track } from "@/lib/tracking/service";
// The life of one wallet parcel: price, book, finish an unclear booking, label, cancel. The seller's route and the admin's route both come here.
// Order of money: claim the order, take the money, book, save. Every path that does not book gives the money back; an unclear answer holds it until someone knows.
export class ShipError extends Error { constructor(message: string, public status = 400, public extra: object = {}) { super(message); } }
export type Seller = { id: string; name: string; brandName: string | null; plan: Plan };
export type ParcelInput = { pickupId: string; pincode: string; cod: boolean; amount: number; weightKg: number; l: number; b: number; h: number; boxes?: { n: number; l: number; b: number; h: number }[] };
export type BookInput = ParcelInput & Pick<ToBook, "orderNo" | "name" | "phone" | "address" | "city" | "state" | "product" | "qty" | "gst" | "invoiceNo" | "invoiceFile" | "eway" | "buyerGst"> & { price: number; carrier: CourierCode; service: string };
export const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`; export const OPEN = { carrierCode: BOOKING, awb: null };
// Tomorrow in India, or Monday when tomorrow is Sunday.
export const nextPickupDay = () => { const d = new Date(`${istDay()}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
async function prepare(sellerId: string, d: ParcelInput) {
  const from = await prisma.pickupLocation.findFirst({ where: { id: d.pickupId, merchantId: sellerId } }); if (!from) throw new ShipError("Pickup location not found.", 404); const bad = sizeProblem(d); if (bad) throw new ShipError(bad);
  const load: LiveShip = { origin: from.pincode, pincode: d.pincode, weightKg: d.weightKg, cod: d.cod, amount: d.amount, dims: { l: d.l, b: d.b, h: d.h }, boxes: d.boxes }; return { from, load };
}
// Delhivery allows 40 rate calls a minute per server; each check makes 2.
const slowDown = async (sellerId: string) => { if (!(await rateLimit(`live-rates:${sellerId}`, 12, 60_000)) || !(await rateLimit("live-rates:all", 18, 60_000))) throw new ShipError("Too many price checks. Please wait a minute.", 429); };
export async function quoteParcel(m: Seller, d: ParcelInput) { // read-only: nothing is booked
  const { load } = await prepare(m.id, d); const all = await platformShippers(); if (!all.some(s => takes(s, !!d.boxes))) throw new ShipError("No courier is available for this type of shipment right now.", 503); await slowDown(m.id); return sellerQuotes(all, load);
}
// Registers a pickup address the courier does not know yet, then books once more.
async function send(s: Shipper, x: ToBook, place: Parameters<Shipper["book"]>[1], service: string, sellerName: string) {
  try { return await s.book(x, place, service, sellerName); }
  catch (e) { if (!(s.registerPickup && e instanceof BookingError && e.sure && e.why === "pickup")) throw e;
    await s.registerPickup(place).catch(r => { if (!(r instanceof BookingError && r.why === "exists")) throw r; }); return s.book(x, place, service, sellerName); }
}
export async function bookParcel(m: Seller, d: BookInput) {
  const { from, load } = await prepare(m.id, d), cargo = !!d.boxes;
  if (d.orderNo.startsWith(DEMO_PREFIX)) return bookDemo(m, d);
  if (testMode()) throw new ShipError("Payments are still in PayU test mode, so real parcels cannot be booked yet.", 503); // pretend money must never buy a real shipment
  if (!(await kycApproved(m.id))) throw new ShipError("We need to approve your business details before you can book. Open Business details in the menu.", 403, { kyc: true }); // the parcel goes out on our courier account, and COD money comes to us first
  const bad = ewayProblem(d) ?? courierProblem(d.carrier, d); if (bad) throw new ShipError(bad);
  const s = shipperFor(await platformShippers(), d.carrier, cargo); if (!s) throw new ShipError("This courier is not available right now.");
  // Price it again on the server: the browser's number is only used to notice a change.
  await slowDown(m.id); const q = (await costQuotes([s], load)).find(x => x.eligible && x.service === d.service); if (!q) throw new ShipError("This courier can no longer take the parcel. Please check the prices again.");
  const costPaise = Math.round(q.cost * 100), chargePaise = sellPaise(q.cost, q.code, await getRules()); if (chargePaise > Math.round(d.price * 100)) throw new ShipError(`The price is now ${rupees(chargePaise)}. Please check the prices again.`, 409);

  const where = { merchantId_orderNo: { merchantId: m.id, orderNo: d.orderNo } }, fields = { customerName: d.name, phone: d.phone, pincode: d.pincode, paymentType: d.cod ? "COD" : "PREPAID", amount: d.amount, parcel: parcelOf({ ...d, ...(cargo ? { l: undefined, b: undefined, h: undefined } : {}) }) };
  let o = await prisma.order.findUnique({ where });
  if (!o) { try { await addOrders(m.id, m.plan, [{ orderNo: d.orderNo, ...fields }]); } catch (e) { if (e instanceof OrderLimit) throw new ShipError(e.message, 402); throw e; } o = (await prisma.order.findUnique({ where }))!; }
  if (o.awb) throw new ShipError("This order already has a tracking number."); if (o.returnOf) throw new ShipError("This is a return. Book it from Returns."); if (o.codStatus === "CANCELLED") throw new ShipError("The customer cancelled this COD order on WhatsApp.");
  const claimed = await prisma.order.updateMany({ where: { id: o.id, awb: null, status: "NEW", OR: [{ carrierCode: null }, { carrierCode: { not: BOOKING } }] }, data: { ...withRisk(fields), carrierCode: BOOKING, viaWallet: true, costPaise, chargePaise, bookTries: { increment: 1 }, bookJob: null, labelUrl: null, trackId: o.trackId ?? newTrackId() } }); // atomic: only one request can win
  if (!claimed.count) throw new ShipError("This order is already being booked, or an earlier booking still needs confirmation.", 409);
  const order = { id: o.id, merchantId: m.id, viaWallet: true }, unpaid = () => releaseOrder({ ...order, viaWallet: false }, OPEN, {}, ""); // nothing was taken, so nothing is given back
  const paid = await post(m.id, "SHIPMENT", -chargePaise, `ship:${o.id}:${Date.now()}`, { orderId: o.id, note: `${d.orderNo} with ${d.carrier}` }).catch(async e => { await unpaid(); throw e; });
  if (!paid.ok) { await unpaid(); throw new ShipError(`Your wallet does not have enough money. This booking costs ${rupees(chargePaise)}.`, 402, { low: true }); }

  const place = sharedPickup(from); let b: Booked;
  try { b = await send(s, { ...d, orderNo: sharedOrderNo(d.orderNo, o.id, o.bookTries + 1) }, place, d.service, m.brandName || m.name); }
  catch (e) { const known = e instanceof BookingError; if (!known) console.error("[ship]", (e as Error).message);
    if (known && e.sure) { await releaseOrder(order, OPEN, {}, "Booking refused"); if (e.why === "login") { console.error("[ship] platform courier login refused:", s.id); throw new ShipError("This courier is not available right now. Your money is back in the wallet.", 503); } throw new ShipError(e.message); }
    const job = known ? e.job : undefined; await audit(m.id, "shipment.unclear", "order", o.id, job ? `job:${job}` : d.carrier);
    if (job) { await prisma.order.updateMany({ where: { id: o.id, ...OPEN }, data: { bookJob: job } }).catch(x => console.error("[ship] job not saved", o!.id, job, (x as Error).message)); throw new ShipError("Delhivery accepted the booking and is preparing the LR number. Checking again…", 202, { waiting: true, id: o.id }); }
    throw new ShipError(`${known ? e.message : "Something went wrong."} We are checking this booking with the courier. Your ${rupees(chargePaise)} is held, and comes back if the parcel was not booked.`, 502, { unclear: true }); }
  const saved = await prisma.order.updateMany({ where: { id: o.id, ...OPEN }, data: { awb: b.awb, carrierCode: s.code, carrierName: b.courier, labelUrl: b.label } }).then(n => n.count, e => { console.error("[ship]", (e as Error).message); return 0; });
  if (!saved) { console.error("[ship] booked but not saved", o.id, b.awb); throw new ShipError(`Booked with tracking number ${b.awb}, but it could not be saved. Please note it down and contact support.`, 500, { unclear: true }); }
  await audit(m.id, "shipment.book", "order", o.id, `${d.carrier} ${b.awb}`); const day = nextPickupDay();
  const pickup = s.requestPickup && await s.requestPickup(place.name, day, d.boxes ? boxCount(d.boxes) : 1).then(() => day, e => e instanceof BookingError && e.why === "exists" ? day : undefined); // one request covers every parcel at that address
  const trackId = (await prisma.order.findUnique({ where: { id: o.id }, select: { trackId: true } }))?.trackId;
  return { id: o.id, ...b, trackId, charged: chargePaise / 100, pickup };
}
// Demo booking: shows the whole flow (VR number, tracking page, label step) without money or a real courier.
async function bookDemo(m: Seller, d: BookInput) {
  await demoGuard(m.id).catch(e => { throw new ShipError((e as Error).message, 403); });
  const o = await prisma.order.findUnique({ where: { merchantId_orderNo: { merchantId: m.id, orderNo: d.orderNo } } }); if (!o) throw new ShipError("Demo order not found. Load demo data again.", 404); if (o.awb) throw new ShipError("This order already has a tracking number.");
  const awb = demoAwb(), courier = `${COURIERS[d.carrier]} (demo)`, trackId = o.trackId ?? newTrackId();
  if (!(await prisma.order.updateMany({ where: { id: o.id, awb: null }, data: { awb, trackId, carrierCode: "vyoma_test", carrierName: courier, customerName: d.name, phone: d.phone, pincode: d.pincode, parcel: parcelOf(d) } })).count) throw new ShipError("This order was just changed. Please reload.", 409);
  await audit(m.id, "shipment.demo", "order", o.id, awb); return { id: o.id, awb, courier, label: null, trackId, charged: 0, demo: true };
}
const mine = async (sellerId: string, id: string) => { const o = await prisma.order.findFirst({ where: { id, merchantId: sellerId } }); if (!o) throw new ShipError("Order not found.", 404); return o; };
// Asks the courier again about a booking that was still running.
export async function recheckParcel(sellerId: string, id: string) {
  const o = await mine(sellerId, id); if (o.awb) return { state: "booked", awb: o.awb, courier: o.carrierName }; if (o.carrierCode !== BOOKING) return { state: "refused", message: "This order is not booked." };
  const job = o.bookJob, s = job ? (await platformShippers()).find(x => x.checkJob) : undefined; if (!job || !s) return { state: "manual" }; const open = { ...OPEN, bookJob: job }; // tied to this one job, so a late answer can never touch a newer booking of the same order
  try { const awb = await s.checkJob!(job); if (!awb) return { state: "waiting" };
    if ((await prisma.order.updateMany({ where: { id: o.id, ...open }, data: { awb, carrierCode: s.code, carrierName: COURIERS[s.code] } })).count) await audit(sellerId, "shipment.book", "order", o.id, `${s.code} ${awb}`); return { state: "booked", awb, courier: COURIERS[s.code] }; }
  catch (e) { if (!(e instanceof BookingError)) throw e; if (await releaseOrder(o, open, {}, "Booking refused")) await audit(sellerId, "shipment.settle", "order", o.id, "refused"); return { state: "refused", message: e.message }; }
}
async function booked(sellerId: string, id: string) {
  const o = await mine(sellerId, id); if (!o.viaWallet) throw new ShipError("This parcel was not booked here."); // a typed-in tracking number may belong to someone else on our courier account
  if (!o.awb || !o.carrierCode || !(o.carrierCode in COURIERS)) throw new ShipError("This order has no shipment yet.");
  const s = holderOf(await platformShippers(), o.carrierCode, o.awb); if (!s) throw new ShipError("This courier is not available right now. Please contact support."); return { o: o as Order & { awb: string; carrierCode: CourierCode }, s };
}
export async function parcelLabel(sellerId: string, id: string): Promise<Label> {
  const { o, s } = await booked(sellerId, id); const l = s.label ? await s.label(o.awb) : o.labelUrl ? { url: o.labelUrl } : null; if (!l) throw new ShipError("This label is not ready yet. Please try again in a minute, or contact support."); return l;
}
export async function cancelParcel(sellerId: string, id: string) {
  const { o, s } = await booked(sellerId, id); if (o.codPayoutId || (o.status !== "NEW" && o.status !== "IN_TRANSIT")) throw new ShipError("This shipment can no longer be cancelled.");
  // After pickup the platform pays the freight, so only a fresh "not collected yet" (or no scan at all) allows a refund.
  const now = await track(o.awb, s.code, { refresh: true, merchantId: sellerId }).catch(e => (e as { code?: string }).code === "SHIPMENT_NOT_FOUND" ? "none" as const : null);
  if (!now || (now !== "none" && now.meta.stale)) throw new ShipError("We could not check this parcel with the courier just now. Please try again in a few minutes.", 503);
  const gone = now !== "none" && /^(seller )?cancell?ed$/i.test(now.shipment.currentStatusRaw ?? "") && now.shipment.events.every(e => ["ORDER_CREATED", "EXCEPTION", "UNKNOWN"].includes(e.status)); // an earlier try reached the courier but was not saved here, and the parcel never moved
  if (now !== "none" && !gone && now.shipment.currentStatus !== "ORDER_CREATED") throw new ShipError("The courier already has this parcel, so it can no longer be cancelled.");
  if (!gone && !(await s.cancel(o.awb))) throw new ShipError("The courier did not confirm the cancellation yet. Please try again in a few minutes. If it still fails, the parcel may already be picked up.", 502);
  if (!(await releaseOrder(o, { awb: o.awb, codPayoutId: null }, { carrierName: null, status: "NEW", shippedAt: null }, `Cancelled ${o.awb}`))) throw new ShipError("This order was just changed. Please reload.", 409);
  if (o.returnOf) await prisma.order.delete({ where: { id: o.id } }); // a cancelled return must not turn into an order that can be booked forward
  await audit(sellerId, "shipment.cancel", "order", o.id, `${o.carrierCode} ${o.awb}`); return { refunded: (o.chargePaise ?? 0) / 100 };
}
// The admin looked in the courier's panel: it was booked (with this number), or it was not and the seller gets the money back.
export async function settleParcel(o: { id: string; merchantId: string; viaWallet: boolean }, found: { awb: string; carrier: CourierCode } | null) {
  const last = await prisma.walletTxn.findFirst({ where: { orderId: o.id, kind: "SHIPMENT" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  if (last && Date.now() - +last.createdAt < 5 * 60_000) throw new ShipError("This booking may still be running. Please wait 5 minutes.", 409); // a refund now could race a booking that succeeds
  const ok = found ? (await prisma.order.updateMany({ where: { id: o.id, ...OPEN }, data: { awb: found.awb, carrierCode: found.carrier, carrierName: COURIERS[found.carrier] } })).count : await releaseOrder(o, OPEN, {}, "Parcel was not booked"); if (!ok) throw new ShipError("This order is no longer waiting.", 409);
  await audit(o.merchantId, found ? "shipment.book" : "shipment.settle", "order", o.id, found ? `${found.carrier} ${found.awb}` : "not booked");
}
// Passes the customer's answer to a failed delivery on to the courier. Returns what was asked, for the case's history.
export async function reattemptParcel(sellerId: string, id: string, choice: string | null, note: string | null) {
  const { o, s } = await booked(sellerId, id); if (!s.reattempt) throw new ShipError(`${s.name}: please contact us and we will arrange the re-attempt.`); if (choice !== "REATTEMPT" && choice !== "UPDATE_ADDRESS") throw new ShipError("Wait until the customer asks for a re-attempt or sends a corrected address.");
  try { return await s.reattempt(o.awb, choice === "UPDATE_ADDRESS" ? note ?? "" : null); } catch (e) { if (e instanceof BookingError) throw new ShipError(e.message, e.sure ? 400 : 502); throw e; }
}
