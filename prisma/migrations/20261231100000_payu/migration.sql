-- Additive only: one new table for payments started with PayU.
CREATE TABLE "PayuTxn" (
    "txnid" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "plan" TEXT,
    "interval" TEXT,
    "amountPaise" INTEGER NOT NULL,
    "test" BOOLEAN NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),
    CONSTRAINT "PayuTxn_pkey" PRIMARY KEY ("txnid")
);
CREATE INDEX "PayuTxn_merchantId_createdAt_idx" ON "PayuTxn"("merchantId", "createdAt" DESC);
ALTER TABLE "PayuTxn" ADD CONSTRAINT "PayuTxn_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayuTxn" ENABLE ROW LEVEL SECURITY;
