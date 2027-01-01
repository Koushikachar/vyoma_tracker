import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/http/request";
import { getMerchant } from "@/lib/seller/auth";
import { mergeLabels } from "@/lib/seller/labels";
import { canDo } from "@/lib/seller/roles";
import { parcelLabel, ShipError } from "@/lib/seller/shipment";
import { rateLimit } from "@/lib/tracking/rate-limit";
export const maxDuration = 60;
// Many labels as one PDF. Each order is checked the same way as a single label (it must be this seller's wallet parcel).
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return new NextResponse(null, { status: 403 }); const fail = (message: string, status = 400) => NextResponse.json({ success: false, error: { message } }, { status });
  const m = await getMerchant(); if (!m) return fail("Please sign in.", 401); if (!m.verified || !canDo(m.role, "orders.write")) return fail("Your role does not allow this.", 403);
  const p = z.object({ ids: z.array(z.string().min(5).max(40)).min(1).max(25) }).safeParse(await req.json().catch(() => null)); if (!p.success) return fail("Choose up to 25 parcels."); // hosts cap one answer at about 4.5 MB
  if (!(await rateLimit(`labels:${m.id}`, 10, 60_000))) return fail("Too many requests. Please wait a minute.", 429);
  const labels = await Promise.all([...new Set(p.data.ids)].map(id => parcelLabel(m.id, id).catch(e => { if (e instanceof ShipError) return null; throw e; })));
  const pdf = await mergeLabels(labels.filter(l => l !== null)); if (!pdf) return fail("No label could be loaded. Please try again in a minute.", 502);
  return new NextResponse(new Uint8Array(pdf), { headers: { "content-type": "application/pdf", "cache-control": "no-store", "x-missing": String(labels.filter(l => !l).length) } });
}
