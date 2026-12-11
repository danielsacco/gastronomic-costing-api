CREATE TYPE "BusinessRole" AS ENUM ('ADMINISTRATOR', 'OPERATOR', 'VIEWER');

CREATE TABLE "Business" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Business_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BusinessMembership" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "userSubject" TEXT NOT NULL,
    "role" "BusinessRole" NOT NULL DEFAULT 'ADMINISTRATOR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BusinessMembership_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BusinessMembership_businessId_userSubject_key"
ON "BusinessMembership"("businessId", "userSubject");

CREATE INDEX "BusinessMembership_userSubject_idx"
ON "BusinessMembership"("userSubject");

ALTER TABLE "BusinessMembership"
ADD CONSTRAINT "BusinessMembership_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
