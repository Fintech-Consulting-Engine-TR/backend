-- Rollback of 202611260003_user_name.
BEGIN;
ALTER TABLE "users" DROP COLUMN "name";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '202611260003_user_name';
COMMIT;
