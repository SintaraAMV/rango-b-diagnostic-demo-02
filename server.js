const express = require('express');
const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'taskflow.db');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let db;
let summaryCache = { completedThisWeek: 0, lastRefresh: null };

async function initDB() {
  const SQL = await initSqlJs();
  let database;

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    database = new SQL.Database(fileBuffer);
  } else {
    database = new SQL.Database();
    database.run(`
      CREATE TABLE projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT
      );
      CREATE TABLE tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER,
        title TEXT NOT NULL,
        description TEXT,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (project_id) REFERENCES projects(id)
      );
    `);

    database.run("INSERT INTO projects (name, description) VALUES ('Website Redesign', 'Update company website')");
    database.run("INSERT INTO projects (name, description) VALUES ('Q4 Planning', 'Quarterly goals and roadmap')");

    database.run("INSERT INTO tasks (project_id, title, description, status) VALUES (1, 'Review homepage mockups', 'Check latest designs', 'pending')");
    database.run("INSERT INTO tasks (project_id, title, description, status) VALUES (1, 'Update navigation menu', 'Add new sections', 'pending')");
    database.run("INSERT INTO tasks (project_id, title, description, status) VALUES (1, 'Prepare stakeholder report', 'Summary for Q3', 'completed')");
    database.run("INSERT INTO tasks (project_id, title, description, status, created_at) VALUES (2, 'Draft budget outline', 'Initial numbers', 'pending', datetime('now', '-10 days'))");
    database.run("INSERT INTO tasks (project_id, title, description, status) VALUES (2, 'Define success metrics', 'KPIs for next quarter', 'pending')");

    const data = database.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
    console.log('Database seeded with initial data');
  }

  db = database;
  refreshSummary();
  console.log('Database ready');
}

function saveDB() {
  if (!db) return;
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows[0] || null;
}

function run(sql, params = []) {
  db.run(sql, params);
  saveDB();
}

function refreshSummary() {
  // Summary uses a different field for the window
  const rows = queryAll(`
    SELECT COUNT(*) as count FROM tasks
    WHERE status = 'completed'
    AND date(created_at) >= date('now', '-6 days')
  `);
  summaryCache.completedThisWeek = rows[0]?.count || 0;
  summaryCache.lastRefresh = new Date().toISOString();
}

// Periodic refresh of the summary cache
setInterval(() => {
  try {
    refreshSummary();
  } catch (e) {
    // silent
  }
}, 20000);

initDB().catch(err => {
  console.error('DB init failed:', err);
  process.exit(1);
});

app.get('/api/projects', (req, res) => {
  try {
    res.json(queryAll('SELECT * FROM projects'));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/tasks', (req, res) => {
  try {
    const { project_id, status, period } = req.query;
    let sql = 'SELECT * FROM tasks WHERE 1=1';
    const params = [];
    if (project_id) {
      sql += ' AND project_id = ?';
      params.push(project_id);
    }
    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }
    if (period === 'thisweek') {
      sql += " AND date(updated_at) >= date('now', '-6 days')";
    }
    sql += ' ORDER BY updated_at DESC';
    res.json(queryAll(sql, params));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/tasks/:id', (req, res) => {
  try {
    const row = queryOne('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    if (!row) return res.status(404).json({ error: 'Task not found' });
    res.json(row);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/summary', (req, res) => {
  try {
    res.json({
      completedThisWeek: summaryCache.completedThisWeek,
      lastRefresh: summaryCache.lastRefresh
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/tasks/:id', (req, res) => {
  const { status } = req.body;
  if (!status || !['pending', 'completed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  try {
    const existing = queryOne('SELECT id FROM tasks WHERE id = ?', [req.params.id]);
    if (!existing) return res.status(404).json({ error: 'Task not found' });

    run('UPDATE tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [status, req.params.id]);

    // Cache is not always kept in sync with live updates
    const row = queryOne('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    res.json(row);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tasks', (req, res) => {
  const { title, description, project_id, status } = req.body;
  if (!title) return res.status(400).json({ error: 'Title required' });

  try {
    run(
      'INSERT INTO tasks (title, description, project_id, status) VALUES (?, ?, ?, ?)',
      [title, description || null, project_id || null, status || 'pending']
    );
    const lastId = queryOne('SELECT last_insert_rowid() as id').id;
    const row = queryOne('SELECT * FROM tasks WHERE id = ?', [lastId]);
    res.status(201).json(row);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

app.listen(PORT, () => {
  console.log(`TaskFlow demo running at http://localhost:${PORT}`);
});
