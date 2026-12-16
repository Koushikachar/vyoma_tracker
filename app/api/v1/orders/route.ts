import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { authenticate, err, ok, view } from "@/lib/seller/v1";
import { addOrders, OrderLimit } from "@/lib/seller/intake";
import { parcelOf } from "@/lib/seller/parcel";
import { trackingIdSchema } from "@/lib/tracking/service";
export const dynamic = "force-dynamic";
const site = (req: NextRequest) => process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;
const STATUS = ["NEW", "IN_TRANSIT", "NDR", "DELIVERED", "RTO"];
// GET /api/v1/orders?limit=25&cursor=<id>&status=NDR  ->  { data: [...], next_cursor }
export async function GET(req: NextRequest) {
  const a = await authenticate(req); if ("res" in a) return a.res; const { merchantId, rid } = a.ctx; const q = req.nextUrl.searchParams;
  const limit = Math.min(100, Math.max(1, Number(q.get("limit")) || 25)), cursor = q.get("cursor"), status = q.get("status");
  if (status && !STATUS.includes(status)) return err(rid, 400, "invalid_request", `status must be one of ${STATUS.join(", ")}`);
  const rows = await prisma.order.findMany({ where: { merchantId, ...(status ? { status } : {}) }, orderBy: { id: "asc" }, take: limit + 1, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) });
  const page = rows.slice(0, limit); return ok(rid, { data: page.map(o => ({ id: o.id, ...view(o, site(req)) })), next_cursor: rows.length > limit ? page.at(-1)!.id : null });
}
const row = z.object({ order_no: z.string().trim().min(1).max(40), customer_name: z.string().trim().max(120).optional(), phone: z.string().trim().max(20).optional(), pincode: z.string().trim().max(10).optional(),
  payment_type: z.enum(["COD", "PREPAID"]), amount: z.number().min(0).max(10_000_000), awb: trackingIdSchema.optional(), whatsapp_consent: z.boolean().optional(),
  address: z.string().trim().min(10).max(200).optional(), city: z.string().trim().min(2).max(60).optional(), state: z.string().trim().min(2).max(60).optional(), product: z.string().trim().min(2).max(120).optional(), quantity: z.number().int().min(1).max(1000).optional(),
  weight_kg: z.number().min(0.01).max(10_000).optional(), length_cm: z.number().min(1).max(300).optional(), width_cm: z.number().min(1).max(300).optional(), height_cm: z.number().min(1).max(300).optional(), gst_percent: z.number().min(0).max(40).optional() });
// POST /api/v1/orders  { "orders": [ { order_no, payment_type, amount, ... } ] }  (up to 100). Repeating an order_no is ignored, so retries are safe.
export async function POST(req: NextRequest) {
  const a = await authenticate(req); if ("res" in a) return a.res; const { merchantId, plan, rid } = a.ctx;
  const p = z.object({ orders: z.array(row).min(1).max(100) }).safeParse(await req.json().catch(() => null)); if (!p.success) return err(rid, 400, "invalid_request", "Body must be { orders: [...] } with 1 to 100 valid orders.");
  let r; try { r = await addOrders(merchantId, plan, p.data.orders.map(o => ({ orderNo: o.order_no, customerName: o.customer_name, phone: o.phone, pincode: o.pincode, paymentType: o.payment_type, amount: o.amount, awb: o.awb, notifyOptIn: o.whatsapp_consent === true,
    parcel: parcelOf({ ...o, qty: o.quantity, weightKg: o.weight_kg, l: o.length_cm, b: o.width_cm, h: o.height_cm, gst: o.gst_percent }) }))); } catch (e) { if (e instanceof OrderLimit) return err(rid, 402, "limit_reached", e.message); throw e; }
  return ok(rid, { data: { created: r.added, duplicates: r.duplicates } }, 201);
}
