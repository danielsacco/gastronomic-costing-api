-- AlterTable
ALTER TABLE "Ingredient" ADD COLUMN "purchaseUnit" VARCHAR(3);
ALTER TABLE "Ingredient" ADD COLUMN "archivedAt" TIMESTAMP(3);

-- Backfill purchaseUnit from the earliest price entry created for each ingredient
UPDATE "Ingredient" AS i
SET "purchaseUnit" = COALESCE(
    (
        SELECT p."packageUnit"
        FROM "IngredientPrice" AS p
        WHERE p."ingredientId" = i."id"
        ORDER BY p."createdAt" ASC, p."id" ASC
        LIMIT 1
    ),
    'kg'
);

ALTER TABLE "Ingredient" ALTER COLUMN "purchaseUnit" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Ingredient_businessId_archivedAt_name_idx" ON "Ingredient"("businessId", "archivedAt", "name");
