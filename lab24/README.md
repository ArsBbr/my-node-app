# Лабораторная работа №24. REST API для работы с пользователями (MongoDB + Koa.js)

**Студент:** Барбажинский Арсений  
**Группа:** 478  
**База данных:** `bbmo_01_23`, коллекция `users`

## Цель работы

Сформировать умение анализировать методы создания REST API для работы с
пользователями при помощи MongoDB и Koa.js: MVC-архитектура, валидация,
пагинация и фильтрация, JWT-аутентификация, разграничение ролей, защита от
атак, тесты, документация Swagger и CI/CD.

## Структура проекта

```
lab24/
├── app.js                     # точка входа Koa
├── src/
│   ├── config/index.js        # конфигурация из .env
│   ├── db.js                  # MongoClient, индексы, ctx.db
│   ├── models/user.js         # слой моделей, валидация, агрегации
│   ├── services/              # бизнес-логика (пользователи, аутентификация)
│   ├── controllers/           # HTTP-слой
│   ├── middleware/            # db, error, logger, validation, auth, rate limit
│   ├── routes/                # users, auth, admin, docs
│   ├── validation/schemas.js  # Joi-схемы
│   ├── utils/                 # JWT, bcrypt, CSV, ошибки, логгер
│   ├── docs/swagger.js        # OpenAPI-спецификация
│   ├── metrics.js             # Prometheus-метрики, healthcheck
│   └── websocket.js           # Change Streams + WebSocket
├── tests/                     # unit, integration, e2e
├── scripts/                   # init-db, seed, migrate, ws, rate limit
├── migrations/                # миграции индексов
├── Dockerfile
└── docker-compose.yml
```

## Настройка

```bash
cd lab24
npm install
copy .env.example .env
```

MongoDB должна быть запущена как replica set (нужна для Change Streams).
Можно использовать Docker из `docker-compose.yml` или локальную установку:

```bash
mongod --replSet rs0 --dbpath .mongo/data --port 27017
mongosh --eval "rs.initiate()"
```

Альтернатива для разработки без установленного MongoDB:

```bash
npm run db:start
```

Скрипт поднимает `MongoMemoryReplSet` на порту 27017 и сохраняет данные в
`.mongo/dev-data` (URI без аутентификации — укажите его в `.env`).

## Запуск

```bash
npm run init-db   # администратор admin@example.com / admin123
npm run seed      # 100 пользователей
npm start         # http://localhost:3000
```

- Swagger UI: http://localhost:3000/api-docs
- Healthcheck: http://localhost:3000/health
- Readiness: http://localhost:3000/ready
- Prometheus: http://localhost:3000/metrics
- WebSocket: ws://localhost:3001

## REST API

### Пользователи

| Метод | Маршрут | Доступ |
| --- | --- | --- |
| GET | `/api/users` | публичный, пагинация/фильтры/сортировка |
| GET | `/api/users/:id` | публичный |
| GET | `/api/users/search?q=...` | публичный, текстовый поиск |
| GET | `/api/users/stats` | публичный, агрегация |
| GET | `/api/users/export?format=csv\|json` | публичный, экспорт |
| POST | `/api/users` | JWT |
| POST | `/api/users/import` | JWT (admin) |
| PUT | `/api/users/:id` | JWT, владелец или admin |
| DELETE | `/api/users/:id` | JWT, владелец или admin (soft delete) |
| POST | `/api/users/:id/avatar` | JWT, владелец или admin |

### Аутентификация

| Метод | Маршрут | Назначение |
| --- | --- | --- |
| POST | `/api/auth/register` | регистрация, access + refresh token |
| POST | `/api/auth/login` | вход, JWT |
| POST | `/api/auth/refresh` | обновление пары токенов |
| POST | `/api/auth/logout` | отзыв refresh token |
| GET | `/api/auth/me` | профиль по access token |
| GET | `/api/admin/users` | только роль `admin` |

Параметры списка: `page`, `limit` (до 100), `group_name`, `course`,
`age_min`, `age_max`, `sort` (`name`, `-name`, `age`, `-created_at` и т.д.),
`search`. Все ответы содержат заголовок `X-Group`.

## Безопасность

- Пароли хранятся только в виде bcrypt-хэша (10 раундов).
- Access token — 15 минут, refresh token — 7 дней; refresh-токен хранится
  в БД в виде SHA-256 и отзывается при logout/ротации.
- Helmet, CORS по белому списку, rate limiting 100 запросов/мин на IP.
- Joi-валидация тела и query-параметров, защита от NoSQL-инъекций.
- Логирование запросов и попыток входа (pino).

## Тесты и качество

```bash
npm test              # unit + integration + e2e (mongodb-memory-server)
npm run test:coverage # покрытие, порог 80%
npm run lint          # ESLint
```

## Docker и CI/CD

```bash
docker compose up --build
```

`Dockerfile` — multi-stage build на `node:20-alpine`, `docker-compose.yml`
поднимает MongoDB с replica set, init-контейнер и приложение.
GitHub Actions workflow `.github/workflows/lab24-ci.yml` выполняет lint,
тесты с покрытием и сборку Docker-образа.

## Скриншоты

Скриншоты выполнения заданий находятся в каталоге [`screenshots`](screenshots).
Все они сделаны для группы **478**:

1. [Структура проекта (часть 1)](screenshots/01-structure.png)
2. [Структура проекта (часть 2)](screenshots/02-structure-rest.png)
3. [Запуск сервера](screenshots/03-server-start.png)
4. [Список пользователей](screenshots/04-users-list.png)
5. [Регистрация и вход](screenshots/05-register-login.png)
6. [JWT: `/auth/me` и админский маршрут](screenshots/06-jwt-me.png)
7. [Пагинация и фильтры](screenshots/07-pagination-filter.png)
8. [CRUD с JWT](screenshots/08-crud.png)
9. [Валидация и роли](screenshots/09-validation-roles.png)
10. [Поиск и статистика](screenshots/10-search-stats.png)
11. [Экспорт CSV](screenshots/11-export.png)
12. [Rate limiting](screenshots/12-rate-limit.png)
13. [Swagger UI](screenshots/13-swagger.png)
14. [Health, readiness и метрики](screenshots/14-health-metrics.png)
15. [Тесты](screenshots/15-tests.png)
16. [Покрытие тестами](screenshots/16-coverage.png)
17. [WebSocket и Change Streams](screenshots/17-websocket.png)
