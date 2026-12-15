import { sameOrigin } from "@/lib/http/request";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getMerchant } from "@/lib/seller/auth";
import { audit } from "@/lib/seller/audit";
import { canDo } from "@/lib/seller/roles";
import { getPlans } from "@/lib/seller/plans-db";
import { assessRisk } from "@/lib/seller/risk";
import { DEMO_PREFIX } from "@/lib/seller/demo";
import { rateLimit } from "@/lib/tracking/rate-limit";
import { trackingIdSchema } from "@/lib/tracking/service";
import { decrypt } from "@/lib/encryption/aes";
import { isLrn } from "@/lib/carriers/delhivery/b2b";
import { B2B_KINDS, COURIER_KINDS, allQuotes, boxCount } from "@/lib/seller/live-rates";
import { BookingError, b2bLabels, bookDelhivery, bookDelhiveryB2b, bookEkart, bookXpressbees, checkB2bJob, requestPickup, cancelDelhivery, cancelDelhiveryB2b, cancelEkart, cancelXpressbees, delhiveryLabel, ekartLabel, phone10, registerB2bPickup, registerDelhiveryPickup, type Booked } from "@/lib/seller/booking";
export const maxDuration = 60; // couriers can take 20 seconds to book
const t = (max: number, min = 1) => z.string().trim().min(min).max(max); const num = (max: number, min: number) => z.number().finite().min(min).max(max);
const id = z.string().min(5).max(40), pincode = z.string().regex(/^[1-9]\d{5}$/), carrier = z.enum(["delhivery", "xpressbees", "ekart"]);
const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const parcel = { pickupId: id, pincode, cod: z.boolean(), amount: num(10_000_000, 1), weightKg: num(10_000, 0.01), boxes: z.array(z.object({ n: z.number().int().min(1).max(999), l: num(300, 1), b: num(300, 1), h: num(300, 1) })).min(1).max(10).optional(), // boxes present = B2B
  l: num(300, 1), b: num(300, 1), h: num(300, 1) };
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("quote"), ...parcel }),
  z.object({ action: z.literal("book"), ...parcel, carrier, service: t(20), orderNo: t(40), name: t(60, 2), phone: z.string().transform(phone10).pipe(z.string()), address: t(200, 10), city: t(60, 2), state: t(60, 2), product: t(120, 2), qty: z.number().int().min(1).max(1000), gst: num(40, 0).optional(), invoiceNo: t(40).optional(), invoiceFile: z.string().max(4_100_000).regex(/^[A-Za-z0-9+/]+={0,2}$/).optional(), // base64, up to 3 MB: hosts limit one request to about 4.5 MB
    eway: z.string().trim().regex(/^\d{12}$/).optional(), buyerGst: z.string().trim().toUpperCase().regex(GSTIN).optional() }),
  z.object({ action: z.literal("cancel"), id }), z.object({ action: z.literal("label"), id }), z.object({ action: z.literal("register-pickup"), pickupId: id, b2b: z.boolean().optional() }),
  z.object({ action: z.literal("recheck"), id }), z.object({ action: z.literal("pickup"), pickupId: id, b2b: z.boolean(), date: z.string().regex(/^\d{4}-\d\d-\d\d$/), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), count: z.number().int().min(1).max(9999) }),
  z.object({ action: z.literal("settle"), id, awb: trackingIdSchema.optional(), carrier: carrier.optional() }), // after an unclear answer the seller checks the courier panel: either the AWB exists, or nothing was booked
]);
const CLAIM = "booking"; // carrierCode while a booking is running or unconfirmed: it blocks a second, paid booking of the same order
const out = (x: object = {}) => NextResponse.json({ success: true, ...x });
const fail = (message: string, status = 400) => NextResponse.json({ success: false, error: { message } }, { status });
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return new NextResponse(null, { status: 403 }); // CSRF defence in depth (cookies are also SameSite=Lax)
  const m = await getMerchant(); if (!m) return fail("Please sign in.", 401); if (!m.verified) return fail("Please verify your email first.", 403);
  if (!canDo(m.role, "orders.write")) return fail("Your role does not allow this.", 403); if (m.plan !== "SCALE") return fail("Booking couriers is part of the Scale plan.", 402);
  const p = body.safeParse(await req.json().catch(() => null)); if (!p.success) return fail(`Please check: ${[...new Set(p.error.issues.map(i => String(i.path[0] ?? "details")))].join(", ")}.`); const d = p.data;
  if (!(await rateLimit(`ship:${m.id}`, 30, 60_000))) return fail("Too many requests. Please wait a minute.", 429);
  const conns = await prisma.connection.findMany({ where: { merchantId: m.id, kind: { in: [...COURIER_KINDS, ...B2B_KINDS] } } });
  const dlc = conns.find(c => c.kind === "DELHIVERY"), xbc = conns.find(c => c.kind === "XPRESSBEES" && c.encSecret), b2bc = conns.find(c => c.kind === "DELHIVERY_B2B"), ekc = conns.find(c => c.kind === "EKART" && c.encSecret); const linked = { delhivery: dlc, xpressbees: xbc, ekart: ekc };
  const token = () => decrypt(dlc!.encKey), ek = () => decrypt(ekc!.encKey), b2b = () => decrypt(b2bc!.encKey); const xb = (): [string, string] => [decrypt(xbc!.encKey), decrypt(xbc!.encSecret!)];

  if (d.action === "cancel" || d.action === "label" || d.action === "settle" || d.action === "recheck") {
    const o = await prisma.order.findFirst({ where: { id: d.id, merchantId: m.id } }); if (!o) return fail("Order not found.", 404);
    if (d.action === "recheck") { // asks Delhivery B2B again about a booking that was still running
      if (o.awb) return out({ state: "booked", awb: o.awb, courier: o.carrierName }); if (o.carrierCode !== CLAIM) return out({ state: "refused", message: "This order is not booked." });
      const last = await prisma.sellerAudit.findFirst({ where: { merchantId: m.id, entityId: o.id, action: { startsWith: "shipment." } }, orderBy: { createdAt: "desc" } }); const job = last?.action === "shipment.unclear" ? /^job:(.+)$/.exec(last.detail ?? "")?.[1] : undefined; if (!job || !b2bc) return out({ state: "manual" }); // the newest entry only, so an old job can never answer for a new booking
      const where = { id: o.id, carrierCode: CLAIM, awb: null };
      try { const awb = await checkB2bJob(b2b(), job); if (!awb) return out({ state: "waiting" }); if ((await prisma.order.updateMany({ where, data: { awb, carrierCode: "delhivery", carrierName: "Delhivery" } })).count) await audit(m.id, "shipment.book", "order", o.id, `delhivery ${awb}`); return out({ state: "booked", awb, courier: "Delhivery" }); }
      catch (e) { if ((await prisma.order.updateMany({ where, data: { carrierCode: null } })).count) await audit(m.id, "shipment.settle", "order", o.id, "refused"); return out({ state: "refused", message: (e as Error).message }); }
    }
    if (d.action === "settle") {
      if (o.carrierCode !== CLAIM || o.awb) return fail("This order is not waiting for confirmation."); if (d.awb && !d.carrier) return fail("Choose the courier.");
      const n = await prisma.order.updateMany({ where: { id: o.id, carrierCode: CLAIM, awb: null }, data: d.awb ? { awb: d.awb, carrierCode: d.carrier } : { carrierCode: null } }); if (!n.count) return fail("This order was just changed. Please reload."); await audit(m.id, "shipment.settle", "order", o.id, d.awb ?? "not booked"); return out();
    }
    const code = carrier.safeParse(o.carrierCode).data; if (!o.awb || !code) return fail("This order has no Delhivery, Xpressbees or Ekart shipment.");
    const lr = code === "delhivery" && isLrn(o.awb); // a 9-digit LR number = booked on the B2B account
    if (lr ? !b2bc : !linked[code]) return fail("Connect this courier in Connections first.");
    if (d.action === "label") { if (lr) { const images = await b2bLabels(b2b(), o.awb); return images ? out({ images }) : fail("Print this label from Delhivery One (B2B)."); }
      const url = code === "delhivery" ? await delhiveryLabel(token(), o.awb) : null, pdf = code === "ekart" ? await ekartLabel(ek(), o.awb) : null; return url ? out({ url }) : pdf ? out({ pdf }) : fail("Print this label from your courier panel."); }
    if (o.status !== "NEW" && o.status !== "IN_TRANSIT") return fail("This shipment can no longer be cancelled.");
    if (!(lr ? await cancelDelhiveryB2b(b2b(), o.awb) : code === "delhivery" ? await cancelDelhivery(token(), o.awb) : code === "ekart" ? await cancelEkart(ek(), o.awb) : await cancelXpressbees(...xb(), o.awb))) return fail("The courier did not confirm the cancellation. It may already be picked up. Check your courier panel.", 502);
    await prisma.order.updateMany({ where: { id: o.id, awb: o.awb }, data: { awb: null, carrierCode: null, carrierName: null, status: "NEW", shippedAt: null } }); await audit(m.id, "shipment.cancel", "order", o.id, `${o.carrierCode} ${o.awb}`); return out();
  }
  const from = await prisma.pickupLocation.findFirst({ where: { id: d.pickupId, merchantId: m.id } }); if (!from) return fail("Pickup location not found.", 404);
  if (d.action === "pickup") {
    if (d.b2b ? !b2bc : !dlc) return fail("Connect Delhivery in Connections first."); const ist = (days: number) => new Date(Date.now() + 19_800_000 + days * 864e5).toISOString().slice(0, 10); if (d.date < ist(0) || d.date > ist(7)) return fail("Choose a pickup date within the next 7 days.");
    try { await requestPickup(d.b2b, d.b2b ? b2b() : token(), from.name, d.date, d.time, d.count); await audit(m.id, "pickup.request", "pickup", from.id, `${d.date} ${d.time}`); return out(); } catch (e) { return fail((e as Error).message); }
  }
  if (d.action === "register-pickup") { if (d.b2b ? !b2bc : !dlc) return fail("Connect Delhivery in Connections first."); try { if (d.b2b) await registerB2bPickup(b2b(), from); else await registerDelhiveryPickup(token(), from); await audit(m.id, "pickup.register", "pickup", from.id, d.b2b ? "DELHIVERY_B2B" : "DELHIVERY"); return out(); } catch (e) { return fail((e as Error).message); } }
  if (!d.boxes && d.weightKg > 100) return fail("B2C parcels can be up to 100 kg. Switch to B2B for heavier shipments.");
  if (d.boxes && boxCount(d.boxes) > 999) return fail("One shipment can have up to 999 boxes.");
  if (d.action === "quote") { // read-only: nothing is booked
    if (!conns.some(c => (d.boxes ? B2B_KINDS : COURIER_KINDS).includes(c.kind))) return fail(`Connect ${d.boxes ? "Delhivery B2B or Ekart" : "Delhivery, Xpressbees or Ekart"} in Connections first.`);
    if (!(await rateLimit(`live-rates:${m.id}`, 10, 60_000)) || !(await rateLimit("live-rates:all", 13, 60_000))) return fail("Too many price checks. Please wait a minute.", 429); // same limits as Courier choice: Delhivery allows 40 rate calls a minute per server
    const s = { origin: from.pincode, pincode: d.pincode, weightKg: d.weightKg, cod: d.cod, amount: d.amount, dims: { l: d.l, b: d.b, h: d.h }, boxes: d.boxes };
    return out({ quotes: await allQuotes(conns, s) });
  }
  const cargo = !!d.boxes && d.carrier === "delhivery"; if (d.boxes && d.carrier === "xpressbees") return fail("Xpressbees is for B2C parcels only.");
  if (cargo ? !b2bc : !linked[d.carrier]) return fail("Connect this courier in Connections first.");
  if (d.orderNo.startsWith(DEMO_PREFIX)) return fail("Demo orders cannot be booked with a real courier.");
  if (d.amount > 50_000 && !(d.boxes && d.eway)) return fail(d.boxes ? "Goods above ₹50,000 need an e-way bill. Enter its 12-digit number." : "Orders above ₹50,000 need an e-way bill. Book them as B2B, or in your courier's panel.");
  if (d.carrier === "ekart" && d.gst === undefined) return fail("Enter the GST % of this product. Ekart needs it."); if (d.carrier === "ekart" && d.cod && d.amount > 49_999) return fail("Ekart takes COD up to ₹49,999.");
  const where = { merchantId_orderNo: { merchantId: m.id, orderNo: d.orderNo } }; const fields = { customerName: d.name, phone: d.phone, pincode: d.pincode, paymentType: d.cod ? "COD" : "PREPAID", amount: d.amount }; const risk = assessRisk(fields);
  let o = await prisma.order.findUnique({ where });
  if (!o) { const plans = await getPlans(); if (await prisma.order.count({ where: { merchantId: m.id } }) >= plans[m.plan].orders) return fail("Your plan's order limit is reached.", 402);
    await prisma.order.createMany({ skipDuplicates: true, data: [{ merchantId: m.id, orderNo: d.orderNo, ...fields, riskLevel: risk.level, riskReasons: risk.reasons }] }); o = (await prisma.order.findUnique({ where }))!; }
  if (o.awb) return fail("This order already has a tracking number."); if (o.codStatus === "CANCELLED") return fail("The customer cancelled this COD order on WhatsApp.");
  const claimed = await prisma.order.updateMany({ where: { id: o.id, awb: null, status: "NEW", OR: [{ carrierCode: null }, { carrierCode: { not: CLAIM } }] }, data: { ...fields, riskLevel: risk.level, riskReasons: risk.reasons, carrierCode: CLAIM } }); // atomic: only one request can win
  if (!claimed.count) return fail("This order is already being booked, or an earlier booking still needs your confirmation.", 409);
  const before = await prisma.sellerAudit.count({ where: { merchantId: m.id, action: "shipment.book", entityId: o.id } }); // couriers refuse a repeated order number, so a rebooking after a cancellation gets a suffix
  const x = { ...d, orderNo: before ? `${d.orderNo}-${before + 1}` : d.orderNo }; let b: Booked;
  try { b = cargo ? await bookDelhiveryB2b(b2b(), x, from) : d.carrier === "delhivery" ? await bookDelhivery(token(), x, from, d.service) : d.carrier === "ekart" ? await bookEkart(ek(), decrypt(ekc!.encSecret!), m.brandName || m.name, { ...x, gst: d.gst! }, from, d.service) : await bookXpressbees(...xb(), x, from, d.service); }
  catch (e) { const sure = e instanceof BookingError && e.sure; if (!(e instanceof BookingError)) console.error("[ship]", (e as Error).message);
    if (sure) { await prisma.order.update({ where: { id: o.id }, data: { carrierCode: null } }); return fail((e as Error).message); }
    const job = e instanceof BookingError ? e.job : undefined; await audit(m.id, "shipment.unclear", "order", o.id, job ? `job:${job}` : d.carrier); if (job) return NextResponse.json({ success: false, waiting: true, id: o.id, error: { message: "Delhivery accepted the booking and is preparing the LR number. Checking again…" } }, { status: 202 });
    return NextResponse.json({ success: false, unclear: true, error: { message: `${e instanceof BookingError ? e.message : "Something went wrong."} The parcel may or may not be booked. Check your courier panel for order ${x.orderNo}, then confirm it below.` } }, { status: 502 }); }
  try { await prisma.order.update({ where: { id: o.id }, data: { awb: b.awb, carrierCode: d.carrier, carrierName: b.courier } }); }
  catch (e) { console.error("[ship] booked but not saved", (e as Error).message); return NextResponse.json({ success: false, unclear: true, error: { message: `Booked with tracking number ${b.awb}, but it could not be saved. Note it down and confirm it below.` } }, { status: 500 }); }
  await audit(m.id, "shipment.book", "order", o.id, `${d.carrier} ${b.awb}`); return out({ id: o.id, ...b });
}
