import PrintButton from "@/components/PrintButton";
import Logo from "@/components/Logo";
import { fmtDate } from "@/lib/format";
import { LINES, placeOf, type InvoiceData } from "@/lib/seller/invoice";
type Inv = { number: string; createdAt: Date; taxablePaise: number; cgstPaise: number; sgstPaise: number; igstPaise: number; totalPaise: number; data: unknown };
const rs = (p: number) => `${p < 0 ? "−" : ""}₹${(Math.abs(p) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
// One printable tax invoice. Always black on white, so the PDF looks the same for everyone.
export default function InvoiceDoc({ inv }: { inv: Inv }) {
  const d = inv.data as InvoiceData, c = d.company, b = d.buyer; const half = c.rate / 2, day = (s: string) => fmtDate(`${s}T06:00:00Z`);
  const tax: [string, number][] = inv.igstPaise ? [[`IGST ${c.rate}%`, inv.igstPaise]] : [[`CGST ${half}%`, inv.cgstPaise], [`SGST/UTGST ${half}%`, inv.sgstPaise]];
  return (<div className="mx-auto max-w-3xl px-4 py-8 print:p-0"><div className="mb-4 flex justify-end print:hidden"><PrintButton /></div>
    <article className="rounded-2xl border border-[#d8dbe8] bg-white p-6 text-sm text-[#0b0f4a] sm:p-10 print:rounded-none print:border-0 print:p-0">
      <div className="flex flex-wrap items-start justify-between gap-6"><span className="flex items-center gap-2 font-display text-xl font-bold"><Logo size={36} word={false} />Vyoma Route</span><div className="sm:text-right"><h1 className="text-2xl font-bold">{d.against ? "Credit note" : "Tax invoice"}</h1><p className="mt-1"><b>{inv.number}</b></p><p>Date {fmtDate(inv.createdAt.toISOString())}</p>{d.against && <p>Against invoice {d.against.number} of {day(d.against.date)}</p>}</div></div>
      <div className="mt-8 grid gap-6 sm:grid-cols-2"><div><h2 className="font-bold">From</h2><p className="mt-1">{c.legalName}<br />{c.address}<br />GSTIN {c.gstin}</p></div><div><h2 className="font-bold">Billed to</h2><p className="mt-1">{b.name}<br />{b.address}, {b.city} {b.pincode}<br />{b.gstin ? `GSTIN ${b.gstin}` : "Not registered for GST"}<br />Place of supply: {placeOf(d)}</p></div></div>
      <p className="mt-8">Courier services (SAC {c.sac}), {day(d.from)} to {day(d.to)}. Prices include GST.</p>
      <table className="mt-3 w-full"><thead><tr className="border-y border-[#d8dbe8] text-left"><th className="py-2 font-semibold">What</th><th className="py-2 text-right font-semibold">Entries</th><th className="py-2 text-right font-semibold">Amount, with GST</th></tr></thead><tbody>{d.lines.map(l => <tr key={l.kind} className="border-b border-[#eceef6]"><td className="py-2">{d.against ? "Cancelled or refused bookings" : LINES[l.kind]}</td><td className="py-2 text-right tabular-nums">{l.count}</td><td className="py-2 text-right tabular-nums">{rs(l.paise)}</td></tr>)}</tbody></table>
      <dl className="ml-auto mt-6 max-w-xs space-y-2">{([["Taxable value", inv.taxablePaise], ...tax] as [string, number][]).map(([l, v]) => <div key={l} className="flex justify-between gap-6"><dt>{l}</dt><dd className="tabular-nums">{rs(v)}</dd></div>)}<div className="flex justify-between gap-6 border-t border-[#d8dbe8] pt-2 text-base font-bold"><dt>Total</dt><dd className="tabular-nums">{rs(inv.totalPaise)}</dd></div></dl>
      <p className="mt-10 text-xs">{d.against ? "Returned to" : "Paid from"} the Vyoma Route wallet. Tax is not payable on reverse charge. This {d.against ? "credit note" : "invoice"} is made by computer and needs no signature.</p></article></div>);
}
