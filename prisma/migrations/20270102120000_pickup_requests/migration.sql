-- Pickup days a seller asked for. Additive: one new table.
CREATE TABLE "PickupRequest" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "pickupId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "couriers" TEXT NOT NULL,
    "parcels" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PickupRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PickupRequest_merchantId_date_idx" ON "PickupRequest"("merchantId", "date");
ALTER TABLE "PickupRequest" ADD CONSTRAINT "PickupRequest_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PickupRequest" ENABLE ROW LEVEL SECURITY;
