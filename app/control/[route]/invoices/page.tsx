import InvoicesAdmin from "@/components/admin/InvoicesAdmin";
import { pageGuard } from "@/lib/auth/guard";
import { prisma } from "@/lib/db/prisma";
import { getCompany, placeOf, type InvoiceData } from "@/lib/seller/invoice";
export const dynamic = "force-dynamic";
export default async function P({ params }: { params: Promise<{ route: string }> }) {
  const { route } = await params; await pageGuard(route, "sellers"); const [company, rows] = await Promise.all([getCompany(), prisma.invoice.findMany({ orderBy: { createdAt: "desc" }, take: 2000 })]);
  return <div className="mx-auto w-full max-w-6xl p-5 md:p-8"><h1 className="text-3xl font-bold">GST invoices</h1><p className="mb-6 mt-1 text-sm text-muted">One invoice per seller and month, for everything paid from the wallet. Refunds of an earlier month get a credit note.</p>
    <InvoicesAdmin route={route} company={company} rows={rows.map(i => { const d = i.data as unknown as InvoiceData; return { id: i.id, number: i.number, credit: i.kind === "CREDIT", against: d.against?.number ?? "", date: i.createdAt.toISOString(), buyer: d.buyer.name, gstin: d.buyer.gstin ?? "", place: placeOf(d), rate: d.company.rate, sac: d.company.sac, taxable: i.taxablePaise, cgst: i.cgstPaise, sgst: i.sgstPaise, igst: i.igstPaise, total: i.totalPaise }; })} /></div>;
}
