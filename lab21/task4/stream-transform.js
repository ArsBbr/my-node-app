// Лабораторная работа №21, задание 4: Transform-потоки и Object Mode
const { Readable, Transform, Writable, pipeline } = require('stream');
const { promisify } = require('util');

const pipelineAsync = promisify(pipeline);
const TARGET_GROUP = '478';

class UpperCaseTransform extends Transform {
  constructor() {
    super();
  }
  _transform(chunk, encoding, callback) {
    const result = `[478] ${chunk.toString().toUpperCase()}`;
    console.log(`  Вход:  "${chunk.toString()}"`);
    console.log(`  Выход: "${result}"\n`);
    callback(null, result);
  }
}

class JsonParserTransform extends Transform {
  constructor() {
    super({ objectMode: true });
  }
  _transform(chunk, encoding, callback) {
    try {
      callback(null, JSON.parse(chunk.toString()));
    } catch (err) {
      callback(new Error(`Неверный JSON: ${chunk}`));
    }
  }
}

class FilterTransform extends Transform {
  constructor(group) {
    super({ objectMode: true });
    this.group = group;
  }
  _transform(obj, encoding, callback) {
    if (obj.group === this.group) {
      console.log(`[OBJECT] ${JSON.stringify(obj)}`);
      callback(null, obj);
    } else {
      callback(); // объект отфильтрован
    }
  }
}

async function demoUpperCase() {
  console.log('=== Демонстрация Transform-потока ===');
  const source = Readable.from(['группа 478', 'студент баражинский']);
  await pipelineAsync(source, new UpperCaseTransform(), new Writable({
    write(chunk, enc, cb) { cb(); },
  }));
}

async function demoObjectMode() {
  console.log('=== Демонстрация Object Mode ===');
  const people = [
    { id: 1, name: 'Иван', group: '478' },
    { id: 2, name: 'Мария', group: '479' },
    { id: 3, name: 'Петр', group: '478' },
  ];

  const source = Readable.from(people.map((p) => JSON.stringify(p)));
  const parsed = [];
  await pipelineAsync(
    source,
    new JsonParserTransform(),
    new Writable({ objectMode: true, write(obj, enc, cb) { parsed.push(obj); cb(); } }),
  );
  parsed.forEach((obj) => console.log(`[OBJECT] ${JSON.stringify(obj)}`));

  console.log(`\nПосле фильтрации (только ${TARGET_GROUP}):`);
  const filtered = [];
  await pipelineAsync(
    Readable.from(parsed),
    new FilterTransform(TARGET_GROUP),
    new Writable({ objectMode: true, write(obj, enc, cb) { filtered.push(obj); cb(); } }),
  );
  filtered.forEach((obj) => console.log(`[OBJECT] ${JSON.stringify(obj)}`));
  console.log(`Отобрано ${filtered.length} из ${parsed.length} объектов\n`);
}

async function demoAsyncIterator() {
  console.log('=== Демонстрация async iterator ===');
  const readable = Readable.from(['Данные 1', 'Данные 2', 'Данные 3']);
  let i = 0;
  for await (const chunk of readable) {
    console.log(`[ASYNC] Получен чанк ${++i}: "${chunk}"`);
  }
  console.log('[ASYNC] Поток завершён\n');
}

async function demoChain() {
  console.log('=== Цепочка Transform ===');
  console.log('Читаем → UpperCase → Filter → Записываем');
  const lines = [
    'группа 478',
    'студент баражинский',
    'группа 479',
    'лабораторная работа №21',
  ];

  let count = 0;
  await pipelineAsync(
    Readable.from(lines),
    new UpperCaseTransform(),
    new Transform({
      transform(chunk, enc, cb) {
        if (chunk.toString().includes(TARGET_GROUP)) {
          count++;
          cb(null, chunk);
        } else {
          cb();
        }
      },
    }),
    new Writable({ write(chunk, enc, cb) { cb(); } }),
  );
  console.log(`✔ Обработано ${lines.length} строк, отфильтровано ${count}\n`);
}

(async () => {
  await demoUpperCase();
  await demoObjectMode();
  await demoAsyncIterator();
  await demoChain();
})().catch((err) => console.error('[ERROR]', err));
