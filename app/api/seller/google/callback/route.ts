import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/password";
import { clientIp } from "@/lib/http/request";
import { rateLimit } from "@/lib/tracking/rate-limit";
import { startSellerSession } from "@/lib/seller/auth";
import { googleEnabled, googleProfile, siteUrl, VERIFIER_COOKIE } from "@/lib/seller/google";
// Step 2: Google sends the seller back here. Existing owner/teammate accounts sign in; a new email gets a new, already-verified workspace.
export async function GET(req: NextRequest) {
  const site = siteUrl(req.nextUrl.origin); const q = req.nextUrl.searchParams;
  const back = (path: string) => { const r = NextResponse.redirect(new URL(path, site)); r.cookies.delete({ name: VERIFIER_COOKIE, path: "/api/seller/google" }); return r; };
  const fail = (code: string) => back(`/seller/login?error=${code}`);
  if (!googleEnabled()) return fail("google_off");
  const verifier = req.cookies.get(VERIFIER_COOKIE)?.value, code = q.get("code");
  if (!verifier || !code) return fail(/access_denied/.test(q.get("error") ?? "") ? "google_cancelled" : "google_failed");
  if (!(await rateLimit(`seller-google:${clientIp(req)}`, 20, 10 * 60_000))) return fail("rate");
  const g = await googleProfile(code, verifier); if (!g) return fail("google_failed");

  const m = await prisma.merchant.findUnique({ where: { email: g.email } });
  if (m) {
    if (m.suspendedAt) return fail("suspended");
    if (m.mfaEnabledAt) return fail("mfa"); // Google must not bypass the account's own second step
    if (!m.emailVerifiedAt) await prisma.$transaction([ // whoever signed up never proved they own this email: their password and sessions stop working here
      prisma.merchant.update({ where: { id: m.id }, data: { emailVerifiedAt: new Date(), passwordHash: hashPassword(randomBytes(32).toString("base64url")) } }), prisma.merchantSession.deleteMany({ where: { merchantId: m.id } })]);
    await startSellerSession(m.id); return back("/seller");
  }
  const t = await prisma.teamMember.findUnique({ where: { email: g.email }, include: { merchant: true } });
  if (t) {
    if (t.status !== "ACTIVE" || t.merchant.suspendedAt) return fail("suspended");
    if (t.mfaEnabledAt) return fail("mfa");
    await startSellerSession(t.merchantId, t.id); return back("/seller");
  }
  // New seller: unusable random password; they can set one later with "Forgot your password?".
  const n = await prisma.merchant.create({ data: { name: g.name, email: g.email, passwordHash: hashPassword(randomBytes(32).toString("base64url")), emailVerifiedAt: new Date() } });
  await startSellerSession(n.id); return back("/seller");
}
