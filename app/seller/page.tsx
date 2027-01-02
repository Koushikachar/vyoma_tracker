import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/db/prisma";
import { getMerchant } from "@/lib/seller/auth";
import { getPlans } from "@/lib/seller/plans-db";
import { syncPayments } from "@/lib/seller/billing";
import { canDo } from "@/lib/seller/roles";
import { platformShippers, takes } from "@/lib/seller/couriers";
import { codDueWhere } from "@/lib/seller/cod";
import { readRules } from "@/lib/seller/courier-rules";
import { DISPUTE_DAYS } from "@/lib/seller/weight-charges";
import { pickupDays } from "@/lib/seller/pickups";
import { demoAllowed } from "@/lib/seller/demo";
import { istDay } from "@/lib/seller/wallet";
import { readKyc } from "@/lib/seller/kyc";
import { testMode } from "@/lib/seller/wallet";
import { decrypt } from "@/lib/encryption/aes";
import VerifyGate from "@/components/seller/VerifyGate";
import type { Parcel } from "@/lib/seller/parcel";
import { waEnabled } from "@/lib/whatsapp";
import SellerApp from "@/components/seller/SellerApp";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Seller workspace", robots: { index: false } };
export default async function SellerPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  let m = await getMerchant(); if (!m) redirect("/seller/login");
  if (!m.verified) return <VerifyGate email={m.email} />;
  // Coming back from PayU: ask PayU about this seller's open payments, so the money shows right away even if PayU's notice is late.
  const q = await searchParams;
  if (q.paid === "1") { try { await syncPayments(m.id); } catch (e) { console.error("[billing] return sync", (e as Error).message); } m = (await getMerchant()) ?? m; }
  const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0); const where = { merchantId: m.id };
  // Every query is independent, so they all run at once (was ~9 sequential database round trips).
  const [logo, cx, codRows, wRows, prRows, tRows, wcRows, memRows, invRows, pickRows, plans, rateRows, noteRows, waUsed, keyRows, actRows, rows, caseRows, sp] = await Promise.all([
    prisma.merchantLogo.findUnique({ where: { merchantId: m.id }, select: { updatedAt: true } }),
    prisma.connection.findMany({ where, select: { kind: true, shopUrl: true, lastSyncAt: true } }),
    prisma.codLine.findMany({ where, orderBy: { createdAt: "desc" }, take: 300 }),
    prisma.weightCase.findMany({ where, orderBy: { createdAt: "desc" }, take: 300 }),
    prisma.pickupRequest.findMany({ where: { ...where, date: { gte: istDay() } }, orderBy: { date: "asc" }, take: 10 }),
    prisma.supportTicket.findMany({ where, orderBy: { updatedAt: "desc" }, take: 50, include: { messages: { orderBy: { createdAt: "asc" } } } }),
    prisma.weightCharge.findMany({ where, orderBy: { createdAt: "desc" }, take: 200, select: { id: true, awb: true, declaredKg: true, chargedKg: true, paise: true, status: true, adminNote: true, createdAt: true } }),
    prisma.teamMember.findMany({ where, orderBy: { createdAt: "asc" } }),
    prisma.teamInvite.findMany({ where: { ...where, usedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } }),
    prisma.pickupLocation.findMany({ where, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] }),
    getPlans(),
    prisma.rateCard.findMany({ where, orderBy: { courier: "asc" } }),
    prisma.shipmentNotification.findMany({ where, orderBy: { createdAt: "desc" }, take: 50, include: { order: { select: { orderNo: true } } } }),
    prisma.shipmentNotification.count({ where: { ...where, channel: "WHATSAPP", status: { not: "FAILED" }, createdAt: { gte: monthStart } } }),
    prisma.sellerApiKey.findMany({ where: { ...where, revokedAt: null }, orderBy: { createdAt: "desc" } }),
    canDo(m.role, "team.manage") ? prisma.sellerAudit.findMany({ where, orderBy: { createdAt: "desc" }, take: 50 }) : Promise.resolve([]),
    prisma.order.findMany({ where, orderBy: { createdAt: "desc" }, take: 500 }),
    prisma.ndrCase.findMany({ where, orderBy: { createdAt: "desc" }, take: 200, include: { order: true } }),
    Promise.resolve(q),
  ]);
  const test = testMode(); const [acc, money, txns, due, payouts] = await Promise.all([platformShippers(), prisma.merchant.findUniqueOrThrow({ where: { id: m.id }, select: { walletPaise: true, walletTestPaise: true, payoutEnc: true, courierRules: true, profile: true } }), prisma.walletTxn.findMany({ where: { ...where, test }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.order.findMany({ where: { ...codDueWhere, ...where }, orderBy: { deliveredAt: "asc" }, take: 500, select: { orderNo: true, amount: true, deliveredAt: true } }), prisma.codPayout.findMany({ where, orderBy: { createdAt: "desc" }, take: 50 })]);
  let bank: string | null = null; try { bank = money.payoutEnc ? String(JSON.parse(decrypt(money.payoutEnc)).account).slice(-4) : null; } catch {} // only the last 4 digits ever leave the server
  const [k, invoices] = await Promise.all([prisma.sellerKyc.findUnique({ where: { merchantId: m.id }, select: { status: true, reason: true, submittedAt: true, dataEnc: true } }), prisma.invoice.findMany({ where, orderBy: { createdAt: "desc" }, take: 36, select: { id: true, kind: true, number: true, totalPaise: true, createdAt: true } })]);
  const kyc = k && (d => ({ status: k.status, reason: k.reason, at: k.submittedAt.toISOString(), name: d.legalName, pan: d.pan.slice(-4), gstin: d.gstin ?? null }))(readKyc(k.dataEnc)); // only the last 4 characters of the PAN leave the server
  const wallet = { test, invoices: invoices.map(i => ({ id: i.id, number: i.number, credit: i.kind === "CREDIT", amount: i.totalPaise / 100, at: i.createdAt.toISOString() })), balance: (test ? money.walletTestPaise : money.walletPaise) / 100, txns: txns.map(t => ({ id: t.id, kind: t.kind, amount: t.amountPaise / 100, balance: t.balancePaise / 100, note: t.note, at: t.createdAt.toISOString() })), codDue: due.map(o => ({ orderNo: o.orderNo, amount: Number(o.amount), at: o.deliveredAt?.toISOString() ?? null })), payouts: payouts.map(c => ({ id: c.id, amount: c.amountPaise / 100, utr: c.utr, at: c.createdAt.toISOString() })), bank };
  const platform = { parcel: acc.some(s => takes(s, false)), cargo: acc.some(s => takes(s, true)), ekart: acc.some(s => s.code === "ekart") };
  const conn = { old: cx.map(c => c.kind).filter(k => k !== "WOOCOMMERCE" && k !== "SHOPIFY"), shop: cx.find(c => c.kind === "SHOPIFY")?.shopUrl ?? null, shopSynced: cx.find(c => c.kind === "SHOPIFY")?.lastSyncAt?.toISOString() ?? null, woo: cx.find(c => c.kind === "WOOCOMMERCE")?.shopUrl ?? null, wooSynced: cx.find(c => c.kind === "WOOCOMMERCE")?.lastSyncAt?.toISOString() ?? null };
  const codSaved = codRows.map(c => ({ id: c.id, awb: c.awb, orderNo: c.orderNo, expected: Number(c.expected), received: Number(c.received), diff: Number(c.diff), ref: c.ref, kind: c.kind, status: c.status, note: c.note }));
  const pickupRequests = prRows.map(x => ({ id: x.id, date: x.date, couriers: x.couriers, parcels: x.parcels, place: pickRows.find(p => p.id === x.pickupId)?.name ?? "Pickup" }));
  const tickets = tRows.map(t => ({ id: t.id, subject: t.subject, category: t.category, orderRef: t.orderRef, status: t.status, updatedAt: t.updatedAt.toISOString(), messages: t.messages.map(x => ({ id: x.id, fromTeam: x.fromTeam, author: x.author, body: x.body, createdAt: x.createdAt.toISOString() })) }));
  const weightCharges = wcRows.map(c => ({ ...c, createdAt: c.createdAt.toISOString(), open: Date.now() - +c.createdAt < DISPUTE_DAYS * 864e5 }));
  const weightSaved = wRows.map(c => ({ id: c.id, awb: c.awb, billedKg: c.billedKg, expectedKg: c.expectedKg, excessKg: c.excessKg, reason: c.reason, status: c.status, note: c.note }));
  const rates = rateRows.map(c => ({ id: c.id, courier: c.courier, baseRate: Number(c.baseRate), baseKg: c.baseKg, extraRate: Number(c.extraRate), extraKg: c.extraKg, codFee: Number(c.codFee), codPercent: c.codPercent, etaDays: c.etaDays, maxKg: c.maxKg, codAllowed: c.codAllowed, pincodePrefixes: c.pincodePrefixes }));
  const notifs = noteRows.map(n => ({ id: n.id, orderNo: n.order.orderNo, event: n.event, channel: n.channel, status: n.status, detail: n.detail, at: n.createdAt.toISOString() }));
  const apiKeys = keyRows.map(k => ({ id: k.id, name: k.name, prefix: k.prefix, lastUsedAt: k.lastUsedAt?.toISOString() ?? null, createdAt: k.createdAt.toISOString() }));
  const activity = actRows.map(a => ({ id: a.id, action: a.action, detail: a.detail, at: a.createdAt.toISOString() }));
  const members = memRows.map(t => ({ id: t.id, email: t.email, name: t.name, role: t.role, status: t.status })), invites = invRows.map(i => ({ id: i.id, email: i.email, role: i.role, expiresAt: i.expiresAt.toISOString() }));
  const pickups = pickRows.map(p => ({ id: p.id, name: p.name, contactName: p.contactName, phone: p.phone, addressLine: p.addressLine, city: p.city, state: p.state, pincode: p.pincode, isDefault: p.isDefault }));
  const cases = caseRows.map(c => ({ id: c.id, orderNo: c.order.orderNo, customerName: c.order.customerName, phone: c.order.phone, carrierCode: c.order.carrierCode, carrierName: c.order.carrierName, viaWallet: c.order.viaWallet, courierAction: c.courierAction, trackToken: c.order.trackToken, status: c.status, reason: c.reason, customerChoice: c.customerChoice, customerNote: c.customerNote, createdAt: c.createdAt.toISOString(), repliedAt: c.repliedAt?.toISOString() ?? null }));
  const orders = rows.map(o => ({ id: o.id, orderNo: o.orderNo, customerName: o.customerName, phone: o.phone, pincode: o.pincode, paymentType: o.paymentType, amount: Number(o.amount), parcel: o.parcel as Parcel | null, awb: o.awb, trackId: o.trackId, returnOf: o.returnOf, viaWallet: o.viaWallet, carrierCode: o.carrierCode, status: o.status, codStatus: o.codStatus, carrierName: o.carrierName, shippedAt: o.shippedAt?.toISOString() ?? null, deliveredAt: o.deliveredAt?.toISOString() ?? null, riskLevel: o.riskLevel, riskReasons: o.riskReasons, createdAt: o.createdAt.toISOString() }));
  return <SellerApp demoOn={demoAllowed(m.ownerEmail)} profileDone={!!money.profile} pickupDays={pickupDays()} pickupRequests={pickupRequests} tickets={tickets} weightCharges={weightCharges} courierRules={readRules(money.courierRules)} kyc={kyc} wallet={wallet} platform={platform} startView={q.wallet === "1" ? "wallet" : undefined} role={m.role} userName={m.userName} ownerEmail={m.ownerEmail} members={members} invites={invites} pickups={pickups} seats={plans[m.plan].seats} plans={plans} waUsage={{ used: waUsed, limit: Number(process.env.WHATSAPP_MONTHLY_LIMIT) || 500 }} apiKeys={apiKeys} activity={activity} rates={rates} notifs={notifs} mfaEnabled={m.mfaEnabled} userEmail={m.email} codSaved={codSaved} weightSaved={weightSaved} wset={{ divisor: m.weightDivisor, slab: m.weightSlab, tolerance: m.weightTolerance }} waEnabled={waEnabled()} conn={conn} merchantId={m.id} plan={m.plan} planUntil={m.planUntil?.toISOString() ?? null} logoVersion={logo ? +logo.updatedAt : null} justPaid={sp.paid === "1" && q.wallet !== "1"} name={m.name} orders={orders} cases={cases} brand={{ brandName: m.brandName ?? "", brandColor: m.brandColor, supportContact: m.supportContact ?? "", bannerText: m.bannerText ?? "", bannerUrl: m.bannerUrl ?? "" }} />;
}
