// Лабораторная работа №21, задание 1: простой Readable-поток
const stream = require('stream');

const GROUP = '478';
const STUDENT = 'Барбажинский Арсений';

const chunks = [
  `Группа: ${GROUP}`,
  `Студент: ${STUDENT}`,
  'Лабораторная работа: №21',
  'Тема: Потоки в Node.js',
];

let index = 0;
let totalBytes = 0;

// Readable-поток генерирует данные по частям в методе _read
const readable = new stream.Readable({
  read() {
    if (index < chunks.length) {
      const chunk = chunks[index++];
      totalBytes += Buffer.byteLength(chunk, 'utf8');
      this.push(chunk);        // очередная порция данных
    } else {
      this.push(null);         // конец потока
    }
  },
});

console.log('=== Демонстрация Readable-потока ===\n');

let count = 0;

// Flowing-режим: подписка на событие data
readable.on('data', (chunk) => {
  count++;
  console.log(`[CHUNK ${count}] ${chunk.toString()}`);
});

readable.on('end', () => {
  console.log('\n[END] Поток завершён');
  console.log(`Всего получено чанков: ${count}`);
  console.log(`Общий размер данных: ${totalBytes} байт`);
});

readable.on('error', (err) => {
  console.error(`[ERROR] ${err.message}`);
});
