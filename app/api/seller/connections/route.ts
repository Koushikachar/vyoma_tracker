import { sameOrigin } from "@/lib/http/request";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { encrypt, decrypt } from "@/lib/encryption/aes";
import { getMerchant } from "@/lib/seller/auth";
import { canDo } from "@/lib/seller/roles";
import { audit } from "@/lib/seller/audit";
import { wooOrders } from "@/lib/seller/woo";
import { addOrders } from "@/lib/seller/intake";
import { shopHost, shopifyOrders } from "@/lib/seller/shopify";
import { publicHttpsOrigin } from "@/lib/seller/safe-url";
import { rateLimit } from "@/lib/tracking/rate-limit";
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("connect-woo"), url: z.string().trim().max(200), key: z.string().trim().min(8).max(200), secret: z.string().trim().min(8).max(200) }),
  z.object({ action: z.literal("sync-woo") }), z.object({ action: z.literal("disconnect"), kind: z.enum(["DELHIVERY", "DELHIVERY_B2B", "XPRESSBEES", "EKART", "WOOCOMMERCE", "SHOPIFY"]) }),
  z.object({ action: z.literal("connect-shopify"), shop: z.string().trim().min(3).max(200), key: z.string().trim().min(8).max(200), secret: z.string().trim().max(200).optional() }), z.object({ action: z.literal("sync-shopify") }),
]);
const fail = (message: string, status = 400) => NextResponse.json({ success: false, error: { message } }, { status });
const ok = (x: object = {}) => NextResponse.json({ success: true, ...x });
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return new NextResponse(null, { status: 403 }); // CSRF defence in depth (cookies are also SameSite=Lax)
  const m = await getMerchant(); if (!m) return fail("Please sign in.", 401); if (!m.verified) return fail("Please verify your email first.", 403);
  if (!canDo(m.role, "connections.write")) return fail("Your role does not allow this.", 403);
  const p = body.safeParse(await req.json().catch(() => null)); if (!p.success) return fail("Please check the details."); const d = p.data;
  if (!(await rateLimit(`conn:${m.id}`, 20, 60 * 60_000))) return fail("Too many requests. Please try again later.", 429);
  try {
    if (d.action === "disconnect") { await prisma.connection.deleteMany({ where: { merchantId: m.id, kind: d.kind } }); await audit(m.id, "connection.remove", "connection", undefined, d.kind); return ok(); }
    if (d.action === "connect-woo") { const origin = await publicHttpsOrigin(d.url); await wooOrders(origin, d.key, d.secret, 1); // prove the keys work before saving
      await prisma.connection.upsert({ where: { merchantId_kind: { merchantId: m.id, kind: "WOOCOMMERCE" } }, create: { merchantId: m.id, kind: "WOOCOMMERCE", shopUrl: origin, encKey: encrypt(d.key), encSecret: encrypt(d.secret) }, update: { shopUrl: origin, encKey: encrypt(d.key), encSecret: encrypt(d.secret) } }); await audit(m.id, "connection.save", "connection", undefined, "WOOCOMMERCE"); return ok(); }
    if (d.action === "connect-shopify") { const shop = shopHost(d.shop), secret = /^shpat_/.test(d.key) ? null : d.secret || null; if (!secret && !/^shpat_/.test(d.key)) return fail("Enter the client secret too."); await shopifyOrders(shop, d.key, secret, 1); // prove the details work before saving
      const row = { shopUrl: shop, encKey: encrypt(d.key), encSecret: secret && encrypt(secret) }; await prisma.connection.upsert({ where: { merchantId_kind: { merchantId: m.id, kind: "SHOPIFY" } }, create: { merchantId: m.id, kind: "SHOPIFY", ...row }, update: row }); await audit(m.id, "connection.save", "connection", undefined, "SHOPIFY"); return ok(); }
    const kind = d.action === "sync-shopify" ? "SHOPIFY" : "WOOCOMMERCE"; const c = await prisma.connection.findUnique({ where: { merchantId_kind: { merchantId: m.id, kind } } }); if (!c?.shopUrl || (kind === "WOOCOMMERCE" && !c.encSecret)) return fail("Connect your store first.");
    const got = kind === "SHOPIFY" ? await shopifyOrders(shopHost(c.shopUrl), decrypt(c.encKey), c.encSecret && decrypt(c.encSecret)) : await wooOrders(await publicHttpsOrigin(c.shopUrl), decrypt(c.encKey), decrypt(c.encSecret!)); const r = await addOrders(m.id, m.plan, got.good, { fill: true });
    await prisma.connection.update({ where: { id: c.id }, data: { lastSyncAt: new Date() } }); await audit(m.id, kind === "SHOPIFY" ? "shopify.sync" : "woo.sync", "order", undefined, `${r.added} added`);
    return ok({ added: r.added, skipped: r.duplicates, capped: r.capped, left: got.left });
  } catch (e) { return fail((e as Error).message || "Something went wrong.", 400); }
}
