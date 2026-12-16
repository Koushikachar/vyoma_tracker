-- Additive only: two new tables and one new, empty column.
CREATE TABLE "SellerKyc" (
    "merchantId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "dataEnc" TEXT NOT NULL,
    "panHash" TEXT NOT NULL,
    "panDocEnc" TEXT NOT NULL,
    "proofDocEnc" TEXT NOT NULL,
    "reason" TEXT,
    "version" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    "decidedBy" TEXT,
    CONSTRAINT "SellerKyc_pkey" PRIMARY KEY ("merchantId")
);
CREATE INDEX "SellerKyc_status_submittedAt_idx" ON "SellerKyc"("status", "submittedAt");
CREATE INDEX "SellerKyc_panHash_idx" ON "SellerKyc"("panHash");
ALTER TABLE "SellerKyc" ADD CONSTRAINT "SellerKyc_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "fy" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "taxablePaise" INTEGER NOT NULL,
    "cgstPaise" INTEGER NOT NULL,
    "sgstPaise" INTEGER NOT NULL,
    "igstPaise" INTEGER NOT NULL,
    "totalPaise" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Invoice_number_key" ON "Invoice"("number");
CREATE UNIQUE INDEX "Invoice_fy_seq_key" ON "Invoice"("fy", "seq");
CREATE INDEX "Invoice_merchantId_createdAt_idx" ON "Invoice"("merchantId", "createdAt" DESC);
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "WalletTxn" ADD COLUMN "invoiceId" TEXT;
CREATE INDEX "WalletTxn_invoiceId_idx" ON "WalletTxn"("invoiceId");
ALTER TABLE "WalletTxn" ADD CONSTRAINT "WalletTxn_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Supabase opens every public table to its browser API unless row security is on. The app connects as the table owner, which is not affected.
ALTER TABLE "SellerKyc" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Invoice" ENABLE ROW LEVEL SECURITY;
