import { sameOrigin } from "@/lib/http/request";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getMerchant } from "@/lib/seller/auth";
import { canDo } from "@/lib/seller/roles";
import { BOXES_MAX, COURIER_CODES, phone10 } from "@/lib/seller/ship-rules";
import { bookParcel, cancelParcel, parcelLabel, quoteParcel, recheckParcel, ShipError } from "@/lib/seller/shipment";
import { bookReturn, quoteReturn } from "@/lib/seller/returns";
import { PickupError, schedulePickup } from "@/lib/seller/pickups";
import { rateLimit } from "@/lib/tracking/rate-limit";
export const maxDuration = 60; // couriers can take 20 seconds to book
const t = (max: number, min = 1) => z.string().trim().min(min).max(max), num = (max: number, min: number) => z.number().finite().min(min).max(max), id = z.string().min(5).max(40), size = { l: num(300, 1), b: num(300, 1), h: num(300, 1) };
const parcel = { pickupId: id, pincode: z.string().regex(/^[1-9]\d{5}$/), cod: z.boolean(), amount: num(10_000_000, 1), weightKg: num(10_000, 0.01), ...size, boxes: z.array(z.object({ n: z.number().int().min(1).max(BOXES_MAX), ...size })).min(1).max(10).optional() }; // boxes present = B2B
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("quote"), ...parcel }),
  z.object({ action: z.literal("book"), ...parcel, price: num(1_000_000, 0), carrier: z.enum(COURIER_CODES), service: t(20), orderNo: t(40), name: t(60, 2), phone: z.string().transform(phone10).pipe(z.string()), address: t(200, 10), city: t(60, 2), state: t(60, 2), product: t(120, 2), qty: z.number().int().min(1).max(1000), gst: num(40, 0).optional(), invoiceNo: t(40).optional(),
    invoiceFile: z.string().max(4_100_000).regex(/^[A-Za-z0-9+/]+={0,2}$/).optional(), // base64, up to 3 MB: hosts limit one request to about 4.5 MB
    eway: z.string().trim().regex(/^\d{12}$/).optional(), buyerGst: z.string().trim().toUpperCase().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/).optional() }),
  z.object({ action: z.literal("cancel"), id }), z.object({ action: z.literal("label"), id }), z.object({ action: z.literal("recheck"), id }), z.object({ action: z.literal("return-quote"), id }), z.object({ action: z.literal("pickup"), pickupId: id, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }), z.object({ action: z.literal("return-book"), id, price: num(1_000_000, 0) }),
]);
const out = (x: object) => NextResponse.json({ success: true, ...x }); const fail = (message: string, status = 400, extra: object = {}) => NextResponse.json({ success: false, error: { message }, ...extra }, { status });
// Only checks who is asking and what they sent. Everything about the parcel and the money is in lib/seller/shipment.ts.
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return new NextResponse(null, { status: 403 }); // CSRF defence in depth (cookies are also SameSite=Lax)
  const m = await getMerchant(); if (!m) return fail("Please sign in.", 401); if (!m.verified) return fail("Please verify your email first.", 403);
  if (!canDo(m.role, "orders.write")) return fail("Your role does not allow this.", 403);
  const p = body.safeParse(await req.json().catch(() => null)); if (!p.success) return fail(`Please check: ${[...new Set(p.error.issues.map(i => String(i.path[0] ?? "details")))].join(", ")}.`); const d = p.data;
  if (!(await rateLimit(`ship:${m.id}`, 30, 60_000))) return fail("Too many requests. Please wait a minute.", 429);
  try {
    if (d.action === "quote") return out({ quotes: await quoteParcel(m, d) }); if (d.action === "book") return out(await bookParcel(m, d));
    if (d.action === "cancel") return out(await cancelParcel(m.id, d.id)); if (d.action === "label") return out(await parcelLabel(m.id, d.id)); if (d.action === "return-quote") return out(await quoteReturn(m, d.id)); if (d.action === "pickup") { try { return out(await schedulePickup(m.id, d.pickupId, d.date)); } catch (e) { if (e instanceof PickupError) return fail(e.message, e.status); throw e; } } if (d.action === "return-book") return out(await bookReturn(m, d.id, d.price)); return out(await recheckParcel(m.id, d.id));
  } catch (e) { if (!(e instanceof ShipError)) throw e; return fail(e.message, e.status, e.extra); }
}
