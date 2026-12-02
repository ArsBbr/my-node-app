// Лабораторная работа №21, задание 3: pipe() и pipeline()
const fs = require('fs');
const path = require('path');
const { Transform, pipeline } = require('stream');
const { promisify } = require('util');

const pipelineAsync = promisify(pipeline);
const inputPath = path.join(__dirname, 'input.txt');
const outPipe = path.join(__dirname, 'output-pipe.txt');
const outPipeline = path.join(__dirname, 'output-pipeline.txt');
const outChain = path.join(__dirname, 'output-chain.txt');
const missing = path.join(__dirname, 'missing.txt');

function sizeOf(file) {
  return fs.existsSync(file) ? fs.statSync(file).size : 0;
}

async function demoPipeSuccess() {
  console.log('=== Демонстрация pipe() ===');
  console.log(`Чтение: ${path.basename(inputPath)}`);
  console.log(`Запись: ${path.basename(outPipe)}`);
  await pipelineAsync(fs.createReadStream(inputPath), fs.createWriteStream(outPipe));
  console.log('✔ Копирование завершено');
  console.log(`Размер: ${sizeOf(outPipe)} байт\n`);
}

async function demoPipeError() {
  console.log('=== Демонстрация pipe() с ошибкой ===');
  console.log(`Чтение: ${path.basename(missing)}`);
  const target = fs.createWriteStream(path.join(__dirname, 'output-error-pipe.txt'));
  await new Promise((resolve) => {
    fs.createReadStream(missing)
      .on('error', (err) => {
        console.log(`✖ Ошибка: ${err.message}`);
        console.log(`⚠ Внимание: pipe() не закрыл целевой поток! (target.destroyed = ${target.destroyed})`);
        console.log('⚠ Возможна утечка ресурсов — поток нужно закрывать вручную.\n');
        target.destroy();
        resolve();
      })
      .pipe(target);
  });
}

async function demoPipelineSuccess() {
  console.log('=== Демонстрация pipeline() ===');
  console.log(`Чтение: ${path.basename(inputPath)}`);
  console.log(`Запись: ${path.basename(outPipeline)}`);
  await pipelineAsync(fs.createReadStream(inputPath), fs.createWriteStream(outPipeline));
  console.log('✔ Копирование завершено');
  console.log(`Размер: ${sizeOf(outPipeline)} байт\n`);
}

async function demoPipelineError() {
  console.log('=== Демонстрация pipeline() с ошибкой ===');
  console.log(`Чтение: ${path.basename(missing)}`);
  const target = fs.createWriteStream(path.join(__dirname, 'output-error-pipeline.txt'));
  await new Promise((resolve) => {
    pipeline(fs.createReadStream(missing), target, (err) => {
      console.log(`✖ Ошибка: ${err.code}: ${err.message}`);
      console.log(`✔ Все потоки автоматически закрыты (target.destroyed = ${target.destroyed})`);
      console.log('✔ Утечек нет — достаточно одного колбэка.\n');
      resolve();
    });
  });
}

async function demoChain() {
  const upper = new Transform({
    transform(chunk, enc, cb) { cb(null, chunk.toString().toUpperCase()); },
  });
  const reverse = new Transform({
    transform(chunk, enc, cb) { cb(null, chunk.toString().split('').reverse().join('')); },
  });

  console.log('=== Цепочка потоков ===');
  console.log('input.txt → uppercase → reverse → output-chain.txt');
  await pipelineAsync(fs.createReadStream(inputPath), upper, reverse, fs.createWriteStream(outChain));
  console.log('✔ Обработка завершена');
  console.log(`Размер: ${sizeOf(outChain)} байт\n`);
}

(async () => {
  await demoPipeSuccess();
  await demoPipeError();
  await demoPipelineSuccess();
  await demoPipelineError();
  await demoChain();
})().catch((err) => console.error('[ERROR]', err));
