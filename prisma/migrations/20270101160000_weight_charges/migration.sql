-- Weight charges with seller disputes. Additive: one new table.
CREATE TABLE "WeightCharge" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "awb" TEXT NOT NULL,
    "declaredKg" DOUBLE PRECISION NOT NULL,
    "chargedKg" DOUBLE PRECISION NOT NULL,
    "paise" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "sellerNote" TEXT,
    "photosEnc" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "repliedAt" TIMESTAMP(3),
    "decidedAt" TIMESTAMP(3),
    CONSTRAINT "WeightCharge_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "WeightCharge_merchantId_createdAt_idx" ON "WeightCharge"("merchantId", "createdAt" DESC);
CREATE INDEX "WeightCharge_status_idx" ON "WeightCharge"("status");
ALTER TABLE "WeightCharge" ADD CONSTRAINT "WeightCharge_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WeightCharge" ENABLE ROW LEVEL SECURITY;
