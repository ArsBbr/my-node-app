# Лабораторная работа №23. MongoDB средствами Node.js

**Студент:** Барбажинский Арсений  
**Группа:** 478  
**База данных:** `bbmo_01_23`

## Цель работы

Сформировать умение анализировать методы работы с MongoDB средствами Node.js:
подключение через официальный драйвер, CRUD, курсоры, агрегации, индексы,
транзакции, Change Streams, а также построение слоя доступа к данным (DAO)
и REST API на Koa.js.

## Структура проекта

```
lab23/
├── lib/mongo.js                  # общий MongoClient, URI и имя БД из .env
├── mongodb-connect.js            # задание 1: подключение, buildInfo, heartbeat
├── mongodb-crud.js               # задание 2: insert/select/update/delete, проекции
├── mongodb-advanced.js           # задание 3: курсоры, агрегации, индексы, $text
├── mongodb-transactions.js       # задание 4: транзакции, Change Streams, read preference
└── task-5-mongodb/               # задание 5: DAO + Koa REST API + WebSocket
    ├── app.js
    ├── config/db.js
    ├── models/student.js
    ├── dao/student-dao.js
    ├── services/student-service.js
    ├── controllers/student-controller.js
    ├── middleware/
    ├── routes/
    ├── streams/change-stream.js
    ├── websocket.js
    └── scripts/
```

## Настройка

1. Установить зависимости:

   ```bash
   cd lab23
   npm install
   ```

2. Скопировать `.env.example` в `.env` и указать параметры подключения:

   ```bash
   copy .env.example .env
   ```

3. Запустить MongoDB как replica set (транзакции и Change Streams работают
   только в replica set):

   ```bash
   docker run -d --name lab23-mongo -p 27017:27017 mongo:7 --replSet rs0 --bind_ip_all
   docker exec -it lab23-mongo mongosh --eval "rs.initiate()"
   ```

4. Создать пользователя `student` (один раз, до включения авторизации):

   ```javascript
   use admin
   db.createUser({
     user: 'student',
     pwd: 'student_pass',
     roles: [{ role: 'readWrite', db: 'bbmo_01_23' }]
   })
   ```

   Либо использовать вариант URI без аутентификации из `.env.example`.

## Запуск заданий

| Команда | Задание |
| --- | --- |
| `npm run mongo:connect` | 1. Подключение, информация о сервере, heartbeat |
| `npm run mongo:connect:error` | 1. Ошибка подключения (неверный URI) |
| `npm run mongo:crud` | 2. CRUD-операции и проекции |
| `npm run mongo:advanced` | 3. Курсоры, агрегации, индексы, текстовый поиск |
| `npm run mongo:advanced:toarray` | 3. Демонстрация нехватки памяти при `toArray()` |
| `npm run mongo:transactions` | 4. Транзакции, Change Streams, read preference |
| `npm run init-db` | 5. Коллекция `students` с JSON Schema и индексами |
| `npm run seed` | 5. Заполнение коллекции 1000 документами |
| `npm start` | 5. Koa REST API на `http://localhost:3000` |
| `npm run ws:client` | 5. WebSocket-клиент на `ws://localhost:3001` |
| `npm run ws:demo` | 5. Демонстрационные insert/update/delete |

## REST API (задание 5)

| Метод | Маршрут | Назначение |
| --- | --- | --- |
| GET | `/api/students` | список с пагинацией, фильтрами и сортировкой |
| GET | `/api/students/:id` | один студент по ObjectId |
| POST | `/api/students` | создание с валидацией |
| PUT | `/api/students/:id` | частичное обновление |
| DELETE | `/api/students/:id` | удаление |
| GET | `/api/students/stats` | агрегация: всего, средний балл, по группам |
| GET | `/api/students/search?q=...` | текстовый поиск |
| POST | `/api/students/batch` | массовая вставка в транзакции |
| GET | `/api/metrics` | метрики, кэш, память |

## Особенности реализации

- URI и имя БД читаются из `.env`, `MongoClient` создаётся один раз.
- Для `students` создаются индексы `group_name_1`, `group_name_1_grade_-1`,
  уникальный `email_1` и текстовый `name_text`.
- JSON Schema-валидатор коллекции дополняет валидацию на уровне приложения.
- Массовая вставка выполняется в транзакции с `commitTransaction()` и
  `abortTransaction()`; сессия закрывается в `finally`.
- In-memory кэш GET-запросов (TTL 60 секунд) инвалидируется при изменениях.
- Change Stream отправляет события в WebSocket, метрики доступны в `/api/metrics`.

## Скриншоты

Скриншоты выполнения заданий находятся в каталоге [`screenshots`](screenshots).
Все они сделаны для группы **478**:

1. [Подключение и heartbeat](screenshots/01-connect.png)
2. [Ошибка подключения](screenshots/02-connect-error.png)
3. [CRUD: выборка документов](screenshots/03-crud-select.png)
4. [CRUD: обновление документа](screenshots/04-crud-update.png)
5. [Курсоры](screenshots/05-cursors.png)
6. [Агрегации](screenshots/06-aggregations.png)
7. [Индексы](screenshots/07-indexes.png)
8. [Транзакции](screenshots/08-transactions.png)
9. [Change Streams](screenshots/09-change-streams.png)
10. [REST API: список студентов](screenshots/10-api-list.png)
11. [REST API: статистика](screenshots/11-api-stats.png)
12. [REST API: создание](screenshots/12-api-create.png)
13. [REST API: обновление](screenshots/13-api-update.png)
14. [WebSocket](screenshots/14-api-websocket.png)
15. [Метрики](screenshots/15-api-metrics.png)
16. [Структура проекта](screenshots/16-structure.png)
