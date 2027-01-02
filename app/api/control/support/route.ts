import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requirePerm } from "@/lib/auth/session";
import { actionEmail, sendEmail } from "@/lib/email";
import { audit } from "@/lib/logging/audit";
// Our team answers or closes a seller's ticket. The seller gets an email with the answer's start.
const body = z.object({ id: z.string().min(5).max(40), body: z.string().trim().max(3000).default(""), close: z.boolean().default(false) }).refine(d => d.close || d.body.length >= 2, "Write an answer.");
const no = (s: number, m: string) => NextResponse.json({ success: false, error: { message: m } }, { status: s });
export async function POST(req: NextRequest) {
  const o = req.headers.get("origin"); if (o && o !== req.nextUrl.origin) return no(403, "Forbidden");
  const g = await requirePerm("sellers"); if (g.error) return g.error; const me = g.session!.user;
  const p = body.safeParse(await req.json().catch(() => null)); if (!p.success) return no(400, "Write an answer."); const d = p.data;
  const t = await prisma.supportTicket.findUnique({ where: { id: d.id }, include: { merchant: { select: { name: true, email: true } } } }); if (!t) return no(404, "Ticket not found.");
  await prisma.supportTicket.update({ where: { id: t.id }, data: { status: d.close ? "CLOSED" : "ANSWERED", ...(d.body ? { messages: { create: { fromTeam: true, author: "Vyoma Route support", body: d.body } } } : {}) } });
  await audit(me.email, d.close ? "support.close" : "support.reply", req, "ticket", t.id);
  if (d.body) { const site = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin; await sendEmail({ to: t.merchant.email, subject: `Re: ${t.subject}`, ...actionEmail({ name: t.merchant.name, heading: "We answered your question", intro: d.body.length > 300 ? d.body.slice(0, 300) + "…" : d.body, button: "Open the ticket", url: `${site}/seller#support`, note: "Reply in your seller workspace under Help and support." }) }).catch(e => console.error("[support] email failed:", (e as Error).message)); }
  return NextResponse.json({ success: true });
}
