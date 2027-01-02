-- Returns (reverse pickups): a return is its own order, linked to the delivered order it brings back. Additive: one new column and an index.
ALTER TABLE "Order" ADD COLUMN "returnOf" TEXT;
CREATE INDEX "Order_returnOf_idx" ON "Order"("returnOf");
