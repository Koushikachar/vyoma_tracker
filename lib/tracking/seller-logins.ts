import { prisma } from "@/lib/db/prisma";
import { decrypt } from "@/lib/encryption/aes";
import { listAdapters } from "@/lib/carriers/registry";
import type { CarrierAdapter } from "@/lib/carriers/types";
const KIND: Record<string, string> = { DELHIVERY: "delhivery", XPRESSBEES: "xpressbees", EKART: "ekart" }; const CODES = Object.values(KIND);
export type SellerLogin = { a: CarrierAdapter; confidence: number; cred: { code: string; token: string } };
// Couriers only show a parcel to the account that booked it, so a seller's parcel needs that seller's own login.
// shortcut: Order.awb has no index, add one when the order table grows past about 100,000 rows.
export async function sellerLogins(id: string, carrierCode?: string, merchantId?: string): Promise<SellerLogin[]> {
  if (!process.env.DATABASE_URL || (carrierCode && !CODES.includes(carrierCode))) return [];
  try {
    const orders: { merchantId: string; carrierCode: string | null }[] = merchantId ? [{ merchantId, carrierCode: carrierCode ?? null }]
      : await prisma.order.findMany({ where: { awb: id, carrierCode: carrierCode ?? { in: CODES }, merchant: { suspendedAt: null } }, select: { merchantId: true, carrierCode: true }, distinct: ["merchantId"], take: 3 });
    if (!orders.length) return [];
    const conns = await prisma.connection.findMany({ where: { merchantId: { in: orders.map(o => o.merchantId) }, kind: { in: Object.keys(KIND) } } }); const out: SellerLogin[] = [];
    for (const o of orders) for (const c of conns.filter(c => c.merchantId === o.merchantId)) {
      const code = KIND[c.kind], a = listAdapters().find(x => x.code === code); if (!a || (o.carrierCode ? o.carrierCode !== code : !(await a.detect(id)).confidence)) continue;
      if (c.kind === "XPRESSBEES" && !c.encSecret) continue;
      out.push({ a, confidence: 1, cred: { code, token: c.kind === "XPRESSBEES" ? `${decrypt(c.encKey)}:${decrypt(c.encSecret!)}` : decrypt(c.encKey) } }); }
    return out;
  } catch (e) { console.error("[tracking] seller logins", (e as Error).message); return []; }
}
