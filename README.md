# Fintech Consulting Engine — backend

Node.js 24, Express 5 (ESM), Prisma 7, PostgreSQL 16.

API: `/api/v1`, документація — `/api/docs/` (JSON: `/api/openapi.json`).
Схема даних — [docs/er-diagram.md](docs/er-diagram.md), кастомні колонки —
[docs/custom-columns.md](docs/custom-columns.md).

## Seed-дані

Скрипт створює адміна й користувача, 14 компаній з контактами, 4 кастомні колонки різних типів,
комунікації та завдання. Повторний запуск не створює дублікатів і не змінює наявні записи
(зокрема паролі). Усі компанії та люди вигадані.

Облікові дані беруться з `.env`: `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SEED_USER_EMAIL`,
`SEED_USER_PASSWORD` (паролі — щонайменше 8 символів, не `CHANGE_ME`).

```bash
docker compose run --rm app npm run db:seed   # у Docker, після міграцій
npm run db:seed                               # локально
```

## Міграції

```bash
npm run db:migrate    # накотити всі
```

Prisma не має down-міграцій, тому кожна нова міграція містить `down.sql`. Відкотити можна
**лише останню накочену** міграцію (по одній, від новіших до старіших); дані з видалених
таблиць і колонок втрачаються:

```bash
npx prisma db execute --file prisma/migrations/<назва>/down.sql
```

`down.sql` також прибирає запис з `_prisma_migrations`, тож наступний `db:migrate` накотить
міграцію знову. Перевірити накочування і відкат на dev-базі:
`sh scripts/verify-migration.sh <назва>`. Старі міграції (до `202611260001`) `down.sql` не мають.

## Тести

```bash
npm test          # без бази даних
npm run test:db   # на окремій тестовій базі з накоченими міграціями (DATABASE_URL)
```
