-- CreateEnum
CREATE TYPE "EnergyType" AS ENUM ('ELECTRICITY', 'GAS');

-- AlterTable
ALTER TABLE "Business" ADD COLUMN "timeZone" TEXT NOT NULL DEFAULT 'America/Argentina/Buenos_Aires';

-- CreateTable
CREATE TABLE "EnergyRate" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "energyType" "EnergyType" NOT NULL,
    "unit" VARCHAR(8) NOT NULL,
    "rate" DECIMAL(38,18) NOT NULL,
    "currencyCode" VARCHAR(3) NOT NULL,
    "provider" TEXT,
    "effectiveAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBySubject" TEXT NOT NULL,
    "createdByIssuer" TEXT NOT NULL,
    "note" TEXT,

    CONSTRAINT "EnergyRate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EnergyRate_businessId_energyType_effectiveAt_createdAt_idx" ON "EnergyRate"("businessId", "energyType", "effectiveAt", "createdAt");

-- AddForeignKey
ALTER TABLE "EnergyRate" ADD CONSTRAINT "EnergyRate_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
