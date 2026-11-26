-- Rollback of 202611260005_tasks. Drops all tasks.
BEGIN;
DROP TABLE "tasks";
DROP TYPE "task_status";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '202611260005_tasks';
COMMIT;
