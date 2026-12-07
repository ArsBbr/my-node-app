require('dotenv').config();
const mysql = require('mysql2/promise');

const config = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'student',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'bbmo_01_23',
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_POOL_LIMIT || 10),
  queueLimit: 0,
};

function createPool(overrides = {}) {
  const pool = mysql.createPool({ ...config, ...overrides });
  pool.on('error', (err) => {
    console.error('[POOL ERROR]', err.code, err.message);
    if (err.code === 'PROTOCOL_CONNECTION_LOST') {
      console.log('[POOL] Recreating pool...');
    }
  });
  return pool;
}

function singleConfig(overrides = {}) {
  return { ...config, ...overrides };
}

function studentInfo() {
  console.log('Student: ' + (process.env.STUDENT_NAME || 'Барбажинский Арсений'));
  console.log('Group: ' + (process.env.STUDENT_GROUP || '478'));
}

module.exports = { config, createPool, singleConfig, studentInfo };
