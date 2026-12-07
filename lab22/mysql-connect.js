const mysql = require('mysql2/promise');
const { singleConfig, createPool, studentInfo } = require('./config/db');

function describeError(err) {
  if (err.code === 'ECONNREFUSED') return 'ECONNREFUSED: server unavailable';
  if (err.code === 'ER_ACCESS_DENIED_ERROR') return 'ER_ACCESS_DENIED_ERROR: invalid credentials';
  if (err.code === 'ER_BAD_DB_ERROR') return 'ER_BAD_DB_ERROR: database not found';
  return err.code + ': ' + err.message;
}

async function singleConnection() {
  console.log('=== Single connection ===');
  let connection;
  try {
    connection = await mysql.createConnection(singleConfig());
    console.log('+ Connection established');
    const [rows] = await connection.execute('SELECT VERSION() AS version, DATABASE() AS db, USER() AS user');
    console.log('MySQL version: ' + rows[0].version);
    console.log('Current database: ' + rows[0].db);
    console.log('User: ' + rows[0].user);
  } catch (err) {
    console.error('x ' + describeError(err));
  } finally {
    if (connection) {
      await connection.end();
      console.log('x Connection closed');
    }
  }
}

async function pooledConnection() {
  console.log('');
  console.log('=== Connection pool ===');
  const pool = createPool();
  console.log('+ Pool created (limit: ' + pool.pool.config.connectionConfig.connectionLimit + ')');
  try {
    const [rows] = await pool.execute('SELECT VERSION() AS version, DATABASE() AS db, USER() AS user');
    console.log('MySQL version: ' + rows[0].version);
    console.log('Current database: ' + rows[0].db);
    console.log('User: ' + rows[0].user);
    console.log('Connections in pool: ' + pool.pool.config.connectionConfig.connectionLimit);
    console.log('+ Pool ready for queries');
  } catch (err) {
    console.error('x ' + describeError(err));
  } finally {
    await pool.end();
  }
}

async function badPasswordDemo() {
  console.log('');
  console.log('=== Invalid password demo ===');
  let connection;
  try {
    connection = await mysql.createConnection(singleConfig({ password: 'wrong_password' }));
    await connection.execute('SELECT 1');
  } catch (err) {
    console.error('x ' + describeError(err));
  } finally {
    if (connection) await connection.end();
  }
}

(async () => {
  studentInfo();
  console.log('');
  await singleConnection();
  await pooledConnection();
  await badPasswordDemo();
})();
