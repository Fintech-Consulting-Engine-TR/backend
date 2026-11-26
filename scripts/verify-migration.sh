#!/bin/sh
# Applies all migrations, rolls one back with its down.sql, applies it again and checks for drift.
# Use only on a development database: sh scripts/verify-migration.sh <migration_name>
set -e
npx prisma migrate deploy >/dev/null
npx prisma db execute --file "prisma/migrations/$1/down.sql" >/dev/null
npx prisma migrate deploy >/dev/null
echo "up-down-up OK: $1"
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script | grep -v '^Loaded'
