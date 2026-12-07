const { createPool, studentInfo } = require('./config/db');

const GROUP = process.env.STUDENT_GROUP || '478';
const pool = createPool();

async function createTable() {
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
  console.log('+ Table students created');
}

async function insertDemo() {
  const [one] = await pool.execute(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
    ['Иван', GROUP, 2, 4.5]
  );
  console.log('+ Student inserted: id=' + one.insertId + ', affectedRows=' + one.affectedRows);

  const [many] = await pool.execute(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?), (?, ?, ?, ?), (?, ?, ?, ?)',
    ['Мария', GROUP, 2, 3.8, 'Петр', GROUP, 3, 4.2, 'Анна', GROUP, 1, 4.9]
  );
  console.log('+ Inserted 3 students: affectedRows=' + many.affectedRows);
}

async function selectDemo() {
  const [all] = await pool.execute('SELECT * FROM students ORDER BY id');
  console.log('');
  console.log('All students:');
  all.forEach((r) => console.log('  id=' + r.id + ', name=' + r.name + ', group=' + r.group_name + ', grade=' + Number(r.grade).toFixed(2)));

  const [filtered] = await pool.execute(
    'SELECT id, name, grade FROM students WHERE group_name = ? ORDER BY grade DESC',
    [GROUP]
  );
  console.log('');
  console.log('Students of group ' + GROUP + ' sorted by grade:');
  filtered.forEach((r) => console.log('  id=' + r.id + ', name=' + r.name + ', grade=' + Number(r.grade).toFixed(2)));

  const [page] = await pool.execute(
    'SELECT id, name FROM students ORDER BY id LIMIT ? OFFSET ?',
    [2, 1]
  );
  console.log('');
  console.log('Pagination LIMIT 2 OFFSET 1:');
  page.forEach((r) => console.log('  id=' + r.id + ', name=' + r.name));
}

async function updateDemo() {
  const [first] = await pool.execute(
    'UPDATE students SET grade = ? WHERE id = ?',
    [4.7, 1]
  );
  console.log('');
  console.log('+ Student id=1 updated: affectedRows=' + first.affectedRows + ', changedRows=' + first.changedRows);

  const [again] = await pool.execute(
    'UPDATE students SET grade = ? WHERE id = ?',
    [4.7, 1]
  );
  console.log('+ Repeated update: affectedRows=' + again.affectedRows + ', changedRows=' + again.changedRows);
}

async function deleteDemo() {
  const [deleted] = await pool.execute('DELETE FROM students WHERE id = ?', [1]);
  console.log('');
  console.log('+ Student id=1 deleted: affectedRows=' + deleted.affectedRows);

  const [groupDeleted] = await pool.execute('DELETE FROM students WHERE group_name = ?', ['GROUP_TO_DELETE']);
  console.log('+ Group cleanup affectedRows=' + groupDeleted.affectedRows);
}

async function injectionDemo() {
  console.log('');
  console.log('=== SQL injection protection ===');
  const payload = "'; DROP TABLE students; --";
  console.log('Injection payload: ' + JSON.stringify(payload));
  const [safe] = await pool.execute('SELECT * FROM students WHERE name = ?', [payload]);
  console.log('+ Parameterized query returned ' + safe.length + ' rows, table intact');
  console.log('x Concatenation would drop the table');
}

(async () => {
  studentInfo();
  console.log('');
  try {
    await createTable();
    console.log('');
    console.log('=== INSERT ===');
    await insertDemo();
    console.log('');
    console.log('=== SELECT ===');
    await selectDemo();
    console.log('');
    console.log('=== UPDATE ===');
    await updateDemo();
    console.log('');
    console.log('=== DELETE ===');
    await deleteDemo();
    await injectionDemo();
  } catch (err) {
    console.error('x ' + err.code + ': ' + err.message);
  } finally {
    await pool.end();
  }
})();
