-- Rollback of 202611260001_custom_columns. Company values stay in companies.custom.
BEGIN;
DROP TABLE "custom_column_definitions";
DROP TYPE "custom_column_type";
DROP TYPE "custom_column_entity";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '202611260001_custom_columns';
COMMIT;
