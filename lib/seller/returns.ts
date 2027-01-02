import { prisma } from "@/lib/db/prisma";
import { audit } from "@/lib/seller/audit";
import { BookingError, type Booked } from "@/lib/seller/booking";
import { platformShippers, sharedOrderNo, sharedPickup } from "@/lib/seller/couriers";
import { kycApproved } from "@/lib/seller/kyc";
import { parcelOf } from "@/lib/seller/parcel";
import { BOOKING, DEMO_PREFIX, newTrackId } from "@/lib/seller/ship-rules";
import { demoAwb, demoGuard } from "@/lib/seller/demo";
import { OPEN, rupees, ShipError, type Seller } from "@/lib/seller/shipment";
import { getRules, post, releaseOrder, sellPaise, testMode } from "@/lib/seller/wallet";
import { rateLimit } from "@/lib/tracking/rate-limit";
// Returns (reverse pickups): the courier collects a delivered parcel from the customer and brings it back to the seller's pickup address.
// A return is its own order (returnOf = the delivered order), paid from the wallet like any booking: claim, take the money, book, save.
// Only Delhivery offers reverse pickups on our accounts today.
async function prepare(m: Seller, id: string) {
  const o = await prisma.order.findFirst({ where: { id, merchantId: m.id } }); if (!o) throw new ShipError("Order not found.", 404);
  if (o.returnOf) throw new ShipError("This is already a return."); if (o.status !== "DELIVERED") throw new ShipError("Only delivered orders can be returned.");
  if (await prisma.order.findFirst({ where: { returnOf: o.id, OR: [{ awb: { not: null } }, { carrierCode: BOOKING }] }, select: { id: true } })) throw new ShipError("A return pickup is already booked for this order.", 409);
  const p = parcelOf(o.parcel) ?? {}; if (!o.phone || !o.pincode || !p.address || !p.city || !p.state) throw new ShipError("This order has no full customer address saved, so the courier cannot collect it.");
  const to = await prisma.pickupLocation.findFirst({ where: { merchantId: m.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] }); if (!to) throw new ShipError("Add a pickup address first (Team and pickup). Returns come back there.");
  if (o.orderNo.startsWith(DEMO_PREFIX)) await demoGuard(m.id).catch(e => { throw new ShipError((e as Error).message, 403); });
  if (o.orderNo.startsWith(DEMO_PREFIX)) return { o, p: { ...p, address: p.address, city: p.city, state: p.state }, to, s: null, kg: p.weightKg ?? 0.5, costPaise: 7000, chargePaise: 8500 }; // example price: no courier is asked
  const s = (await platformShippers()).find(x => x.bookReturn && x.returnQuote); if (!s) throw new ShipError("Return pickups are not available right now.", 503);
  const kg = Math.max(p.weightKg ?? 0.5, p.l && p.b && p.h ? (p.l * p.b * p.h) / 5000 : 0), grams = Math.ceil(kg * 1000);
  const q = await s.returnQuote!(o.pincode, to.pincode, grams); if ("reason" in q) throw new ShipError(q.reason);
  return { o, p: { ...p, address: p.address, city: p.city, state: p.state }, to, s, kg, costPaise: Math.round(q.cost * 100), chargePaise: sellPaise(q.cost, s.code, await getRules()) };
}
const slowDown = async (id: string) => { if (!(await rateLimit(`returns:${id}`, 12, 60_000))) throw new ShipError("Too many requests. Please wait a minute.", 429); };
export async function quoteReturn(m: Seller, id: string) { await slowDown(m.id); const { to, chargePaise } = await prepare(m, id); return { price: chargePaise / 100, to: `${to.city} ${to.pincode}` }; }
export async function bookReturn(m: Seller, id: string, price: number) {
  const demo = await prisma.order.findFirst({ where: { id, merchantId: m.id, orderNo: { startsWith: DEMO_PREFIX } }, select: { id: true } });
  if (demo) { await demoGuard(m.id).catch(e => { throw new ShipError((e as Error).message, 403); }); const { o } = await prepare(m, id); const r = await prisma.order.create({ data: { merchantId: m.id, orderNo: `${o.orderNo}-R`, customerName: o.customerName, phone: o.phone, pincode: o.pincode, amount: o.amount, parcel: o.parcel ?? undefined, returnOf: o.id, awb: demoAwb("ORDER"), carrierCode: "vyoma_test", carrierName: "Delhivery (demo)", trackId: newTrackId() } })
      .catch(e => { if ((e as { code?: string }).code === "P2002") throw new ShipError("A demo return for this order already exists.", 409); throw e; });
    return { id: r.id, awb: r.awb!, trackId: r.trackId, courier: r.carrierName!, charged: 0, demo: true }; }
  if (testMode()) throw new ShipError("Payments are still in PayU test mode, so real pickups cannot be booked yet.", 503);
  if (!(await kycApproved(m.id))) throw new ShipError("We need to approve your business details before you can book. Open Business details in the menu.", 403, { kyc: true });
  await slowDown(m.id); const { o, p, to, s: maybe, kg, costPaise, chargePaise } = await prepare(m, id); const s = maybe!;
  if (chargePaise > Math.round(price * 100)) throw new ShipError(`The price is now ${rupees(chargePaise)}. Please check again.`, 409);
  const n = await prisma.order.count({ where: { returnOf: o.id } });
  const r = await prisma.order.create({ data: { merchantId: m.id, orderNo: `${o.orderNo}-R${n + 1}`.slice(0, 60), customerName: o.customerName, phone: o.phone, pincode: o.pincode, paymentType: "PREPAID", amount: o.amount, parcel: o.parcel ?? undefined, returnOf: o.id, viaWallet: true, carrierCode: BOOKING, costPaise, chargePaise, bookTries: 1, trackId: newTrackId() } })
    .catch(e => { if ((e as { code?: string }).code === "P2002") throw new ShipError("A return for this order is already being booked.", 409); throw e; });
  const gone = () => prisma.order.delete({ where: { id: r.id } }).catch(() => {}); // a return that was never booked leaves nothing behind
  const paid = await post(m.id, "SHIPMENT", -chargePaise, `ship:${r.id}:${Date.now()}`, { orderId: r.id, note: `Return of ${o.orderNo}` }).catch(async e => { await gone(); throw e; });
  if (!paid.ok) { await gone(); throw new ShipError(`Your wallet does not have enough money. This return costs ${rupees(chargePaise)}.`, 402, { low: true }); }
  const place = sharedPickup(to), parcel = { orderNo: sharedOrderNo(r.orderNo, r.id, 1), name: o.customerName ?? "Customer", phone: o.phone!, address: p.address, city: p.city, state: p.state, pincode: o.pincode!, product: p.product ?? "Return", qty: p.qty ?? 1, amount: Number(o.amount), cod: false, weightKg: kg, l: p.l ?? 10, b: p.b ?? 10, h: p.h ?? 10 };
  let b: Booked;
  try { try { b = await s.bookReturn!(parcel, place); } catch (e) { if (!(s.registerPickup && e instanceof BookingError && e.sure && e.why === "pickup")) throw e; await s.registerPickup(place).catch(x => { if (!(x instanceof BookingError && x.why === "exists")) throw x; }); b = await s.bookReturn!(parcel, place); } }
  catch (e) { const known = e instanceof BookingError; if (!known) console.error("[returns]", (e as Error).message);
    if (known && e.sure) { if (await releaseOrder(r, OPEN, {}, "Return refused")) await gone(); throw new ShipError(e.message); }
    await audit(m.id, "shipment.unclear", "order", r.id, "return"); throw new ShipError(`${known ? e.message : "Something went wrong."} We are checking this return with the courier. Your ${rupees(chargePaise)} is held, and comes back if it was not booked.`, 502, { unclear: true }); }
  const saved = await prisma.order.updateMany({ where: { id: r.id, ...OPEN }, data: { awb: b.awb, carrierCode: s.code, carrierName: b.courier } }).then(x => x.count, e => { console.error("[returns]", (e as Error).message); return 0; });
  if (!saved) { console.error("[returns] booked but not saved", r.id, b.awb); throw new ShipError(`Booked with tracking number ${b.awb}, but it could not be saved. Please note it down and contact support.`, 500, { unclear: true }); }
  await audit(m.id, "shipment.return", "order", r.id, `${s.code} ${b.awb}`); return { id: r.id, awb: b.awb, trackId: r.trackId, courier: b.courier, charged: chargePaise / 100 };
}
