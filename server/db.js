import sqlite3 from "sqlite3";
import { open } from "sqlite";
import path from "path";
import fs from "fs";

export async function getDB() {
  const file = path.join(process.cwd(), "data.db");
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, "");
  }

  const db = await open({
    filename: file,
    driver: sqlite3.Database
  });

  await db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS summaries (
      id TEXT PRIMARY KEY,
      prompt TEXT,
      summary TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip TEXT,
      method TEXT,
      route TEXT,
      status INTEGER,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  return db;
}


// export async function getDB() {
//   const file = path.join(process.cwd(), "data.db");
//   if (!fs.existsSync(file)) {
//     fs.writeFileSync(file, "");
//   }
//   const db = await open({
//     filename: file,
//     driver: sqlite3.Database
//   });
//   await db.exec(`
//     PRAGMA journal_mode = WAL;
//     CREATE TABLE IF NOT EXISTS summaries (
//       id TEXT PRIMARY KEY,
//       prompt TEXT,
//       summary TEXT,
//       created_at TEXT DEFAULT (datetime('now'))
//     );
//     CREATE TABLE IF NOT EXISTS logs (
//       id INTEGER PRIMARY KEY AUTOINCREMENT,
//       ip TEXT,
//       method TEXT,
//       route TEXT,
//       status INTEGER,
//       created_at TEXT DEFAULT (datetime('now'))
//     );
//   `);
//   return db;
// }
