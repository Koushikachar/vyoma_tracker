import { prisma } from "@/lib/db/prisma";
import { encrypt } from "@/lib/encryption/aes";
import { parcelOf } from "@/lib/seller/parcel";
import { post } from "@/lib/seller/wallet";
// Extra weight a courier billed us for a wallet parcel. The admin records it and the seller's wallet pays at once (like RapidShyp);
// the seller accepts it, or disputes it with photos within 7 days; the admin decides, and a won dispute is paid back. Every money step has its own ledger ref, so it happens once.
export const DISPUTE_DAYS = 7; // demo charges (test courier numbers, VYT-…) move no money
export class WeightError extends Error { constructor(message: string, public status = 400) { super(message); } }
export async function chargeWeight(key: string, chargedKg: number, paise: number, note: string) {
  const o = await prisma.order.findFirst({ where: { viaWallet: true, OR: [{ awb: key }, { trackId: key.toUpperCase() }] }, select: { id: true, merchantId: true, awb: true, orderNo: true, parcel: true } });
  if (!o?.awb) throw new WeightError("No parcel booked here has this tracking number.", 404);
  const p = parcelOf(o.parcel) ?? {}, declaredKg = Math.max(p.weightKg ?? 0, p.l && p.b && p.h ? (p.l * p.b * p.h) / 5000 : 0);
  const c = await prisma.weightCharge.create({ data: { merchantId: o.merchantId, orderId: o.id, awb: o.awb, declaredKg, chargedKg, paise, adminNote: note || null } });
  const t = await post(o.merchantId, "WEIGHT", -paise, `weight:${c.id}`, { orderId: o.id, note: `Extra weight ${o.orderNo}: ${chargedKg} kg billed`, force: true }).catch(async e => { await prisma.weightCharge.delete({ where: { id: c.id } }); throw e; });
  if (!t.ok) { await prisma.weightCharge.delete({ where: { id: c.id } }); throw new WeightError("This charge was already made."); }
  return c;
}
export async function replyWeight(merchantId: string, id: string, accept: boolean, note: string, photos: string[]) {
  if (!accept && (!photos.length || note.length < 5)) throw new WeightError("To dispute, add at least one photo of the packed parcel on a weighing scale, and a short note.");
  const open = { id, merchantId, status: "OPEN", createdAt: { gte: new Date(Date.now() - DISPUTE_DAYS * 864e5) } };
  const n = await prisma.weightCharge.updateMany({ where: open, data: accept ? { status: "ACCEPTED", repliedAt: new Date() } : { status: "DISPUTED", sellerNote: note, photosEnc: photos.map(encrypt), repliedAt: new Date() } });
  if (!n.count) throw new WeightError(`This charge can no longer be changed. Disputes are open for ${DISPUTE_DAYS} days.`, 409);
}
export async function decideWeight(id: string, win: boolean, note: string) {
  const c = await prisma.weightCharge.findUnique({ where: { id } }); if (!c) throw new WeightError("Not found.", 404);
  if (!(await prisma.weightCharge.updateMany({ where: { id, status: "DISPUTED" }, data: { status: win ? "WON" : "LOST", adminNote: note || c.adminNote, decidedAt: new Date() } })).count) throw new WeightError("This dispute was already decided.", 409);
  if (win && !c.awb.startsWith("VYT-")) await post(c.merchantId, "REFUND", c.paise, `weight-back:${c.id}`, { orderId: c.orderId, note: "Weight dispute won" });
  return c;
}
