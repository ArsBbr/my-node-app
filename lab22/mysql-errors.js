const mysql = require('mysql2/promise');
const { config, singleConfig, createPool, studentInfo } = require('./config/db');

function showError(label, err) {
  const message = err.message || (err.code === 'ECONNREFUSED' ? 'server unavailable' : 'unknown error');
  const prefix = '[' + label + '] ' + (err.code || 'UNKNOWN') + ': ';
  const limit = 78;
  const words = message.split(/\s+/).filter(Boolean);
  let line = prefix;
  for (const word of words) {
    if (line.length > prefix.length && (line + ' ' + word).length > limit) {
      console.error(line);
      line = '  ' + word;
    } else {
      line += (line.length === prefix.length ? '' : ' ') + word;
    }
  }
  console.error(line);
}

async function categoryDemo() {
  console.log('=== Error categories ===');
  let cn;
  try {
    cn = await mysql.createConnection(singleConfig({ port: 9999 }));
    await cn.execute('SELECT 1');
  } catch (err) { showError('ECONNREFUSED', err); } finally { if (cn) await cn.end(); }

  try {
    cn = await mysql.createConnection(singleConfig({ password: 'wrong_password' }));
    await cn.execute('SELECT 1');
  } catch (err) { showError('ER_ACCESS_DENIED_ERROR', err); } finally { if (cn) await cn.end(); }

  const pool = createPool();
  await pool.execute(
    'INSERT IGNORE INTO students (id, name, group_name, course, grade) VALUES (1, ?, ?, 2, 4.5)',
    ['Иван', '478']
  );
  try {
    await pool.execute('SELECT * FRM students');
  } catch (err) { showError('ER_PARSE_ERROR', err); }
  try {
    await pool.execute('INSERT INTO students (id, name, group_name, course) VALUES (?, ?, ?, ?)', [1, 'Дубль', '478', 1]);
  } catch (err) { showError('ER_DUP_ENTRY', err); }
  try {
    await pool.execute('INSERT INTO students (name, group_name, course) VALUES (?, ?, ?)', [null, '478', 1]);
  } catch (err) { showError('ER_BAD_NULL_ERROR', err); }
  await pool.end();
}

async function poolErrorDemo() {
  console.log('');
  console.log('=== Pool error handling ===');
  const pool = createPool();
  pool.on('error', (err) => {
    showError('POOL ERROR', err);
    if (err.code === 'PROTOCOL_CONNECTION_LOST') console.log('[POOL] Recreating pool...');
  });
  await pool.execute('SELECT 1');
  console.log('+ Pool query executed, no errors');
  await pool.end();
}

async function streamingDemo() {
  console.log('');
  console.log('=== Streaming query ===');
  const pool = createPool();
  await pool.execute('CREATE TABLE IF NOT EXISTS big_data (id INT PRIMARY KEY, value VARCHAR(50)) ENGINE=InnoDB');
  await pool.execute('DELETE FROM big_data');
  const batch = [];
  for (let i = 1; i <= 100000; i++) {
    batch.push([i, 'value_' + i]);
    if (batch.length === 1000) {
      await pool.query('INSERT INTO big_data (id, value) VALUES ?', [batch]);
      batch.length = 0;
    }
  }
  console.log('Generated 100000 rows');
  const started = Date.now();
  const connection = await pool.getConnection();
  const query = connection.connection.query('SELECT * FROM big_data');
  let count = 0;
  let peak = process.memoryUsage().heapUsed;
  await new Promise((resolve) => {
    query
      .stream()
      .on('data', () => {
        count++;
        if (count % 10000 === 0) {
          peak = Math.max(peak, process.memoryUsage().heapUsed);
          console.log('[STREAM] ' + count + ' (' + Math.round(count / 1000) + '%)');
        }
      })
      .on('error', (err) => showError('STREAM', err))
      .on('end', async () => {
        console.log('+ Processed ' + count + ' rows in ' + ((Date.now() - started) / 1000).toFixed(1) + ' sec');
        console.log('Peak memory: ' + Math.round(peak / 1024 / 1024) + ' MB');
        console.log('');
        console.log('=== Full SELECT comparison ===');
        try {
          const before = process.memoryUsage().heapUsed;
          const [rows] = await pool.execute('SELECT * FROM big_data');
          console.log('Loaded ' + rows.length + ' rows, memory delta: ' + Math.round((process.memoryUsage().heapUsed - before) / 1024 / 1024) + ' MB');
        } catch (err) {
          showError('FULL SELECT', err);
        }
        connection.release();
        await pool.end();
        resolve();
      });
  });
}

async function transactionDemo() {
  console.log('');
  console.log('=== Transaction ===');
  const pool = createPool();
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    await connection.execute('INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', ['Транзакция 1', '478', 1, 4.0]);
    console.log('+ INSERT 1 done');
    await connection.execute('INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', ['Транзакция 2', '478', 1, 4.1]);
    console.log('+ INSERT 2 done');
    await connection.execute('INSERT INTO students (id, name, group_name, course) VALUES (?, ?, ?, ?)', [1, 'Дубликат', '478', 1]);
    console.log('x INSERT 3 failed');
  } catch (err) {
    showError('TRANSACTION', err);
    if (connection) await connection.rollback();
    console.log('Rollback performed');
  } finally {
    if (connection) connection.release();
    console.log('Connection returned to pool');
    await pool.end();
  }
}

(async () => {
  studentInfo();
  console.log('');
  await categoryDemo();
  await poolErrorDemo();
  await streamingDemo();
  await transactionDemo();
})();
