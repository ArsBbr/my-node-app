# Лабораторная работа №21

**Тема:** Исследование методов работы с потоками в Node.js

**Выполнил:** Барбажинский Арсений, группа 478

## Задания

| Задание | Файл | Что демонстрируется |
| --- | --- | --- |
| 1 (базовый) | `task1/stream-readable.js` | Readable-поток, чанки, события `data` / `end` / `error` |
| 2 (средний) | `task2/stream-writable.js` | Writable-поток, `write()`, `highWaterMark`, backpressure, `drain`, `finish` |
| 3 (продвинутый) | `task3/stream-pipe.js` | `pipe()` vs `pipeline()`, обработка ошибок, цепочка потоков |
| 4 (сложный) | `task4/stream-transform.js` | Transform-потоки, `objectMode`, асинхронные итераторы |
| 5 (экспертный) | `task5/stream-pipeline.js` | Конвейер из 10000 записей, валидация, обогащение, фильтрация, CSV, прогресс, backpressure, таймаут |

## Запуск

```bash
node lab21/task1/stream-readable.js
node lab21/task2/stream-writable.js
node lab21/task3/stream-pipe.js
node lab21/task4/stream-transform.js
node lab21/task5/stream-pipeline.js
```

## Результаты

- `task3/output-pipe.txt`, `task3/output-pipeline.txt`, `task3/output-chain.txt` — результаты копирования и цепочки потоков.
- `task5/students.csv` — обработанные данные (9694 записи).
- `task5/errors.log` — ошибки валидации.
- `screenshots/` — 7 скриншотов, подтверждающих работу всех заданий.
- `task*/output.txt` — вывод консоли для каждого задания.
