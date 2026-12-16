import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";
import { readKyc } from "@/lib/seller/kyc";
import { gstinField, stateName } from "@/lib/seller/kyc-rules";
import { istDay } from "@/lib/seller/wallet";
// Tax invoices for what sellers paid from the wallet. Wallet prices already include GST, so the tax is taken out of the amount, never added on top.
const t = (min: number, max: number) => z.string().trim().min(min).max(max);
export const companySchema = z.object({ legalName: t(3, 100), gstin: gstinField, address: t(10, 200), rate: z.number().min(0).max(28), sac: z.string().regex(/^\d{4,8}$/) });
export type Company = z.infer<typeof companySchema>;
export async function getCompany(): Promise<Company | null> { const r = companySchema.safeParse((await prisma.systemSetting.findUnique({ where: { key: "company" } }))?.value); return r.success ? r.data : null; }
export const saveCompany = (v: Company) => prisma.systemSetting.upsert({ where: { key: "company" }, update: { value: v }, create: { key: "company", value: v } });
// Same state: half CGST, half SGST. Another state: IGST. Both halves are always equal, and the parts always add up to the total.
export function splitTax(total: number, rate: number, sameState: boolean) {
  const tax = total - Math.round((total * 100) / (100 + rate)); if (!sameState) return { taxable: total - tax, cgst: 0, sgst: 0, igst: tax }; const half = Math.round(tax / 2); return { taxable: total - 2 * half, cgst: half, sgst: half, igst: 0 };
}
export const LINES: Record<string, string> = { SHIPMENT: "Courier service", REFUND: "Less: cancelled or refused bookings", RTO: "Return to seller", WEIGHT: "Weight difference" }; // corrections (ADJUST) are not a sale
export type InvoiceData = { against?: { number: string; date: string }; from: string; to: string; company: Company; buyer: { name: string; gstin?: string; address: string; city: string; state: string; pincode: string }; lines: { kind: string; count: number; paise: number }[] };
const fyOf = (day: string) => { const y = Number(day.slice(0, 4)) - (Number(day.slice(5, 7)) < 4 ? 1 : 0); return `${String(y % 100).padStart(2, "0")}-${String((y + 1) % 100).padStart(2, "0")}`; };
// One invoice per seller for everything before this month that has none yet. Safe to run again: each wallet row belongs to one invoice only.
// A seller whose refunds are higher than the charges gets none now; those rows wait for the next invoice.
// shortcut: money given back for a wrong weight has no link to its first charge, so it lowers the next invoice instead of getting a credit note.
const nextNo = async (tx: Prisma.TransactionClient, kind: "INVOICE" | "CREDIT", fy: string) => { const seq = ((await tx.invoice.aggregate({ where: { kind, fy }, _max: { seq: true } }))._max.seq ?? 0) + 1; return { kind, fy, seq, number: `${kind === "CREDIT" ? "CN" : "VR"}/${fy}/${String(seq).padStart(5, "0")}` }; };
// A refund whose charge is already on an invoice gets a credit note against that invoice (section 34 of the CGST Act), with that invoice's tax rate and states.
async function makeCredits(merchantId: string, start: Date, today: string) {
  return prisma.$transaction(async tx => { await tx.$executeRaw`SELECT pg_advisory_xact_lock(718281)`;
    const refunds = await tx.walletTxn.findMany({ where: { merchantId, test: false, invoiceId: null, kind: "REFUND", createdAt: { lt: start } }, select: { id: true, ref: true, amountPaise: true, createdAt: true } }); if (!refunds.length) return 0;
    const charges = await tx.walletTxn.findMany({ where: { merchantId, id: { in: refunds.map(r => r.ref.replace(/^refund:/, "")) }, invoiceId: { not: null } }, select: { id: true, invoice: true } }); let made = 0;
    for (const inv of new Map(charges.map(c => [c.invoice!.id, c.invoice!])).values()) { const mine = refunds.filter(r => charges.some(c => c.invoice!.id === inv.id && r.ref === `refund:${c.id}`)), total = mine.reduce((s, r) => s + r.amountPaise, 0), old = inv.data as unknown as InvoiceData;
      const tax = splitTax(total, old.company.rate, old.buyer.state === old.company.gstin.slice(0, 2)), days = mine.map(r => istDay(r.createdAt)).sort(); const data: InvoiceData = { ...old, against: { number: inv.number, date: istDay(inv.createdAt) }, from: days[0], to: days.at(-1)!, lines: [{ kind: "REFUND", count: mine.length, paise: total }] };
      const note = await tx.invoice.create({ data: { merchantId, ...(await nextNo(tx, "CREDIT", fyOf(today))), againstId: inv.id, taxablePaise: tax.taxable, cgstPaise: tax.cgst, sgstPaise: tax.sgst, igstPaise: tax.igst, totalPaise: total, data } }); await tx.walletTxn.updateMany({ where: { id: { in: mine.map(r => r.id) } }, data: { invoiceId: note.id } }); made++; }
    return made; });
}
export async function makeInvoices(now = new Date()) {
  const company = await getCompany(); if (!company) return { made: 0, credits: 0, waiting: 0 }; const today = istDay(now), start = new Date(`${today.slice(0, 7)}-01T00:00:00+05:30`);
  const where = { test: false, invoiceId: null, kind: { in: Object.keys(LINES) }, createdAt: { lt: start } }; const owners = await prisma.walletTxn.groupBy({ by: ["merchantId"], where }); let made = 0, credits = 0, waiting = 0;
  for (const { merchantId } of owners) { credits += await makeCredits(merchantId, start, today); // first, so these refunds are not also taken off the new invoice
    const k = await prisma.sellerKyc.findUnique({ where: { merchantId }, select: { status: true, dataEnc: true } }); if (k?.status !== "APPROVED") { waiting++; continue; } const { name, buyer } = (d => ({ name: d.legalName, buyer: d }))(readKyc(k.dataEnc));
    if (await prisma.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(718281)`; // one at a time, so numbers have no gaps and no row is invoiced twice
      const own = { ...where, merchantId }, sums = await tx.walletTxn.groupBy({ by: ["kind"], where: own, _sum: { amountPaise: true }, _count: true, _min: { createdAt: true } }); const total = -sums.reduce((s, x) => s + (x._sum.amountPaise ?? 0), 0); if (total <= 0) return false;
      const tax = splitTax(total, company.rate, buyer.state === company.gstin.slice(0, 2));
      const data: InvoiceData = { from: istDay(new Date(Math.min(...sums.map(x => +x._min.createdAt!)))), to: istDay(new Date(+start - 1)), company, buyer: { name, ...(buyer.gstin ? { gstin: buyer.gstin } : {}), address: buyer.address, city: buyer.city, state: buyer.state, pincode: buyer.pincode }, lines: Object.keys(LINES).flatMap(kind => { const x = sums.find(s => s.kind === kind); return x ? [{ kind, count: x._count, paise: -(x._sum.amountPaise ?? 0) }] : []; }) };
      const inv = await tx.invoice.create({ data: { merchantId, ...(await nextNo(tx, "INVOICE", fyOf(today))), taxablePaise: tax.taxable, cgstPaise: tax.cgst, sgstPaise: tax.sgst, igstPaise: tax.igst, totalPaise: total, data } });
      const n = await tx.walletTxn.updateMany({ where: own, data: { invoiceId: inv.id } }); if (n.count !== sums.reduce((s, x) => s + x._count, 0)) throw new Error("wallet changed while invoicing"); return true;
    })) made++; }
  return { made, credits, waiting };
}
export const placeOf = (d: InvoiceData) => `${d.buyer.state} ${stateName(d.buyer.state)}`;
