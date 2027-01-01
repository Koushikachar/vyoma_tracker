import { redirect } from "next/navigation";
import PrintButton from "@/components/PrintButton";
import { prisma } from "@/lib/db/prisma";
import { fmtDateTime } from "@/lib/format";
import { getMerchant } from "@/lib/seller/auth";
export const dynamic = "force-dynamic"; export const metadata = { title: "Pickup manifest", robots: { index: false } };
// The list the seller hands to the courier's pickup person: every booked parcel not collected yet, one table per courier, with a signature line.
export default async function Manifest() {
  const m = await getMerchant(); if (!m?.verified) redirect("/seller/login");
  const rows = await prisma.order.findMany({ where: { merchantId: m.id, viaWallet: true, awb: { not: null }, status: "NEW" }, orderBy: { createdAt: "asc" }, take: 500, select: { id: true, orderNo: true, awb: true, trackId: true, carrierName: true, customerName: true, pincode: true, paymentType: true, amount: true } });
  const groups = [...new Set(rows.map(r => r.carrierName ?? "Courier"))].map(c => [c, rows.filter(r => (r.carrierName ?? "Courier") === c)] as const);
  return (<div className="mx-auto max-w-4xl px-4 py-8 print:p-0"><div className="mb-4 flex items-center justify-between gap-3 print:hidden"><p className="text-sm text-muted">Parcels booked and waiting for pickup. Print one copy for each courier.</p><PrintButton /></div>
    <article className="bg-white p-6 text-sm text-[#0b0f4a] sm:p-8 print:p-0"><h1 className="text-2xl font-bold">Pickup manifest</h1><p className="mt-1">{m.brandName || m.name} · {fmtDateTime(new Date().toISOString())}</p>
      {!groups.length ? <p className="mt-8">No parcels are waiting for pickup.</p> : groups.map(([c, list]) => <section key={c} className="mt-8 break-inside-avoid"><h2 className="text-lg font-bold">{c}: {list.length} parcel{list.length > 1 ? "s" : ""}</h2>
        <table className="mt-2 w-full border-collapse text-left"><thead><tr className="border-b-2 border-[#0b0f4a]">{["#", "Courier number", "Our number", "Order", "Customer", "Pincode", "Collect (COD)"].map(h => <th key={h} className="py-1.5 pr-3 font-semibold">{h}</th>)}</tr></thead>
          <tbody>{list.map((r, i) => <tr key={r.id} className="border-b border-[#d8dbe8]"><td className="py-1.5 pr-3">{i + 1}</td><td className="py-1.5 pr-3 font-mono">{r.awb}</td><td className="py-1.5 pr-3 font-mono">{r.trackId ?? ""}</td><td className="py-1.5 pr-3">{r.orderNo}</td><td className="py-1.5 pr-3">{r.customerName ?? ""}</td><td className="py-1.5 pr-3">{r.pincode ?? ""}</td><td className="py-1.5 pr-3 tabular-nums">{r.paymentType === "COD" ? `₹${Number(r.amount).toLocaleString("en-IN")}` : "Prepaid"}</td></tr>)}</tbody></table>
        <div className="mt-6 grid grid-cols-2 gap-10"><p className="border-t border-[#0b0f4a] pt-1">Handed over by (name, signature)</p><p className="border-t border-[#0b0f4a] pt-1">Received by {c} (name, signature, date)</p></div></section>)}</article></div>);
}
