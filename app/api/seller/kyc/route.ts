import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { sendAdminEmail } from "@/lib/email";
import { encrypt } from "@/lib/encryption/aes";
import { sameOrigin } from "@/lib/http/request";
import { audit } from "@/lib/seller/audit";
import { getMerchant } from "@/lib/seller/auth";
import { panHash } from "@/lib/seller/kyc";
import { kycSchema } from "@/lib/seller/kyc-rules";
import { rateLimit } from "@/lib/tracking/rate-limit";
// The seller's identity papers. The browser turns each photo into a JPEG first; the server checks the real file type and size, and stores everything encrypted.
const photo = z.string().max(2_000_000).regex(/^[A-Za-z0-9+/]+={0,2}$/).refine(b => { const x = Buffer.from(b.slice(0, 8), "base64"); return x[0] === 0xff && x[1] === 0xd8 && x[2] === 0xff; }, "Please add a clear photo of each paper.");
const fail = (message: string, status = 400) => NextResponse.json({ success: false, error: { message } }, { status });
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return new NextResponse(null, { status: 403 });
  const m = await getMerchant(); if (!m) return fail("Please sign in.", 401); if (!m.verified) return fail("Please verify your email first.", 403); if (m.role !== "OWNER") return fail("Only the workspace owner can do this.", 403);
  if (!(await rateLimit(`kyc:${m.id}`, 6, 60 * 60_000))) return fail("Too many attempts. Please try again in an hour.", 429);
  const raw = await req.json().catch(() => null), k = kycSchema.safeParse(raw), p = z.object({ panPhoto: photo, proofPhoto: photo }).safeParse(raw); const bad = k.error?.issues[0] ?? p.error?.issues[0];
  if (!k.success || !p.success) return fail(bad && /^(Please|The|This|Choose)/.test(bad.message) ? bad.message : `Please check: ${bad?.path.join(".") || "the details"}.`);
  const row = { status: "PENDING", dataEnc: encrypt(JSON.stringify(k.data)), panHash: panHash(k.data.pan), panDocEnc: encrypt(p.data.panPhoto), proofDocEnc: encrypt(p.data.proofPhoto), reason: null, version: randomUUID(), submittedAt: new Date(), decidedAt: null, decidedBy: null };
  await prisma.sellerKyc.upsert({ where: { merchantId: m.id }, create: { merchantId: m.id, ...row }, update: row }); await audit(m.id, "kyc.submit", "merchant", m.id); // a changed identity is always checked again
  await sendAdminEmail("A seller sent their business details", `${m.ownerEmail} is waiting for approval. Open the admin panel, page "Seller checks".`); return NextResponse.json({ success: true });
}
