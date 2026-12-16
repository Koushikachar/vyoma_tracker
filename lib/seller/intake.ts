import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { Parcel } from "@/lib/seller/parcel";
import type { Plan } from "@/lib/seller/plans";
import { getPlans } from "@/lib/seller/plans-db";
import { assessRisk } from "@/lib/seller/risk";
// The one way a new order gets in, whether from a file, a store, the API, the samples or a booking: order limit, return risk, and no duplicates.
export type NewOrder = { orderNo: string; customerName?: string | null; phone?: string | null; pincode?: string | null; paymentType: string; amount: number; parcel?: Parcel; awb?: string | null; carrierCode?: string | null; notifyOptIn?: boolean };
export class OrderLimit extends Error { constructor(public label: string, public limit: number, public have: number) { super(`Your ${label} plan allows ${limit.toLocaleString("en-IN")} orders (you have ${have}).`); } }
export const withRisk = <T extends Parameters<typeof assessRisk>[0]>(o: T) => { const k = assessRisk(o); return { ...o, riskLevel: k.level, riskReasons: k.reasons }; };
async function room(merchantId: string, plan: Plan) { const [plans, have] = await Promise.all([getPlans(), prisma.order.count({ where: { merchantId } })]); return { label: plans[plan].label, limit: plans[plan].orders, have, left: Math.max(0, plans[plan].orders - have) }; }
// Over the limit: refuses everything, or with `fill` takes what still fits (a store import runs again later).
export async function addOrders(merchantId: string, plan: Plan, rows: (NewOrder & Partial<Prisma.OrderCreateManyInput>)[], o: { fill?: boolean } = {}) {
  const r = await room(merchantId, plan); if (!o.fill && rows.length > r.left) throw new OrderLimit(r.label, r.limit, r.have); const take = rows.slice(0, r.left);
  const added = take.length ? (await prisma.order.createMany({ skipDuplicates: true, data: take.map(x => ({ ...withRisk(x), merchantId })) })).count : 0; return { added, duplicates: take.length - added, capped: rows.length > take.length };
}
