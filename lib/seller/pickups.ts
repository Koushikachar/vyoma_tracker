import { prisma } from "@/lib/db/prisma";
import { BookingError } from "@/lib/seller/booking";
import { holderOf, platformShippers, sharedPickup } from "@/lib/seller/couriers";
import { istDay } from "@/lib/seller/wallet";
// The seller picks a day for the courier to collect parcels that are booked but not picked up yet.
// Only Delhivery needs a pickup request; Xpressbees, Ekart and Shadowfax come by themselves after a booking.
export class PickupError extends Error { constructor(message: string, public status = 400) { super(message); } }
// Today and the next 6 days in India, without Sundays.
export const pickupDays = (now = new Date()) => Array.from({ length: 7 }, (_, i) => { const d = new Date(`${istDay(now)}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + i); return d; }).filter(d => d.getUTCDay() !== 0).map(d => d.toISOString().slice(0, 10));
export async function schedulePickup(sellerId: string, pickupId: string, date: string) {
  if (!pickupDays().includes(date)) throw new PickupError("Choose a day in the next week. Couriers do not collect on Sundays.");
  const from = await prisma.pickupLocation.findFirst({ where: { id: pickupId, merchantId: sellerId } }); if (!from) throw new PickupError("Pickup address not found.", 404);
  // shortcut: orders do not remember their pickup address, so every waiting parcel counts; store the pickup on the order when sellers use many addresses
  const waiting = await prisma.order.findMany({ where: { merchantId: sellerId, viaWallet: true, status: "NEW", awb: { not: null }, returnOf: null }, select: { awb: true, carrierCode: true } });
  const all = await platformShippers(), groups = new Map<string, { s: (typeof all)[number]; n: number }>();
  for (const o of waiting) { const s = holderOf(all, o.carrierCode ?? "", o.awb!); if (!s?.requestPickup) continue; const g = groups.get(s.id) ?? { s, n: 0 }; g.n++; groups.set(s.id, g); }
  if (!groups.size) throw new PickupError(waiting.length ? "Your waiting parcels are with couriers that collect by themselves. No pickup request is needed." : "No booked parcels are waiting for pickup.");
  const done: string[] = [], failed: string[] = []; const place = sharedPickup(from).name;
  for (const { s, n } of groups.values()) { try { await s.requestPickup!(place, date, n); done.push(s.name); } catch (e) { if (e instanceof BookingError && e.why === "exists") done.push(s.name); else failed.push(`${s.name}: ${e instanceof BookingError ? e.message : "did not answer"}`); } }
  const parcels = [...groups.values()].reduce((a, g) => a + g.n, 0);
  if (done.length) await prisma.pickupRequest.create({ data: { merchantId: sellerId, pickupId, date, couriers: done.join(", "), parcels } });
  if (!done.length) throw new PickupError(failed.join(" · "), 502);
  return { date, couriers: done, parcels, failed };
}
