import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requirePerm } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";
import { emailLayout, sendEmail } from "@/lib/email";
import { decrypt } from "@/lib/encryption/aes";
import { audit } from "@/lib/logging/audit";
import { audit as sellerAudit } from "@/lib/seller/audit";
import { rateLimit } from "@/lib/tracking/rate-limit";
const id = z.string().min(5).max(40), no = (s: number, m: string) => NextResponse.json({ success: false, error: { message: m } }, { status: s });
const body = z.object({ current: z.string().min(1).max(200), merchantId: id, version: z.string().uuid(), approve: z.boolean(), reason: z.string().trim().max(200).default("") });
// One paper, shown only to an admin. Every look is written to the audit log.
export async function GET(req: NextRequest) {
  const g = await requirePerm("sellers"); if (g.error) return g.error; const q = z.object({ id, doc: z.enum(["pan", "proof"]) }).safeParse(Object.fromEntries(req.nextUrl.searchParams)); if (!q.success) return no(400, "Invalid request.");
  const k = await prisma.sellerKyc.findUnique({ where: { merchantId: q.data.id }, select: { panDocEnc: q.data.doc === "pan", proofDocEnc: q.data.doc === "proof" } }); const enc = k?.panDocEnc ?? k?.proofDocEnc; if (!enc) return no(404, "Not found.");
  await audit(g.session!.user.email, `kyc.view.${q.data.doc}`, req, "merchant", q.data.id);
  return new NextResponse(Buffer.from(decrypt(enc), "base64"), { headers: { "content-type": "image/jpeg", "cache-control": "no-store", "content-security-policy": "default-src 'none'; sandbox" } });
}
export async function POST(req: NextRequest) {
  const o = req.headers.get("origin"); if (o && o !== req.nextUrl.origin) return no(403, "Forbidden");
  const g = await requirePerm("sellers"); if (g.error) return g.error; const me = g.session!.user; if (!(await rateLimit(`kyc-admin:${me.id}`, 60, 900_000))) return no(429, "Too many attempts.");
  const p = body.safeParse(await req.json().catch(() => null)); if (!p.success) return no(400, "Invalid request."); const a = p.data; if (!a.approve && a.reason.length < 5) return no(400, "Tell the seller what to fix.");
  const self = await prisma.adminUser.findUnique({ where: { id: me.id } }); if (!self || !verifyPassword(a.current, self.passwordHash)) { await audit(me.email, "kyc.decide.denied", req); return no(403, "Your password is incorrect."); }
  const n = await prisma.sellerKyc.updateMany({ where: { merchantId: a.merchantId, version: a.version }, data: { status: a.approve ? "APPROVED" : "REJECTED", reason: a.approve ? null : a.reason, decidedAt: new Date(), decidedBy: me.email } }); if (!n.count) return no(409, "The seller changed the details since you opened this page. Please reload and check again."); // never approve papers nobody looked at
  await audit(me.email, a.approve ? "kyc.approved" : "kyc.rejected", req, "merchant", a.merchantId); await sellerAudit(a.merchantId, a.approve ? "kyc.approved" : "kyc.rejected", "merchant", a.merchantId);
  const m = await prisma.merchant.findUnique({ where: { id: a.merchantId }, select: { email: true } }); const text = a.approve ? "Your business details are approved. You can book parcels now." : `We could not approve your business details yet. Please fix this and send them again: ${a.reason}`;
  if (m) await sendEmail({ to: m.email, subject: a.approve ? "Your account is approved" : "Please check your business details", text, html: emailLayout(a.approve ? "You are ready to ship" : "One more step", `<p>${text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)}</p>`) }).catch(e => console.error("[kyc] email", (e as Error).message));
  return NextResponse.json({ success: true });
}
