ALTER TABLE "Business"
ADD COLUMN "currencyCode" VARCHAR(3);

ALTER TABLE "Business"
ALTER COLUMN "currencyCode" SET NOT NULL;
