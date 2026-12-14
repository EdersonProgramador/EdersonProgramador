-- Pedido do pacote de agentes (checkout direto Mercado Pago). Somente adições.
CREATE TABLE "ProductOrder" (
    "id" TEXT NOT NULL,
    "productSlug" TEXT NOT NULL DEFAULT 'pacote-agentes',
    "buyerName" TEXT NOT NULL,
    "buyerEmail" TEXT NOT NULL,
    "buyerWhatsapp" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL DEFAULT 39700,
    "currency" TEXT NOT NULL DEFAULT 'BRL',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "provider" TEXT NOT NULL DEFAULT 'MERCADOPAGO',
    "paymentId" TEXT,
    "externalReference" TEXT NOT NULL,
    "accessTokenHash" TEXT NOT NULL,
    "downloadTokenHash" TEXT,
    "emailTokenHash" TEXT,
    "downloadExpiresAt" TIMESTAMP(3),
    "downloadCount" INTEGER NOT NULL DEFAULT 0,
    "revokedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductOrder_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductOrder_externalReference_key" ON "ProductOrder"("externalReference");
CREATE INDEX "ProductOrder_status_createdAt_idx" ON "ProductOrder"("status", "createdAt");
CREATE INDEX "ProductOrder_buyerEmail_idx" ON "ProductOrder"("buyerEmail");
CREATE INDEX "ProductOrder_paymentId_idx" ON "ProductOrder"("paymentId");
