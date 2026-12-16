-- Credit notes live in the invoice table with their own number series. No data is changed.
ALTER TABLE "Invoice" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'INVOICE', ADD COLUMN "againstId" TEXT;
DROP INDEX "Invoice_fy_seq_key";
CREATE UNIQUE INDEX "Invoice_kind_fy_seq_key" ON "Invoice"("kind", "fy", "seq");
CREATE INDEX "Invoice_againstId_idx" ON "Invoice"("againstId");
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_againstId_fkey" FOREIGN KEY ("againstId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
