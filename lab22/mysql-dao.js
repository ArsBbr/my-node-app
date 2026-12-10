const { createPool, studentInfo } = require('./config/db');

const GROUP = process.env.STUDENT_GROUP || '478';
const GROUP_PATTERN = /^\d{3}$/;

function validate(data) {
  if (!data.name || data.name.length < 2 || data.name.length > 100) throw new Error('name must be 2-100 characters');
  if (!GROUP_PATTERN.test(data.group_name)) throw new Error('group_name must contain exactly 3 digits');
  if (!Number.isInteger(data.course) || data.course < 1 || data.course > 4) throw new Error('course must be 1-4');
  if (data.grade !== null && data.grade !== undefined && (data.grade < 0 || data.grade > 5)) throw new Error('grade must be 0-5');
}

class StudentDAO {
  constructor(pool) {
    this.pool = pool;
  }

  async create(data) {
    validate(data);
    const [result] = await this.pool.execute(
      'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
      [data.name, data.group_name, data.course, data.grade ?? null]
    );
    return result.insertId;
  }

  async findById(id) {
    const [rows] = await this.pool.execute('SELECT * FROM students WHERE id = ?', [id]);
    return rows[0] || null;
  }

  async findAll(options = {}) {
    const limit = options.limit ?? 10;
    const offset = options.offset ?? 0;
    const where = [];
    const values = [];
    if (options.group_name) { where.push('group_name = ?'); values.push(options.group_name); }
    if (options.course) { where.push('course = ?'); values.push(options.course); }
    if (options.grade_min !== undefined) { where.push('grade >= ?'); values.push(options.grade_min); }
    if (options.grade_max !== undefined) { where.push('grade <= ?'); values.push(options.grade_max); }
    const clause = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const sortMap = {
      name_asc: 'name ASC', name_desc: 'name DESC',
      grade_asc: 'grade ASC', grade_desc: 'grade DESC',
      created_asc: 'created_at ASC', created_desc: 'created_at DESC'
    };
    const order = sortMap[options.sort] || 'id ASC';
    const [rows] = await this.pool.execute(
      'SELECT * FROM students ' + clause + ' ORDER BY ' + order + ' LIMIT ? OFFSET ?',
      [...values, limit, offset]
    );
    const [[count]] = await this.pool.execute('SELECT COUNT(*) AS total FROM students ' + clause, values);
    return {
      rows,
      meta: { total: count.total, page: Math.floor(offset / limit) + 1, pages: Math.ceil(count.total / limit) }
    };
  }

  async update(id, data) {
    validate(data);
    const [result] = await this.pool.execute(
      'UPDATE students SET name = ?, group_name = ?, course = ?, grade = ? WHERE id = ?',
      [data.name, data.group_name, data.course, data.grade ?? null, id]
    );
    return result;
  }

  async delete(id) {
    const [result] = await this.pool.execute('DELETE FROM students WHERE id = ?', [id]);
    return result.affectedRows;
  }

  async search(query) {
    const [rows] = await this.pool.execute(
      'SELECT id, name, group_name, grade FROM students WHERE name LIKE ? ORDER BY name',
      ['%' + query + '%']
    );
    return rows;
  }

  async getStats() {
    const [[common]] = await this.pool.execute(
      'SELECT COUNT(*) AS total, AVG(grade) AS avg_grade, MIN(grade) AS min_grade, MAX(grade) AS max_grade FROM students'
    );
    const [byGroup] = await this.pool.execute('SELECT group_name, COUNT(*) AS count FROM students GROUP BY group_name');
    const [byCourse] = await this.pool.execute('SELECT course, COUNT(*) AS count FROM students GROUP BY course ORDER BY course');
    return { common, byGroup, byCourse };
  }
}

function printRows(rows) {
  rows.forEach((r) => console.log('  id=' + r.id + ', name=' + r.name + ', group=' + r.group_name + ', grade=' + Number(r.grade || 0).toFixed(2)));
}

(async () => {
  studentInfo();
  console.log('');
  console.log('=== StudentDAO ===');
  const dao = new StudentDAO(createPool());
  try {
    console.log('');
    console.log('--- Create with validation ---');
    const id = await dao.create({ name: 'Иван', group_name: GROUP, course: 2, grade: 4.5 });
    console.log('+ Created: id=' + id + ', name=Иван');
    for (const bad of [
      { name: 'Я', group_name: GROUP, course: 2, grade: 4 },
      { name: 'Иван', group_name: '48', course: 2, grade: 4 }
    ]) {
      try { await dao.create(bad); } catch (err) { console.log('x Error: ' + err.message); }
    }

    console.log('');
    console.log('--- Pagination ---');
    const page = await dao.findAll({ limit: 5, offset: 0 });
    console.log('findAll({limit:5, offset:0}): total=' + page.meta.total + ', page=' + page.meta.page + '/' + page.meta.pages);
    printRows(page.rows);

    console.log('');
    console.log('--- Filters ---');
    const byCourse = await dao.findAll({ group_name: GROUP, course: 2 });
    console.log('Group + course: found=' + byCourse.meta.total);
    const byGrade = await dao.findAll({ grade_min: 4.0, grade_max: 5.0 });
    console.log('Grade range: found=' + byGrade.meta.total);

    console.log('');
    console.log('--- Search ---');
    const found = await dao.search('Иван');
    console.log("search('Иван'): found=" + found.length);
    printRows(found);

    console.log('');
    console.log('--- Stats ---');
    const stats = await dao.getStats();
    console.log('Total: ' + stats.common.total);
    console.log('Average grade: ' + Number(stats.common.avg_grade || 0).toFixed(2));
    console.log('Min: ' + stats.common.min_grade + ', Max: ' + stats.common.max_grade);
    stats.byGroup.forEach((r) => console.log('  ' + r.group_name + ': ' + r.count));
    stats.byCourse.forEach((r) => console.log('  course ' + r.course + ': ' + r.count));
  } catch (err) {
    console.error('x ' + err.code + ': ' + err.message);
  } finally {
    await dao.pool.end();
  }
})();
