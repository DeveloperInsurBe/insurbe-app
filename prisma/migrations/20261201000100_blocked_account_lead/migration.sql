-- CreateTable
CREATE TABLE "BlockedAccountLead" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "countryOfResidence" TEXT,
    "monthlyAmount" INTEGER,
    "durationMonths" INTEGER,
    "plannedStart" TEXT,
    "message" TEXT,
    "consentAt" TIMESTAMPTZ(6) NOT NULL,
    "consentVersion" TEXT NOT NULL,
    "partnerId" TEXT,
    "source" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "teamEmailSentAt" TIMESTAMPTZ(6),
    "confirmationSentAt" TIMESTAMPTZ(6),

    CONSTRAINT "BlockedAccountLead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BlockedAccountLead_createdAt_idx" ON "BlockedAccountLead"("createdAt");

-- CreateIndex
CREATE INDEX "BlockedAccountLead_email_idx" ON "BlockedAccountLead"("email");

