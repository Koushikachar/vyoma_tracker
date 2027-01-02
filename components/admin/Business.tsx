import Link from "next/link";
import { ArrowUpRight, AlertTriangle, CheckCircle2 } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import { codDueWhere } from "@/lib/seller/cod";
import { testMode } from "@/lib/seller/wallet";
import { BOOKING, COURIERS } from "@/lib/seller/ship-rules";
import { fmt } from "@/lib/tz";
import { Reveal } from "@/components/admin/Reveal";
// The aggregator's own numbers: parcels booked on our courier accounts, what sellers paid, what couriers cost, and the money and work waiting.
const card = "rounded-3xl border border-line bg-card/80 backdrop-blur p-6";
const rs = (paise: number) => "₹" + Math.round(paise / 100).toLocaleString("en-IN");
export default async function Business({ route, since, label, tz }: { route: string; since: Date | null; label: string; tz: string }) {
  const test = testMode(), inRange = { viaWallet: true, awb: { not: null }, ...(since ? { createdAt: { gte: since } } : {}) };
  const [sold, wallets, cod, sellers, fresh, kyc, ndr, stuck, split, recent, tickets, disputes] = await Promise.all([
    prisma.order.aggregate({ where: inRange, _sum: { costPaise: true, chargePaise: true }, _count: true }),
    prisma.merchant.aggregate({ _sum: { walletPaise: true, walletTestPaise: true } }),
    prisma.order.aggregate({ where: codDueWhere, _sum: { amount: true }, _count: true }),
    prisma.merchant.count({ where: { suspendedAt: null } }), prisma.merchant.count({ where: since ? { createdAt: { gte: since } } : {} }),
    prisma.sellerKyc.count({ where: { status: "PENDING" } }), prisma.ndrCase.count({ where: { status: { in: ["OPEN", "CUSTOMER_REPLIED"] } } }),
    prisma.order.count({ where: { viaWallet: true, carrierCode: BOOKING, awb: null } }),
    prisma.order.groupBy({ by: ["carrierCode"], where: inRange, _count: true, _sum: { chargePaise: true } }),
    prisma.order.findMany({ where: { viaWallet: true, awb: { not: null } }, orderBy: { createdAt: "desc" }, take: 6, select: { id: true, orderNo: true, trackId: true, carrierCode: true, carrierName: true, costPaise: true, chargePaise: true, status: true, createdAt: true, merchant: { select: { email: true } } } }),
    prisma.supportTicket.count({ where: { status: "OPEN" } }), prisma.weightCharge.count({ where: { status: "DISPUTED" } })]);
  const sales = sold._sum.chargePaise ?? 0, cost = sold._sum.costPaise ?? 0, margin = sales - cost;
  const stats: [string, string, string, string][] = [[`Parcels booked · ${label}`, sold._count.toLocaleString("en-IN"), `${rs(sales)} paid by sellers`, "shipments"],
    ["Your margin", rs(margin), sales ? `${Math.round((margin / sales) * 100)}% of sales · courier cost ${rs(cost)}` : "No bookings yet", "shipping"],
    [`Seller wallets${test ? " (test money)" : ""}`, rs((test ? wallets._sum.walletTestPaise : wallets._sum.walletPaise) ?? 0), `${sellers} active sellers · ${fresh} new`, "sellers"],
    ["COD you owe sellers", rs(Math.round(Number(cod._sum.amount ?? 0) * 100)), `${cod._count} delivered COD parcels not paid out`, "shipping"]];
  const todo: [number, string, string][] = [[kyc, "seller checks waiting", "kyc"], [ndr, "failed deliveries open", "shipments"], [stuck, "bookings not confirmed by the courier", "shipping"], [tickets, "support tickets waiting for you", "support"], [disputes, "weight disputes to decide", "shipping"]];
  const top = Math.max(1, ...split.map(s => s._count));
  return (<section aria-label="Business" className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map(([l, v, sub, href], i) => <Reveal key={l} i={i}><Link href={`/control/${route}/${href}`} className={`block h-full rounded-3xl p-6 transition hover:-translate-y-0.5 ${i === 0 ? "admin-hero shadow-lg shadow-brand/30" : "border border-line bg-card/80"}`}>
      <div className="flex justify-between text-sm opacity-80"><span>{l}</span><ArrowUpRight size={18} /></div><div className="mt-3 text-4xl font-bold tabular-nums">{v}</div><div className="mt-2 text-xs opacity-75">{sub}</div></Link></Reveal>)}</div>
    <div className="grid gap-4 lg:grid-cols-3">
      <Reveal i={4} className={card}><h2 className="mb-3 font-semibold">Couriers · {label}</h2>{split.length === 0 ? <p className="text-sm text-muted">No parcels booked in this period.</p> : <ul className="space-y-4">{split.sort((a, b) => b._count - a._count).map(s => <li key={s.carrierCode ?? "?"}>
        <div className="flex justify-between text-sm"><b>{COURIERS[s.carrierCode as keyof typeof COURIERS] ?? s.carrierCode ?? "Other"}</b><span className="text-muted tabular-nums">{s._count} · {rs(s._sum.chargePaise ?? 0)}</span></div>
        <div className="mt-1.5 h-2 rounded-full bg-line"><div className="h-2 rounded-full bg-brand" style={{ width: `${(s._count / top) * 100}%` }} /></div></li>)}</ul>}</Reveal>
      <Reveal i={5} className={card}><h2 className="mb-3 font-semibold">Work waiting</h2><ul className="space-y-3 text-sm">{todo.map(([n, t, h]) => <li key={t}><Link href={`/control/${route}/${h}`} className="flex items-center gap-3 rounded-2xl border border-line px-4 py-3 hover:bg-line/40">
        {n ? <AlertTriangle size={18} className="text-amber-500" /> : <CheckCircle2 size={18} className="text-brand" />}<span><b>{n}</b> {t}</span></Link></li>)}</ul></Reveal>
      <Reveal i={6} className={card}><h2 className="mb-3 font-semibold">Latest bookings</h2>{recent.length === 0 ? <p className="text-sm text-muted">No parcels booked yet.</p> : <ul className="divide-y divide-line text-sm">{recent.map(o => <li key={o.id} className="py-2.5">
        <div className="flex justify-between gap-3"><span className="truncate font-medium">{o.trackId ?? o.orderNo}</span><span className="shrink-0 tabular-nums">{rs(o.chargePaise ?? 0)}{o.costPaise != null && o.chargePaise != null && <span className="ml-1 text-xs text-muted">(+{rs(o.chargePaise - o.costPaise)})</span>}</span></div>
        <div className="truncate text-xs text-muted">{o.merchant.email} · {o.carrierName ?? o.carrierCode} · {o.status} · {fmt(o.createdAt, tz)}</div></li>)}</ul>}</Reveal></div>
  </section>);
}
