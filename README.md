# Fintech Consulting Engine — backend

Node.js 24, Express 5 (ESM), Prisma 7, PostgreSQL 16.

API: `/api/v1`, документація — `/api/docs/` (JSON: `/api/openapi.json`).
Схема даних — [docs/er-diagram.md](docs/er-diagram.md), кастомні колонки —
[docs/custom-columns.md](docs/custom-columns.md).

## Як запустити з нуля

Потрібні тільки Git і Docker (з Compose). Обидва репозиторії мають лежати поруч:

```bash
git clone https://github.com/Fintech-Consulting-Engine-TR/backend "Fintech-consalting-Engine"
git clone https://github.com/Fintech-Consulting-Engine-TR/Frontend "Frontend Fintech-Engine"
cd "Fintech-consalting-Engine"
cp .env.example .env
```

У `.env` замініть усі `CHANGE_ME`:

| Змінна | Значення |
| --- | --- |
| `POSTGRES_PASSWORD` | пароль бази; той самий — у `DATABASE_URL` і `DOCKER_DATABASE_URL` |
| `JWT_SECRET` | випадковий рядок від 32 символів: `openssl rand -hex 32` |
| `ADMIN_PASSWORD` | пароль адміна, від 8 символів |
| `SEED_USER_PASSWORD` | пароль звичайного користувача, від 8 символів |

Запуск:

```bash
docker compose up --build -d
```

Команда піднімає PostgreSQL, накочує міграції, додає demo-дані (поки `SEED_DEMO_DATA=true`),
запускає API та фронтенд.

| Що | Адреса |
| --- | --- |
| CRM | http://localhost:3001 |
| Документація API | http://localhost:3000/api/docs/ |
| Мінімальна адмінка (користувачі) | http://localhost:3000/admin/ |

Вхід: `ADMIN_EMAIL` (за замовчуванням `admin@example.com`) або `SEED_USER_EMAIL`
(`user@example.com`) з паролями з `.env`.

Якщо порти зайняті, змініть у `.env` `PORT` (API), `FRONTEND_PORT` і `DB_PORT` та перезберіть:
адреса API вбудовується у фронтенд під час збірки. Якщо фронтенд лежить в іншій папці —
задайте `FRONTEND_CONTEXT`. Compose публікує порти лише на `127.0.0.1`; для розгортання
на сервері потрібні окремі налаштування (`NEXT_PUBLIC_API_BASE_URL`, `CORS_ORIGINS`, TLS).

Зупинити: `docker compose down` (дані лишаються), `docker compose down -v` — разом із базою.

Без demo-даних (`SEED_DEMO_DATA=false`) першого адміна створює:

```bash
docker compose run --rm app npm run admin:create
```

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
