import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { sameOrigin } from "@/lib/http/request";
import { getMerchant } from "@/lib/seller/auth";
import { rateLimit } from "@/lib/tracking/rate-limit";
// Seller support tickets: open one, write in it, close it. Anyone in the workspace may ask for help.
const CATEGORIES = ["SHIPMENT", "PICKUP", "WALLET", "WEIGHT", "COD", "ACCOUNT", "OTHER"] as const;
const text = z.string().trim().min(5).max(3000), id = z.string().min(5).max(40);
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("open"), subject: z.string().trim().min(3).max(120), category: z.enum(CATEGORIES), orderRef: z.string().trim().max(60).optional(), body: text }),
  z.object({ action: z.literal("reply"), id, body: text }), z.object({ action: z.literal("close"), id }),
]);
const fail = (message: string, status = 400) => NextResponse.json({ success: false, error: { message } }, { status });
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail("Forbidden", 403);
  const m = await getMerchant(); if (!m) return fail("Please sign in.", 401);
  const p = body.safeParse(await req.json().catch(() => null)); if (!p.success) return fail("Please write a subject and at least a few words."); const d = p.data;
  if (!(await rateLimit(`support:${m.id}`, 20, 60 * 60_000))) return fail("Too many messages. Please try again later.", 429);
  const author = m.userName || m.email;
  if (d.action === "open") {
    if ((await prisma.supportTicket.count({ where: { merchantId: m.id, status: { not: "CLOSED" } } })) >= 20) return fail("You have 20 open tickets. Please close some first.");
    const t = await prisma.supportTicket.create({ data: { merchantId: m.id, subject: d.subject, category: d.category, orderRef: d.orderRef || null, messages: { create: { author, body: d.body } } } }); return NextResponse.json({ success: true, id: t.id });
  }
  const t = await prisma.supportTicket.findFirst({ where: { id: d.id, merchantId: m.id } }); if (!t) return fail("Ticket not found.", 404);
  if (d.action === "close") { await prisma.supportTicket.update({ where: { id: t.id }, data: { status: "CLOSED" } }); return NextResponse.json({ success: true }); }
  await prisma.supportTicket.update({ where: { id: t.id }, data: { status: "OPEN", messages: { create: { author, body: d.body } } } }); return NextResponse.json({ success: true }); // a closed ticket opens again when the seller writes
}
