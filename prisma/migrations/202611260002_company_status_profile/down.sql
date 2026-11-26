-- Rollback of 202611260002_company_status_profile. Drops the data in these columns.
BEGIN;
DROP INDEX "companies_name_idx";
DROP INDEX "companies_created_at_idx";
DROP INDEX "companies_status_idx";
ALTER TABLE "companies"
  DROP COLUMN "status", DROP COLUMN "legal_name", DROP COLUMN "registration_code", DROP COLUMN "size",
  DROP COLUMN "address", DROP COLUMN "phone", DROP COLUMN "email", DROP COLUMN "source", DROP COLUMN "note";
DROP TYPE "company_status";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '202611260002_company_status_profile';
COMMIT;
