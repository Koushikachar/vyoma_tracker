import KycAdmin from "@/components/admin/KycAdmin";
import { pageGuard } from "@/lib/auth/guard";
import { prisma } from "@/lib/db/prisma";
import { decrypt } from "@/lib/encryption/aes";
import { readKyc } from "@/lib/seller/kyc";
export const dynamic = "force-dynamic";
export default async function P({ params }: { params: Promise<{ route: string }> }) {
  await pageGuard((await params).route, "sellers"); const pick = { merchantId: true, status: true, dataEnc: true, panHash: true, reason: true, version: true, submittedAt: true, decidedBy: true, merchant: { select: { email: true, payoutEnc: true, suspendedAt: true } } } as const;
  const [wait, done] = await Promise.all([prisma.sellerKyc.findMany({ where: { status: "PENDING" }, orderBy: { submittedAt: "asc" }, take: 50, select: pick }), prisma.sellerKyc.findMany({ where: { status: { not: "PENDING" } }, orderBy: { decidedAt: "desc" }, take: 100, select: pick })]);
  const same = await prisma.sellerKyc.findMany({ where: { panHash: { in: [...wait, ...done].map(k => k.panHash) } }, select: { merchantId: true, panHash: true, merchant: { select: { email: true } } } });
  const bank = (e: string | null) => { try { return e ? (JSON.parse(decrypt(e)) as { holder: string }).holder : null; } catch { return null; } };
  return <div className="mx-auto w-full max-w-6xl p-5 md:p-8"><h1 className="text-3xl font-bold">Seller checks</h1><p className="mb-6 mt-1 text-sm text-muted">A seller can book parcels only after you approve these details.</p>
    <KycAdmin rows={[...wait, ...done].map(k => ({ merchantId: k.merchantId, status: k.status, version: k.version, reason: k.reason, by: k.decidedBy, at: k.submittedAt.toISOString(), email: k.merchant.email, suspended: !!k.merchant.suspendedAt, bank: bank(k.merchant.payoutEnc), others: same.filter(s => s.panHash === k.panHash && s.merchantId !== k.merchantId).map(s => s.merchant.email), ...readKyc(k.dataEnc) }))} /></div>;
}
