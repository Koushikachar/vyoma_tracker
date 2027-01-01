import { z } from "zod";
import { COURIER_CODES } from "@/lib/seller/ship-rules";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
// The only place that changes a wallet. Every change is one transaction: the balance and a ledger row with a unique `ref`, so a repeated
// payment, booking or refund is refused by the database instead of counting twice.
// PayU's test system moves pretend money: it lives in its own column and can never pay for a real parcel. Real money needs PAYU_MODE=live.
export const testMode = () => process.env.PAYU_MODE !== "live";
export type TxnKind = "RECHARGE" | "SHIPMENT" | "REFUND" | "RTO" | "WEIGHT" | "ADJUST";
export type PostResult = { ok: true; id: string; balancePaise: number } | { ok: false; why: "low" | "duplicate" };
type PostOpts = { orderId?: string; note?: string; force?: boolean };
// `force` lets an admin charge (returns, weight) push the balance below zero; a seller's own booking never can.
async function postTx(tx: Prisma.TransactionClient, merchantId: string, kind: TxnKind, amountPaise: number, ref: string, test: boolean, o: PostOpts): Promise<PostResult> {
  if (!Number.isSafeInteger(amountPaise) || amountPaise === 0 || Math.abs(amountPaise) > 1_000_000_000) throw new Error("bad wallet amount");
  const col = test ? "walletTestPaise" : "walletPaise";
  const n = await tx.merchant.updateMany({ where: { id: merchantId, ...(amountPaise < 0 && !o.force ? { [col]: { gte: -amountPaise } } : {}) }, data: { [col]: { increment: amountPaise } } }); // locks the row, so balances stay in order
  if (!n.count) return { ok: false, why: "low" };
  const m = await tx.merchant.findUniqueOrThrow({ where: { id: merchantId }, select: { walletPaise: true, walletTestPaise: true } }); const balancePaise = m[col];
  const t = await tx.walletTxn.create({ data: { merchantId, kind, amountPaise, balancePaise, test, ref, orderId: o.orderId, note: o.note?.slice(0, 200) } });
  return { ok: true, id: t.id, balancePaise };
}
export async function post(merchantId: string, kind: TxnKind, amountPaise: number, ref: string, o: PostOpts = {}): Promise<PostResult> {
  try { return await prisma.$transaction(tx => postTx(tx, merchantId, kind, amountPaise, ref, testMode(), o)); }
  catch (e) { if ((e as { code?: string }).code === "P2002") return { ok: false, why: "duplicate" }; throw e; } // the ledger row exists already: everything above is rolled back
}
// Takes an order off its courier and gives back what its latest booking cost, both or neither: a crash in between can never lose the seller's money.
// `where` names the state the order must still be in. Returns false when another request changed it first.
export async function releaseOrder(order: { id: string; merchantId: string; viaWallet: boolean }, where: Prisma.OrderWhereInput, data: Prisma.OrderUpdateManyMutationInput, note: string) {
  return prisma.$transaction(async tx => {
    if (!(await tx.order.updateMany({ where: { ...where, id: order.id, merchantId: order.merchantId }, data: { ...data, awb: null, carrierCode: null, viaWallet: false, costPaise: null, chargePaise: null, bookJob: null, labelUrl: null } })).count) return false;
    const t = order.viaWallet ? await tx.walletTxn.findFirst({ where: { merchantId: order.merchantId, orderId: order.id, kind: "SHIPMENT" }, orderBy: { createdAt: "desc" } }) : null, ref = `refund:${t?.id}`;
    if (t && !(await tx.walletTxn.findUnique({ where: { ref }, select: { id: true } }))) await postTx(tx, order.merchantId, "REFUND", -t.amountPaise, ref, t.test, { orderId: order.id, note }); // back to the balance it came from, real or pretend
    return true;
  });
}

// Profit rules, set by the admin. A season (dates in India) replaces the percentages while it runs.
const pct = z.number().min(0).max(200);
export const rulesSchema = z.object({ percent: pct.default(15), fixed: z.number().min(0).max(1000).default(0), couriers: z.partialRecord(z.enum(COURIER_CODES), pct.nullable()).default({}),
  shadowfaxCod: z.object({ min: z.number().min(0).max(1000), percent: z.number().min(0).max(10) }).nullable().default(null), // what Shadowfax charges us for COD (its price call leaves it out); null = no COD with Shadowfax
  seasons: z.array(z.object({ name: z.string().trim().min(1).max(40), from: z.string().regex(/^\d{4}-\d\d-\d\d$/), to: z.string().regex(/^\d{4}-\d\d-\d\d$/), percent: pct }).refine(s => s.from <= s.to, "The season ends before it starts")).max(20).default([]) });
export type Rules = z.infer<typeof rulesSchema>;
export const DEFAULT_RULES = rulesSchema.parse({});
export async function getRules(): Promise<Rules> { const r = rulesSchema.safeParse((await prisma.systemSetting.findUnique({ where: { key: "shipping" } }))?.value ?? {}); if (!r.success) throw new Error("shipping rules are damaged"); return r.data; } // never fall back to a wrong price
export const saveRules = (v: Rules) => prisma.systemSetting.upsert({ where: { key: "shipping" }, update: { value: v }, create: { key: "shipping", value: v } });
export const istDay = (at = new Date()) => new Date(+at + 19_800_000).toISOString().slice(0, 10);
// What the seller pays, in paise, for a courier cost in rupees. Rounded up to a whole rupee.
export function sellPaise(costRupees: number, courier: string, r: Rules, at = new Date()) {
  const day = istDay(at), season = r.seasons.find(s => s.from <= day && day <= s.to); const percent = season?.percent ?? (r.couriers as Record<string, number | null | undefined>)[courier.toLowerCase()] ?? r.percent;
  return Math.ceil(Math.round(costRupees * (100 + percent) + r.fixed * 100) / 100) * 100;
}
