import { PDFDocument } from "pdf-lib";
import type { Label } from "@/lib/seller/couriers";
// One PDF with many labels, whatever each courier sends: a link to a PDF, the PDF itself, or pictures (Delhivery B2B).
const MAX_BYTES = 5_000_000;
async function pdfFromUrl(u: string) { // the links come from the couriers' own answers; still: https only, size capped, must really be a PDF
  if (!/^https:\/\//.test(u)) return null; const r = await fetch(u, { redirect: "follow", signal: AbortSignal.timeout(15_000), cache: "no-store" }).catch(() => null); if (!r?.ok) return null;
  const b = Buffer.from(await r.arrayBuffer()); return b.length <= MAX_BYTES && b.subarray(0, 5).toString() === "%PDF-" ? b : null;
}
export async function mergeLabels(labels: Label[]) {
  const out = await PDFDocument.create(); let added = 0;
  for (const l of labels) {
    const bytes = l.pdf ? Buffer.from(l.pdf, "base64") : l.url ? await pdfFromUrl(l.url) : null;
    if (bytes) { const src = await PDFDocument.load(bytes).catch(() => null); if (src) { for (const p of await out.copyPages(src, src.getPageIndices())) out.addPage(p); added++; } continue; }
    for (const img of l.images ?? []) { const png = await out.embedPng(Buffer.from(img, "base64")).catch(() => null); if (!png) continue; const page = out.addPage([png.width, png.height]); page.drawImage(png, { x: 0, y: 0, width: png.width, height: png.height }); added++; }
  }
  return added ? Buffer.from(await out.save()) : null;
}
