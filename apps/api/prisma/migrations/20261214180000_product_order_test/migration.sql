ALTER TABLE "ProductOrder" ADD COLUMN "isTest" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ProductOrder" ADD COLUMN "testTokenHash" TEXT;
CREATE UNIQUE INDEX "ProductOrder_testTokenHash_key" ON "ProductOrder"("testTokenHash");
