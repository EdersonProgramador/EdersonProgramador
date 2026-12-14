-- Security hardening (auditoria 14/12/2026)

-- Revogação de JWT: incrementado em troca/reset de senha.
ALTER TABLE "User" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;

-- Checkout da agência: cliente declara pagamento; admin/provedor confirma.
ALTER TABLE "Project" ADD COLUMN "checkoutRequestedAt" TIMESTAMP(3);

-- Opt-out de marketing.
ALTER TABLE "MarketingContactProfile" ADD COLUMN "optedOutAt" TIMESTAMP(3);

-- Idempotência de webhooks de entrada.
ALTER TABLE "ProjectExternalEvent" ADD COLUMN "dedupeKey" TEXT;
CREATE UNIQUE INDEX "ProjectExternalEvent_projectId_provider_dedupeKey_key"
  ON "ProjectExternalEvent"("projectId", "provider", "dedupeKey");
