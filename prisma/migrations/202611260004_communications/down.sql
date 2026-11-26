-- Rollback of 202611260004_communications. Drops the whole communication history.
BEGIN;
DROP TABLE "communications";
DROP TYPE "communication_type";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '202611260004_communications';
COMMIT;
