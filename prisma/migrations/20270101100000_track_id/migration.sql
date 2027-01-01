-- Our own tracking number for each parcel, the same whichever courier carries it. Additive: one new column.
ALTER TABLE "Order" ADD COLUMN "trackId" TEXT;
CREATE UNIQUE INDEX "Order_trackId_key" ON "Order"("trackId");
-- Parcels booked before this change get a number too (10 characters from the same alphabet as the app: no I, L, O or U).
UPDATE "Order" SET "trackId" = 'VR' || translate(upper(substr(md5(random()::text || id), 1, 10)), 'ILOU', 'JKMN') WHERE "viaWallet" = true AND "awb" IS NOT NULL AND "trackId" IS NULL;
