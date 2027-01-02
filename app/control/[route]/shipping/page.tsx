import { pageGuard } from "@/lib/auth/guard";
import { prisma } from "@/lib/db/prisma";
import { decrypt } from "@/lib/encryption/aes";
import { ACCOUNTS, platformShippers } from "@/lib/seller/couriers";
import { BOOKING } from "@/lib/seller/ship-rules";
import { getCompany } from "@/lib/seller/invoice";
import { readKyc } from "@/lib/seller/kyc";
import { codDueWhere } from "@/lib/seller/cod";
import { getRules, testMode } from "@/lib/seller/wallet";
import ShippingAdmin from "@/components/admin/ShippingAdmin";
export const dynamic = "force-dynamic";
export default async function P({ params }: { params: Promise<{ route: string }> }) {
  await pageGuard((await params).route, "sellers"); const test = testMode();
  const charged = (await prisma.walletTxn.findMany({ where: { kind: "RTO", orderId: { not: null } }, select: { orderId: true } })).map(t => t.orderId!); // shortcut: fine up to about 30,000 charged returns, then store the charge on the order
  const [rules, acc, ms, due, rto, waiting, sums, wc] = await Promise.all([getRules(), platformShippers(),
    prisma.merchant.findMany({ orderBy: { createdAt: "desc" }, take: 300, select: { id: true, email: true, name: true, walletPaise: true, walletTestPaise: true } }),
    prisma.order.findMany({ where: codDueWhere, orderBy: { deliveredAt: "asc" }, take: 2000, select: { id: true, merchantId: true, orderNo: true, amount: true, deliveredAt: true } }),
    prisma.order.findMany({ where: { viaWallet: true, status: "RTO", id: { notIn: charged } }, orderBy: { createdAt: "desc" }, take: 200, select: { id: true, orderNo: true, awb: true, carrierName: true, chargePaise: true, merchant: { select: { email: true } } } }),
    prisma.order.findMany({ where: { viaWallet: true, carrierCode: BOOKING, awb: null }, take: 100, select: { id: true, orderNo: true, chargePaise: true, merchant: { select: { email: true } } } }),
    prisma.order.aggregate({ where: { viaWallet: true, awb: { not: null }, createdAt: { gte: new Date(Date.now() - 30 * 864e5) } }, _sum: { costPaise: true, chargePaise: true }, _count: true }),
    prisma.weightCharge.findMany({ orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 100, select: { id: true, awb: true, declaredKg: true, chargedKg: true, paise: true, status: true, sellerNote: true, photosEnc: true, createdAt: true, merchant: { select: { email: true } } } })]);
  const owed = await prisma.merchant.findMany({ where: { id: { in: [...new Set(due.map(o => o.merchantId))] } }, select: { id: true, email: true, payoutEnc: true, kyc: { select: { status: true, dataEnc: true } } } });
  const bank = (e: string | null) => { try { return e ? JSON.parse(decrypt(e)) as { holder: string; account: string; ifsc: string } : null; } catch { return null; } };
  const cod = owed.flatMap(m => { const l = due.filter(o => o.merchantId === m.id).slice(0, 500); /* one payment covers at most 500 orders: the total shown must be exactly what the button marks as paid */ return l.length ? [{ merchantId: m.id, email: m.email, bank: bank(m.payoutEnc), kyc: m.kyc?.status === "APPROVED" ? readKyc(m.kyc.dataEnc).legalName : null, paise: l.reduce((s, o) => s + Math.round(Number(o.amount) * 100), 0), orders: l.map(o => ({ id: o.id, orderNo: o.orderNo, amount: Number(o.amount), at: o.deliveredAt?.toISOString() ?? null })) }] : []; });
  return <div className="mx-auto w-full max-w-6xl p-5 md:p-8"><h1 className="text-3xl font-bold">Shipping and wallets</h1><p className="mb-6 mt-1 text-sm text-muted">Your profit on every parcel, seller balances, and the COD money you owe.</p>
    <ShippingAdmin tax={(await getCompany())?.rate ?? 18} test={test} rules={rules} couriers={ACCOUNTS.map(([id, name]) => ({ id, name, on: acc.some(s => s.id === id) }))}
      month={{ parcels: sums._count, cost: sums._sum.costPaise ?? 0, sales: sums._sum.chargePaise ?? 0 }} sellers={ms.map(m => ({ id: m.id, email: m.email, name: m.name, paise: test ? m.walletTestPaise : m.walletPaise }))} cod={cod}
      rto={rto.map(o => ({ id: o.id, orderNo: o.orderNo, awb: o.awb, courier: o.carrierName, paise: o.chargePaise ?? 0, email: o.merchant.email }))} weights={wc.map(w => ({ id: w.id, awb: w.awb, declaredKg: w.declaredKg, chargedKg: w.chargedKg, paise: w.paise, status: w.status, note: w.sellerNote, photos: w.photosEnc.length, email: w.merchant.email, at: w.createdAt.toISOString() }))} waiting={waiting.map(o => ({ id: o.id, orderNo: o.orderNo, paise: o.chargePaise ?? 0, email: o.merchant.email }))} /></div>;
}
