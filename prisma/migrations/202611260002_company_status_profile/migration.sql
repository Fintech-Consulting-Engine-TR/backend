-- CreateEnum
CREATE TYPE "company_status" AS ENUM ('lead', 'client', 'partner', 'paused', 'lost');

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "address" VARCHAR(255),
ADD COLUMN     "email" VARCHAR(254),
ADD COLUMN     "legal_name" VARCHAR(255),
ADD COLUMN     "note" VARCHAR(5000),
ADD COLUMN     "phone" VARCHAR(50),
ADD COLUMN     "registration_code" VARCHAR(20),
ADD COLUMN     "size" VARCHAR(50),
ADD COLUMN     "source" VARCHAR(100),
ADD COLUMN     "status" "company_status" NOT NULL DEFAULT 'lead';

-- CreateIndex
CREATE INDEX "companies_status_idx" ON "companies"("status");

-- CreateIndex
CREATE INDEX "companies_created_at_idx" ON "companies"("created_at");

-- CreateIndex
CREATE INDEX "companies_name_idx" ON "companies"("name");

