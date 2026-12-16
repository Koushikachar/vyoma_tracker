-- AlterTable
ALTER TABLE "Merchant" ADD COLUMN     "payoutEnc" TEXT,
ADD COLUMN     "walletPaise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "walletTestPaise" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "chargePaise" INTEGER,
ADD COLUMN     "codPayoutId" TEXT,
ADD COLUMN     "costPaise" INTEGER,
ADD COLUMN     "viaWallet" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "WalletTxn" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "balancePaise" INTEGER NOT NULL,
    "test" BOOLEAN NOT NULL DEFAULT false,
    "ref" TEXT NOT NULL,
    "orderId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WalletTxn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CodPayout" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "utr" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CodPayout_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WalletTxn_ref_key" ON "WalletTxn"("ref");

-- CreateIndex
CREATE INDEX "WalletTxn_merchantId_test_createdAt_idx" ON "WalletTxn"("merchantId", "test", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "WalletTxn_orderId_idx" ON "WalletTxn"("orderId");

-- CreateIndex
CREATE INDEX "CodPayout_merchantId_createdAt_idx" ON "CodPayout"("merchantId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Order_viaWallet_status_idx" ON "Order"("viaWallet", "status");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_codPayoutId_fkey" FOREIGN KEY ("codPayoutId") REFERENCES "CodPayout"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletTxn" ADD CONSTRAINT "WalletTxn_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CodPayout" ADD CONSTRAINT "CodPayout_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

