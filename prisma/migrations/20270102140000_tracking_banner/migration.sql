-- A seller's message and link on the customer tracking page. Additive: two new columns.
ALTER TABLE "Merchant" ADD COLUMN "bannerText" TEXT;
ALTER TABLE "Merchant" ADD COLUMN "bannerUrl" TEXT;
