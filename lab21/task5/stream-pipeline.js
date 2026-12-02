// Лабораторная работа №21, задание 5: конвейер обработки с backpressure и мониторингом
const fs = require('fs');
const path = require('path');
const { Readable, Transform, Writable, pipeline } = require('stream');
const { promisify } = require('util');

const pipelineAsync = promisify(pipeline);

const TOTAL = 10000;
const BATCH = 100;
const GROUP = '478';
const csvPath = path.join(__dirname, 'students.csv');
const logPath = path.join(__dirname, 'errors.log');

const names = ['Иван', 'Мария', 'Петр', 'Анна', 'Дмитрий', 'Елена', 'Сергей', 'Ольга'];
const surnames = ['Иванов', 'Петрова', 'Сидоров', 'Кузнецова', 'Смирнов', 'Попова'];

const stats = {
  generated: 0, validated: 0, enriched: 0, filtered: 0, written: 0, errors: 0,
};

function resetStats() {
  Object.keys(stats).forEach((k) => { stats[k] = 0; });
  fs.writeFileSync(csvPath, 'id,name,group,course,grade,averageGrade\n', 'utf8');
  fs.writeFileSync(logPath, '', 'utf8');
}

// Источник: 10000 студентов, генерация порциями по 100 объектов
function createSource(total) {
  let generated = 0;
  let seed = 478; // номер группы 478 используется как seed
  let sending = false;
  return new Readable({
    objectMode: true,
    read() {
      if (sending || generated >= total) return;
      sending = true;
      const batch = [];
      const end = Math.min(generated + BATCH, total);
      while (generated < end) {
        const id = ++generated;
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const r = seed / 0x7fffffff;
        const student = {
          id,
          name: `${names[id % names.length]} ${surnames[(id * 3) % surnames.length]}`,
          group: GROUP,
          course: 2 + (id % 4),
          grade: Math.round((3 + r * 2) * 10) / 10,
        };
        if (id % 777 === 0) delete student.name;
        if (id % 911 === 0) student.grade = 'некорректно';
        batch.push(student);
      }
      setTimeout(() => {
        batch.forEach((item) => this.push(item));
        sending = false;
        if (generated >= total) this.push(null);
      }, 20);
    },
  });
}

class ValidateTransform extends Transform {
  constructor() { super({ objectMode: true, highWaterMark: 16 }); }
  _transform(student, enc, cb) {
    if (!student.name || !Number.isFinite(Number(student.grade))) {
      stats.errors++;
      const line = `[${new Date().toISOString()}] [${GROUP}] Ошибка валидации: id=${student.id}, отсутствует name или некорректный grade\n`;
      fs.appendFileSync(logPath, line, 'utf8');
      return cb(); // бракованные записи не идут дальше
    }
    stats.validated++;
    cb(null, student);
  }
}

class EnrichTransform extends Transform {
  constructor() { super({ objectMode: true, highWaterMark: 16 }); }
  _transform(student, enc, cb) {
    stats.enriched++;
    student.averageGrade = Math.round(Number(student.grade) * 0.96 * 10) / 10;
    cb(null, student);
  }
}

class FilterTransform extends Transform {
  constructor() { super({ objectMode: true, highWaterMark: 16 }); }
  _transform(student, enc, cb) {
    if (Number(student.grade) > 3) {
      stats.filtered++;
      cb(null, student);
    } else {
      cb();
    }
  }
}

class FormatTransform extends Transform {
  constructor() { super({ objectMode: true, highWaterMark: 16 }); }
  _transform(student, enc, cb) {
    cb(null, `${student.id},${student.name},${student.group},${student.course},${student.grade},${student.averageGrade}\n`);
  }
}

let backpressureShown = false;

class CsvWritable extends Writable {
  constructor() { super({ highWaterMark: 16 }); }
  _write(chunk, enc, cb) {
    stats.written++;
    if (!backpressureShown && this.writableLength >= this.writableHighWaterMark) {
      backpressureShown = true;
      console.log('[BACKPRESSURE] Writable переполнен, пауза 50 мс');
      setTimeout(() => {
        fs.appendFileSync(csvPath, chunk, 'utf8');
        console.log('[DRAIN] Продолжаем запись');
        cb();
      }, 50);
      return;
    }
    fs.appendFileSync(csvPath, chunk, 'utf8');
    cb();
  }
}

function progress(generated) {
  const pct = Math.round((generated / TOTAL) * 100);
  const filled = Math.round(pct / 5);
  const bar = '█'.repeat(filled) + '░'.repeat(20 - filled);
  const elapsed = (Date.now() - startDate) / 1000;
  const speed = elapsed > 0 ? Math.round(generated / elapsed) : 0;
  console.log(`[PROGRESS] ${bar} ${pct}% | ${generated}/${TOTAL} | ${speed} записей/сек`);
}

let startDate = Date.now();

function createStreams() {
  return [
    createSource(TOTAL),
    new Transform({
      objectMode: true,
      transform(student, enc, cb) {
        stats.generated++;
        if (stats.generated % 2000 === 0) progress(stats.generated);
        cb(null, student);
      },
    }),
    new ValidateTransform(),
    new EnrichTransform(),
    new FilterTransform(),
    new FormatTransform(),
    new CsvWritable(),
  ];
}

function runWithTimeout(timeoutMs) {
  return new Promise((resolve) => {
    const streams = createStreams();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      // корректно закрываем все потоки при отмене по таймауту
      streams.forEach((s) => s.destroy(new Error('Таймаут обработки')));
    }, timeoutMs);
    const started = Date.now();

    pipeline(...streams, (err) => {
      clearTimeout(timer);
      const elapsed = ((Date.now() - started) / 1000).toFixed(1);
      if (timedOut) {
        console.log('✖ Таймаут! Обработка отменена');
        console.log('✔ Все потоки корректно закрыты');
        console.log('✔ Ресурсы освобождены\n');
      } else if (err) {
        console.error(`[ERROR] ${err.message}\n`);
      } else {
        console.log('\n=== Результаты ===');
        console.log(`Всего сгенерировано:    ${stats.generated}`);
        console.log(`Прошло валидацию:       ${stats.validated}`);
        console.log(`Обогащено:              ${stats.enriched}`);
        console.log(`Отфильтровано:          ${stats.filtered}`);
        console.log(`Записано в CSV:         ${stats.written}`);
        console.log(`Ошибок:                 ${stats.errors}`);
        console.log(`Время выполнения:       ${elapsed} сек`);
        console.log(`Средняя скорость:       ${Math.round(stats.generated / elapsed)} записей/сек\n`);
        console.log(`Файл: students.csv (${(fs.statSync(csvPath).size / 1024 / 1024).toFixed(2)} МБ)\n`);
      }
      resolve();
    });
  });
}

async function demoAsyncIterator() {
  console.log('=== Сравнение с async iterator ===');
  resetStats();
  backpressureShown = false;
  const started = Date.now();
  let written = 0;
  for await (const student of createSource(TOTAL)) {
    stats.generated++;
    if (!student.name || !Number.isFinite(Number(student.grade))) { stats.errors++; continue; }
    if (Number(student.grade) <= 3) continue;
    written++;
  }
  const elapsed = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`[ASYNC] Обработано: ${written} записей за ${elapsed} сек`);
  console.log(`Скорость: ${Math.round(written / elapsed)} записей/сек\n`);
}

(async () => {
  console.log(`=== Конвейер обработки данных (группа ${GROUP}) ===`);
  console.log(`Источник: ${TOTAL} студентов`);
  console.log('Фильтр: оценка > 3\n');

  resetStats();
  startDate = Date.now();
  await runWithTimeout(30000);

  console.log('=== Демонстрация отмены по таймауту ===');
  console.log('Запуск с таймаутом 1 сек...');
  resetStats();
  await runWithTimeout(1000);

  await demoAsyncIterator();
})().catch((err) => console.error('[ERROR]', err));
