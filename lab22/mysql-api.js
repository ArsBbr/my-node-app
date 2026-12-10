const Koa = require('koa');
const Router = require('koa-router');
const bodyParser = require('koa-bodyparser');
const { createPool, studentInfo } = require('./config/db');

const app = new Koa();
const router = new Router();
const cache = new Map();

app.use(bodyParser());

app.use(async (ctx, next) => {
  const started = Date.now();
  ctx.db = pool;
  await next();
  console.log('[' + ctx.method + '] ' + ctx.path + ' ' + ctx.status + ' ' + (Date.now() - started) + 'ms');
});

app.use(async (ctx, next) => {
  try {
    await next();
  } catch (err) {
    ctx.status = err.status || 500;
    ctx.body = { error: err.code || 'INTERNAL_ERROR', message: err.message };
    console.error('[ERROR]', err.code, err.message);
  }
});

const pool = createPool();

async function migrate() {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS students (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      group_name VARCHAR(20) NOT NULL,
      course INT NOT NULL,
      grade DECIMAL(3,2),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  console.log('[MIGRATION] students table ready');
}

router.get('/health', async (ctx) => {
  const [rows] = await ctx.db.execute('SELECT 1 AS ok');
  ctx.body = { status: 'ok', database: rows[0].ok === 1 };
});

router.get('/students', async (ctx) => {
  const key = 'students:' + JSON.stringify(ctx.query);
  if (cache.has(key)) {
    ctx.body = { source: 'cache', data: cache.get(key) };
    return;
  }
  const limit = Number(ctx.query.limit || 10);
  const offset = Number(ctx.query.offset || 0);
  const [rows] = await ctx.db.execute('SELECT * FROM students ORDER BY id LIMIT ? OFFSET ?', [limit, offset]);
  cache.set(key, rows);
  ctx.body = { source: 'database', data: rows };
});

router.get('/students/:id', async (ctx) => {
  const [rows] = await ctx.db.execute('SELECT * FROM students WHERE id = ?', [ctx.params.id]);
  if (!rows.length) ctx.throw(404, 'Student not found');
  ctx.body = rows[0];
});

router.post('/students', async (ctx) => {
  const { name, group_name, course, grade } = ctx.request.body;
  const [result] = await ctx.db.execute(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
    [name, group_name, course, grade ?? null]
  );
  cache.clear();
  ctx.status = 201;
  ctx.body = { id: result.insertId, affectedRows: result.affectedRows };
});

router.put('/students/:id', async (ctx) => {
  const { name, group_name, course, grade } = ctx.request.body;
  const [result] = await ctx.db.execute(
    'UPDATE students SET name = ?, group_name = ?, course = ?, grade = ? WHERE id = ?',
    [name, group_name, course, grade ?? null, ctx.params.id]
  );
  cache.clear();
  ctx.body = { affectedRows: result.affectedRows, changedRows: result.changedRows };
});

router.delete('/students/:id', async (ctx) => {
  const [result] = await ctx.db.execute('DELETE FROM students WHERE id = ?', [ctx.params.id]);
  cache.clear();
  ctx.body = { affectedRows: result.affectedRows };
});

router.post('/transactions', async (ctx) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const items = ctx.request.body.items || [];
    for (const item of items) {
      await connection.execute(
        'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
        [item.name, item.group_name, item.course, item.grade ?? null]
      );
    }
    await connection.commit();
    ctx.body = { committed: items.length };
  } catch (err) {
    await connection.rollback();
    ctx.status = 409;
    ctx.body = { committed: false, error: err.code };
  } finally {
    connection.release();
  }
});

router.get('/cache', async (ctx) => {
  ctx.body = { keys: [...cache.keys()] };
});

router.delete('/cache', async (ctx) => {
  cache.clear();
  ctx.body = { cleared: true };
});

app.use(router.routes()).use(router.allowedMethods());

(async () => {
  studentInfo();
  await migrate();
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => console.log('REST API listening on http://localhost:' + port));
})();
