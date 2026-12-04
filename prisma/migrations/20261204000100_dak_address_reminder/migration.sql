-- German address reminder for DAK cases (additive only)
ALTER TABLE "DakCase" ADD COLUMN     "addressReminderSentAt" TIMESTAMP(3),
ADD COLUMN     "addressRemindersSent" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "arrivalDate" TEXT,
ADD COLUMN     "germanAddressAt" TIMESTAMP(3),
ADD COLUMN     "germanCity" TEXT,
ADD COLUMN     "germanPostalCode" TEXT,
ADD COLUMN     "germanStreet" TEXT;
