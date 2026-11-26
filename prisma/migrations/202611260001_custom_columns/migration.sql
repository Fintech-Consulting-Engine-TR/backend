-- CreateEnum
CREATE TYPE "custom_column_entity" AS ENUM ('company');

-- CreateEnum
CREATE TYPE "custom_column_type" AS ENUM ('text', 'number', 'date', 'status');

-- CreateTable
CREATE TABLE "custom_column_definitions" (
    "id" UUID NOT NULL,
    "entity" "custom_column_entity" NOT NULL DEFAULT 'company',
    "name" VARCHAR(100) NOT NULL,
    "type" "custom_column_type" NOT NULL,
    "options" JSONB,
    "position" INTEGER NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "custom_column_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "custom_column_definitions_entity_position_idx" ON "custom_column_definitions"("entity", "position");

-- AddForeignKey
ALTER TABLE "custom_column_definitions" ADD CONSTRAINT "custom_column_definitions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Column names are unique per entity regardless of case (CSV import matches columns by name).
-- Prisma cannot declare expression indexes, so this one is maintained by hand.
CREATE UNIQUE INDEX "custom_column_definitions_entity_lower_name_key" ON "custom_column_definitions"("entity", lower("name"));
