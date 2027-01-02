import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requirePerm } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";
import { rateLimit } from "@/lib/tracking/rate-limit";
import { trackingIdSchema } from "@/lib/tracking/service";
import { audit } from "@/lib/logging/audit";
import { audit as sellerAudit } from "@/lib/seller/audit";
import { COURIER_CODES } from "@/lib/seller/ship-rules";
import { settleParcel, ShipError } from "@/lib/seller/shipment";
import { post, rulesSchema, saveRules } from "@/lib/seller/wallet";
import { companySchema, makeInvoices, saveCompany } from "@/lib/seller/invoice";
import { codDueWhere } from "@/lib/seller/cod";
import { decrypt } from "@/lib/encryption/aes";
import { chargeWeight, decideWeight, WeightError } from "@/lib/seller/weight-charges";
// One dispute photo, shown only to an admin; every look is logged.
export async function GET(req: NextRequest) {
  const g = await requirePerm("sellers"); if (g.error) return g.error; const q = z.object({ weight: id, n: z.coerce.number().int().min(0).max(2) }).safeParse(Object.fromEntries(req.nextUrl.searchParams)); if (!q.success) return no(400, "Invalid request.");
  const enc = (await prisma.weightCharge.findUnique({ where: { id: q.data.weight }, select: { photosEnc: true } }))?.photosEnc[q.data.n]; if (!enc) return no(404, "Not found.");
  await audit(g.session!.user.email, "weight.photo.view", req, "weightCharge", q.data.weight);
  return new NextResponse(Buffer.from(decrypt(enc), "base64"), { headers: { "content-type": "image/jpeg", "cache-control": "no-store", "content-security-policy": "default-src 'none'; sandbox" } });
}
const cur = z.string().min(1).max(200), id = z.string().min(5).max(40), paise = z.number().int().min(1).max(100_000_000);
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("rules"), current: cur, rules: rulesSchema }), z.object({ action: z.literal("company"), current: cur, company: companySchema }), z.object({ action: z.literal("invoices"), current: cur }),
  z.object({ action: z.literal("adjust"), current: cur, key: z.string().uuid(), merchantId: id, kind: z.enum(["WEIGHT", "ADJUST"]), add: z.boolean(), paise, note: z.string().trim().min(3).max(150) }),
  z.object({ action: z.literal("rto"), current: cur, orderId: id, paise }),
  z.object({ action: z.literal("weight"), current: cur, awb: trackingIdSchema, chargedKg: z.number().min(0.01).max(10_000), paise, note: z.string().trim().max(150).default("") }),
  z.object({ action: z.literal("weight-decide"), current: cur, id, win: z.boolean(), note: z.string().trim().max(150).default("") }),
  z.object({ action: z.literal("payout"), current: cur, merchantId: id, orderIds: z.array(id).min(1).max(500), paise, utr: z.string().trim().regex(/^[A-Za-z0-9-]{6,40}$/) }),
  z.object({ action: z.literal("confirm"), current: cur, orderId: id, awb: trackingIdSchema.optional(), carrier: z.enum(COURIER_CODES).optional() }),
]);
const no = (s: number, m: string) => NextResponse.json({ success: false, error: { message: m } }, { status: s });
export async function POST(req: NextRequest) {
  const o = req.headers.get("origin"); if (o && o !== req.nextUrl.origin) return no(403, "Forbidden");
  const g = await requirePerm("sellers"); if (g.error) return g.error; const me = g.session!.user;
  if (!(await rateLimit(`wallet:${me.id}`, 60, 900_000))) return no(429, "Too many attempts.");
  const p = body.safeParse(await req.json().catch(() => null)); if (!p.success) return no(400, `Please check: ${p.error.issues[0]?.message ?? "the details"}.`); const a = p.data;
  const self = await prisma.adminUser.findUnique({ where: { id: me.id } }); if (!self || !verifyPassword(a.current, self.passwordHash)) { await audit(me.email, `wallet.${a.action}.denied`, req); return no(403, "Your password is incorrect."); } // money: password again for every change
  if (a.action === "weight" || a.action === "weight-decide") { try {
    const c = a.action === "weight" ? await chargeWeight(a.awb, a.chargedKg, a.paise, a.note) : await decideWeight(a.id, a.win, a.note);
    await audit(me.email, `wallet.${a.action}`, req, "weightCharge", c.id); await sellerAudit(c.merchantId, a.action === "weight" ? "weight.charge" : a.win ? "weight.won" : "weight.lost", "order", c.orderId, `${c.awb} ${c.paise / 100}`); return NextResponse.json({ success: true });
  } catch (e) { if (e instanceof WeightError) return no(e.status, e.message); throw e; } }
  if (a.action === "rules") { await saveRules(a.rules); await audit(me.email, "wallet.rules", req, "setting", `${a.rules.percent}% +${a.rules.fixed}`); return NextResponse.json({ success: true }); }
  if (a.action === "company") { await saveCompany(a.company); await audit(me.email, "invoice.company", req, "setting", a.company.gstin); return NextResponse.json({ success: true }); }
  if (a.action === "invoices") { const r = await makeInvoices(); await audit(me.email, "invoice.make", req, "invoice", String(r.made)); return NextResponse.json({ success: true, ...r }); }
  if (a.action === "adjust") {
    if (!(await prisma.merchant.findUnique({ where: { id: a.merchantId }, select: { id: true } }))) return no(404, "Seller not found.");
    const r = await post(a.merchantId, a.kind, a.add ? a.paise : -a.paise, `admin:${a.key}`, { note: a.note, force: true }); if (!r.ok) return no(409, "This change was already saved."); // the key comes with the form, so a double click counts once
    await audit(me.email, "wallet.adjust", req, "merchant", a.merchantId); return NextResponse.json({ success: true });
  }
  if (a.action === "payout") {
    const orders = await prisma.order.findMany({ where: { ...codDueWhere, merchantId: a.merchantId, id: { in: a.orderIds } }, select: { amount: true } }); const total = orders.reduce((s, x) => s + Math.round(Number(x.amount) * 100), 0);
    if (orders.length !== a.orderIds.length || total !== a.paise) return no(409, "The list changed since you opened this page. Please reload and check the amount.");
    try { await prisma.$transaction(async tx => { const c = await tx.codPayout.create({ data: { merchantId: a.merchantId, amountPaise: total, utr: a.utr } }); const n = await tx.order.updateMany({ where: { ...codDueWhere, merchantId: a.merchantId, id: { in: a.orderIds } }, data: { codPayoutId: c.id } }); if (n.count !== a.orderIds.length) throw new Error("changed"); }); }
    catch { return no(409, "Another payment was saved at the same moment. Please reload."); }
    await audit(me.email, "wallet.payout", req, "merchant", a.merchantId); await sellerAudit(a.merchantId, "wallet.payout", "payout", a.utr, String(total / 100)); return NextResponse.json({ success: true });
  }
  const order = await prisma.order.findUnique({ where: { id: a.orderId } }); if (!order?.viaWallet) return no(404, "Order not found.");
  if (a.action === "rto") { if (order.status !== "RTO") return no(400, "This order is not a return."); const r = await post(order.merchantId, "RTO", -a.paise, `rto:${order.id}`, { orderId: order.id, note: `Return of ${order.orderNo}`, force: true }); if (!r.ok) return no(409, "This return was already charged."); await audit(me.email, "wallet.rto", req, "order", order.id); return NextResponse.json({ success: true }); }
  if (a.awb && !a.carrier) return no(400, "Choose the courier.");
  try { await settleParcel(order, a.awb ? { awb: a.awb, carrier: a.carrier! } : null); } catch (e) { if (e instanceof ShipError) return no(e.status, e.message); throw e; }
  await audit(me.email, "wallet.confirm", req, "order", order.id); return NextResponse.json({ success: true });
}
