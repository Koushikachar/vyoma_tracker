import { createHmac } from "crypto";
import { prisma } from "@/lib/db/prisma";
import { decrypt } from "@/lib/encryption/aes";
import type { Kyc } from "@/lib/seller/kyc-rules";
export const readKyc = (enc: string) => JSON.parse(decrypt(enc)) as Kyc;
// Finds the same PAN on another account without storing it readable. Keyed, because a plain hash of a PAN can be guessed.
export const panHash = (pan: string) => createHmac("sha256", process.env.CARRIER_CREDENTIAL_ENCRYPTION_KEY ?? "").update(`pan:${pan}`).digest("hex");
export const kycApproved = async (merchantId: string) => (await prisma.sellerKyc.findUnique({ where: { merchantId }, select: { status: true } }))?.status === "APPROVED";
