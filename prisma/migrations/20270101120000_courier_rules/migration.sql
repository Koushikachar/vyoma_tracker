-- Additive: the seller's own courier rules (see lib/seller/courier-rules.ts).
ALTER TABLE "Merchant" ADD COLUMN "courierRules" JSONB;
