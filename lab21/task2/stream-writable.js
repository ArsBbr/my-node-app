// Лабораторная работа №21, задание 2: Writable-поток и backpressure
const { Writable } = require('stream');

const GROUP = '478';
const STUDENT = 'Барбажинский Арсений';

const data = [
  `Группа: ${GROUP}`,
  `Студент: ${STUDENT}`,
  'Лабораторная работа: №21',
  'Тема: Потоки в Node.js',
];

// Маленький буфер, чтобы легко показать backpressure
const writable = new Writable({
  highWaterMark: 16,
  write(chunk, encoding, callback) {
    console.log(`[WRITE] ${chunk.toString()}`);
    setTimeout(() => {
      console.log(`  callback() → чанк обработан (${Buffer.byteLength(chunk)} байт)`);
      callback();               // сообщаем, что чанк обработан
    }, 100);                    // имитация задержки обработки
  },
});

console.log('=== Демонстрация Writable-потока ===\n');
console.log(`highWaterMark = ${writable.writableHighWaterMark} байт\n`);

let index = 0;
let written = 0;

function writeNext() {
  while (index < data.length) {
    const item = data[index++];
    const canContinue = writable.write(item);   // true — буфер не переполнен
    written++;
    console.log(`write() вернул: ${canContinue}${canContinue ? '' : '  ← буфер переполнен!'}`);

    if (!canContinue) {
      // Ждём событие drain, прежде чем продолжить запись
      console.log('[BACKPRESSURE] Писатель приостановлен, ждём drain...');
      writable.once('drain', () => {
        console.log('[DRAIN] Буфер освобождён, продолжаем запись');
        writeNext();
      });
      return;
    }
  }
  writable.end();
}

writable.on('finish', () => {
  console.log('\n[FINISH] Все данные записаны');
  console.log(`Всего записано: ${written} чанка`);
});

writable.on('error', (err) => console.error(`[ERROR] ${err.message}`));

writeNext();
