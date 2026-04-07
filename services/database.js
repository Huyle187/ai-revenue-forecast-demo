const path = require("path");
const fs = require("fs");
const sqlite3 = require("sqlite3").verbose();

const defaultDbPath = path.join(__dirname, "..", "data", "analysis_results.sqlite");
const dbPath = process.env.DB_PATH
  ? path.resolve(process.cwd(), process.env.DB_PATH)
  : defaultDbPath;

const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new sqlite3.Database(dbPath);

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      resolve(this);
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

async function initDatabase() {
  // Some Windows/dev environments can block journal file writes.
  // MEMORY journal keeps this demo simple and portable.
  await run("PRAGMA journal_mode=MEMORY");
  await run("PRAGMA synchronous=NORMAL");
  await run("PRAGMA temp_store=MEMORY");

  await run(`
    CREATE TABLE IF NOT EXISTS analysis_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      raw_data TEXT NOT NULL,
      ai_result TEXT NOT NULL
    )
  `);
  console.log(`[DB] analysis_results table is ready at ${dbPath}`);
}

async function insertAnalysisResult(createdAt, rawData, aiResult) {
  const result = await run(
    `
    INSERT INTO analysis_results (created_at, raw_data, ai_result)
    VALUES (?, ?, ?)
    `,
    [createdAt, JSON.stringify(rawData), JSON.stringify(aiResult)]
  );

  return result.lastID;
}

async function listAnalysisResults() {
  return all(
    `
    SELECT id, created_at, raw_data, ai_result
    FROM analysis_results
    ORDER BY id DESC
    `
  );
}

async function getAnalysisResultById(id) {
  return get(
    `
    SELECT id, created_at, raw_data, ai_result
    FROM analysis_results
    WHERE id = ?
    `,
    [id]
  );
}

module.exports = {
  db,
  initDatabase,
  insertAnalysisResult,
  listAnalysisResults,
  getAnalysisResultById,
};
