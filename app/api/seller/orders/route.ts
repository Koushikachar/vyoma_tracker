import { sameOrigin } from "@/lib/http/request";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/db/prisma";
import { getMerchant } from "@/lib/seller/auth";
import { sendTemplate, toE164, waEnabled } from "@/lib/whatsapp";
import { addOrders, OrderLimit, type NewOrder } from "@/lib/seller/intake";
import { reattemptParcel, ShipError } from "@/lib/seller/shipment";
import { audit } from "@/lib/seller/audit";
import { canDo } from "@/lib/seller/roles";
import { refreshOrder } from "@/lib/seller/refresh";
import { BOOKING } from "@/lib/seller/ship-rules";
import { parcelOf } from "@/lib/seller/parcel";
import { bucket } from "@/lib/seller/risk";
import { rateLimit } from "@/lib/tracking/rate-limit";
import { track, trackingIdSchema } from "@/lib/tracking/service";
import { DEMO_PREFIX, demoAllowed, demoCases, demoOrderRows } from "@/lib/seller/demo";
const opt = z.string().trim().max(120).optional().or(z.literal("").transform(() => undefined));
const row = z.object({ orderNo: z.string().trim().min(1).max(40), customerName: opt, phone: opt, pincode: opt,
  paymentType: z.string().trim().transform(v => (/cod|cash/i.test(v) ? "COD" : "PREPAID")).catch("PREPAID"), amount: z.coerce.number().min(0).max(10_000_000).catch(0),
  awb: trackingIdSchema.optional().or(z.literal("").transform(() => undefined)).catch(undefined), carrierCode: opt.transform(c => c?.toLowerCase() === BOOKING ? undefined : c), /* that word marks a running booking */ notifyOptIn: z.union([z.boolean(), z.string()]).optional().transform(v => v === true || /^(1|true|yes|y)$/i.test(String(v ?? ""))) });
const body = z.discriminatedUnion("action", [z.object({ action: z.literal("import"), rows: z.array(z.unknown()).min(1).max(500) }), z.object({ action: z.literal("demo") }), z.object({ action: z.literal("demo-clear") }), z.object({ action: z.literal("refresh"), id: z.string() }), z.object({ action: z.literal("link"), id: z.string() }), z.object({ action: z.literal("cod-verify"), id: z.string() }), z.object({ action: z.literal("wa-ndr"), id: z.string() }), z.object({ action: z.literal("courier-reattempt"), id: z.string() }), z.object({ action: z.literal("resolve"), id: z.string() }),
  z.object({ action: z.literal("profile"), brandName: z.string().trim().min(2).max(60), website: z.union([z.literal(""), z.string().trim().max(200).url()]).default(""), monthly: z.string().min(1).max(30), weights: z.array(z.string().max(20)).max(5).default([]), category: z.string().min(1).max(40), channels: z.array(z.string().max(30)).max(4).default([]) }),
  z.object({ action: z.literal("brand"), brandName: z.string().trim().max(60), brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/), supportContact: z.string().trim().max(120), bannerText: z.string().trim().max(120).default(""), bannerUrl: z.union([z.literal(""), z.string().trim().max(300).url().startsWith("https://")]).default("") })]);
const out = (data: object, status = 200) => NextResponse.json({ success: true, ...data }, { status });
const fail = (message: string, status = 400) => NextResponse.json({ success: false, error: { message } }, { status });
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return new NextResponse(null, { status: 403 }); // CSRF defence in depth (cookies are also SameSite=Lax)
  const m = await getMerchant(); if (!m) return fail("Please sign in.", 401); if (!m.verified) return fail("Please verify your email first.", 403); // every query below is scoped to m.id (tenant isolation)
  const p = body.safeParse(await req.json().catch(() => null)); if (!p.success) return fail("Invalid request.");
  const d = p.data;
  const PERM = { import: "orders.write", demo: "orders.write", "demo-clear": "orders.write", refresh: "orders.write", link: "orders.write", "cod-verify": "ndr.write", "wa-ndr": "ndr.write", "courier-reattempt": "ndr.write", resolve: "ndr.write", brand: "brand.write", profile: "brand.write" } as const;
  if (!canDo(m.role, PERM[d.action])) return fail("Your role does not allow this.", 403); // roles are checked on the server for every action
  if (d.action === "demo" && !demoAllowed(m.ownerEmail)) return fail("Demo data is not available for this account.", 403);
  if (d.action === "demo") { // sample orders to explore the product; safe to run twice (duplicates are skipped) and removable in one click
    let added = 0; try { added = (await addOrders(m.id, m.plan, demoOrderRows(m.id))).added; } catch (e) { if (e instanceof OrderLimit) return fail(`${e.message} There is no room for the demo orders.`, 402); throw e; }
    const ids = new Map<string, string>(((await prisma.order.findMany({ where: { merchantId: m.id, orderNo: { startsWith: DEMO_PREFIX } }, select: { id: true, orderNo: true } })) as { id: string; orderNo: string }[]).map(o => [o.orderNo, o.id] as [string, string]));
    const have2 = new Set(((await prisma.ndrCase.findMany({ where: { merchantId: m.id, orderId: { in: [...ids.values()] } }, select: { orderId: true } })) as { orderId: string }[]).map(c => c.orderId));
    const cases = demoCases(m.id, ids).filter(c => !have2.has(c.orderId)); if (cases.length) await prisma.ndrCase.createMany({ data: cases });
    const d1 = await prisma.order.findFirst({ where: { merchantId: m.id, orderNo: `${DEMO_PREFIX}1009` }, select: { id: true, awb: true } });
    if (d1?.awb && !(await prisma.weightCharge.findFirst({ where: { orderId: d1.id } }))) await prisma.weightCharge.create({ data: { merchantId: m.id, orderId: d1.id, awb: d1.awb, declaredKg: 0.5, chargedKg: 1.5, paise: 4200, adminNote: "Demo: the courier weighed 1.5 kg" } });
    await audit(m.id, "orders.demo", "order", undefined, `${added} demo orders`); return out({ added });
  }
  if (d.action === "demo-clear") { const gone = await prisma.order.findMany({ where: { merchantId: m.id, orderNo: { startsWith: DEMO_PREFIX } }, select: { id: true } }); await prisma.weightCharge.deleteMany({ where: { merchantId: m.id, orderId: { in: gone.map(o => o.id) } } }); const res = await prisma.order.deleteMany({ where: { merchantId: m.id, orderNo: { startsWith: DEMO_PREFIX } } }); await audit(m.id, "orders.demo_clear", "order", undefined, `${res.count} removed`); return out({ removed: res.count }); }
  if (d.action === "import") {
    const good = d.rows.map(r => row.safeParse(r)).flatMap((r, i) => (r.success ? [{ ...r.data, parcel: parcelOf(d.rows[i]) }] : []));
    if (!good.length) return fail("No valid rows. Each row needs an order number (column: order_no).");
    let r; try { r = await addOrders(m.id, m.plan, good as NewOrder[]); } catch (e) { if (e instanceof OrderLimit) return fail(`${e.message} Nothing was added.`, 402); throw e; }
    await audit(m.id, "orders.import", "order", undefined, `${r.added} added`); return out({ added: r.added, skipped: d.rows.length - r.added, invalid: d.rows.length - good.length, duplicates: r.duplicates });
  }
  if (d.action === "profile") { const { action: _, brandName, ...profile } = d; await prisma.merchant.update({ where: { id: m.id }, data: { brandName, profile } }); await audit(m.id, "profile.update"); return out({}); }
  if (d.action === "brand") { if (m.plan === "FREE") return fail("Branded tracking is part of the Growth plan.", 402); await prisma.merchant.update({ where: { id: m.id }, data: { brandName: d.brandName || null, brandColor: d.brandColor, supportContact: d.supportContact || null, bannerText: d.bannerText || null, bannerUrl: d.bannerText && d.bannerUrl ? d.bannerUrl : null } }); await audit(m.id, "brand.update"); return out({}); }
  if (d.action === "resolve") { const n = await prisma.ndrCase.updateMany({ where: { id: d.id, merchantId: m.id }, data: { status: "RESOLVED", resolvedAt: new Date() } }); if (n.count) await audit(m.id, "ndr.resolve", "ndrCase", d.id); return n.count ? out({}) : fail("Case not found.", 404); }
  if (d.action === "wa-ndr" || d.action === "courier-reattempt") {
    if (m.plan === "FREE") return fail("NDR actions are part of the Growth plan.", 402);
    const c = await prisma.ndrCase.findFirst({ where: { id: d.id, merchantId: m.id }, include: { order: true } }); if (!c) return fail("Case not found.", 404);
    if (d.action === "wa-ndr") {
      const tpl = process.env.WHATSAPP_TEMPLATE_NDR, to = toE164(c.order.phone); if (!waEnabled() || !tpl) return fail("WhatsApp is not set up yet.", 503); if (!to) return fail("This customer's phone is not a valid Indian mobile number.");
      if (!(await rateLimit(`wa:${m.id}`, 30, 3600_000))) return fail("Message limit reached. Please try again later.", 429);
      const token = c.order.trackToken ?? randomBytes(12).toString("base64url"); if (!c.order.trackToken) await prisma.order.update({ where: { id: c.orderId }, data: { trackToken: token } });
      try { await sendTemplate(to, tpl, [c.order.customerName?.split(" ")[0] || "there", c.order.orderNo, m.brandName || m.name, `${process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin}/t/${token}`]); await audit(m.id, "whatsapp.ndr", "ndrCase", d.id); return out({}); }
      catch (e) { console.error("[whatsapp]", (e as Error).message); return fail("WhatsApp could not send the message. Check your template and the number.", 502); }
    }
    let done: string; try { done = await reattemptParcel(m.id, c.orderId, c.customerChoice, c.customerNote); } catch (e) { if (e instanceof ShipError) return fail(e.message, e.status); throw e; }
    await prisma.ndrCase.update({ where: { id: c.id }, data: { courierAction: done, courierActionAt: new Date() } }); await audit(m.id, "ndr.courier_action", "ndrCase", c.id, c.customerChoice ?? undefined); return out({});
  }
  const o = await prisma.order.findFirst({ where: { id: d.id, merchantId: m.id } }); if (!o) return fail("Order not found.", 404);
  if (d.action === "link") { if (m.plan === "FREE") return fail("Customer tracking links are part of the Growth plan.", 402); const token = o.trackToken ?? randomBytes(12).toString("base64url"); if (!o.trackToken) await prisma.order.update({ where: { id: o.id }, data: { trackToken: token } });
    return out({ url: `${process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin}/t/${token}` }); }
  if (d.action === "cod-verify") {
    if (m.plan === "FREE") return fail("COD verification is part of the Growth plan.", 402);
    const tpl = process.env.WHATSAPP_TEMPLATE_COD, to = toE164(o.phone); if (!waEnabled() || !tpl) return fail("WhatsApp is not set up yet.", 503);
    if (o.paymentType !== "COD") return fail("Only COD orders need verification."); if (!to) return fail("Add a valid 10-digit Indian mobile number to this order first."); if (o.codStatus !== "NOT_SENT") return fail("A confirmation was already sent for this order.");
    if (!(await rateLimit(`wa:${m.id}`, 30, 3600_000))) return fail("Message limit reached. Please try again later.", 429);
    try { await sendTemplate(to, tpl, [o.customerName?.split(" ")[0] || "there", o.orderNo, m.brandName || m.name, String(Number(o.amount))], [`cod:confirm:${o.id}`, `cod:cancel:${o.id}`]); await prisma.order.update({ where: { id: o.id }, data: { codStatus: "SENT" } }); await audit(m.id, "whatsapp.cod_verify", "order", o.id); return out({}); }
    catch (e) { console.error("[whatsapp]", (e as Error).message); return fail("WhatsApp could not send the message. Check your template and the number.", 502); }
  }
  if (!o.awb) return fail("Add a tracking number (AWB) to this order first.");
  if (!(await rateLimit(`seller-refresh:${m.id}`, 30, 60_000))) return fail("Too many refreshes. Please wait a minute.", 429);
  try { const status = await refreshOrder(o); return out({ status }); }
  catch { return fail("The carrier could not be reached for this number. Try again shortly.", 502); }
}
