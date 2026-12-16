import { sameOrigin } from "@/lib/http/request";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { encrypt } from "@/lib/encryption/aes";
import { getMerchant } from "@/lib/seller/auth";
import { audit } from "@/lib/seller/audit";
import { rateLimit } from "@/lib/tracking/rate-limit";
// Bank account for COD payouts. Only the owner can change it, and only with the password: a stolen session must not redirect the money.
const body = z.object({ password: z.string().min(1).max(200), holder: z.string().trim().min(3).max(80), account: z.string().trim().regex(/^\d{9,18}$/), ifsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/) });
const fail = (message: string, status = 400) => NextResponse.json({ success: false, error: { message } }, { status });
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return new NextResponse(null, { status: 403 });
  const m = await getMerchant(); if (!m) return fail("Please sign in.", 401); if (!m.verified) return fail("Please verify your email first.", 403); if (m.role !== "OWNER") return fail("Only the workspace owner can change the bank account.", 403);
  if (!(await rateLimit(`bank:${m.id}`, 5, 15 * 60_000))) return fail("Too many attempts. Please wait 15 minutes.", 429);
  const p = body.safeParse(await req.json().catch(() => null)); if (!p.success) return fail("Please check the account number (9 to 18 digits) and the IFSC code (11 characters).");
  const { password, ...bank } = p.data; const row = await prisma.merchant.findUniqueOrThrow({ where: { id: m.id }, select: { passwordHash: true } });
  if (!verifyPassword(password, row.passwordHash)) return fail("That password is not correct. If you sign in with Google, set one with Forgot password first.", 403);
  await prisma.merchant.update({ where: { id: m.id }, data: { payoutEnc: encrypt(JSON.stringify(bank)) } }); await audit(m.id, "wallet.bank", "merchant", m.id, `ends ${bank.account.slice(-4)}`); return NextResponse.json({ success: true });
}
