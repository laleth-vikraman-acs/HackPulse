import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
let connection: DatabaseSync | undefined;
export function database() {
  if (connection) return connection;
  const file = process.env.DB_FILE || ".data/local.sqlite";
  if (
    process.env.NODE_ENV === "production" &&
    (!process.env.DB_FILE ||
      file.endsWith("local.sqlite") ||
      process.env.OTP_PROVIDER === "development")
  )
    throw Error("Configure a dedicated production database and provider");
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  db.exec(
    "PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; BEGIN IMMEDIATE",
  );
  try {
    const version = db.prepare("PRAGMA user_version").get()?.user_version;
    if (version === 0)
      db.exec(`
CREATE TABLE users(id INTEGER PRIMARY KEY AUTOINCREMENT,role TEXT NOT NULL CHECK(role IN ('citizen','department')), mobile TEXT UNIQUE,verified INTEGER,email TEXT,active INTEGER NOT NULL DEFAULT 1,created INTEGER NOT NULL,updated INTEGER NOT NULL,last_login INTEGER);
CREATE UNIQUE INDEX dept_email ON users(lower(email)) WHERE role='department';
CREATE TABLE citizen_profiles(uid INTEGER PRIMARY KEY REFERENCES users,reference TEXT UNIQUE NOT NULL,name TEXT NOT NULL,language TEXT NOT NULL,district TEXT);
CREATE TABLE department_profiles(uid INTEGER PRIMARY KEY REFERENCES users,login TEXT COLLATE NOCASE UNIQUE NOT NULL,name TEXT NOT NULL,password TEXT NOT NULL,position TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE consent_records(uid INTEGER PRIMARY KEY REFERENCES users,accepted INTEGER NOT NULL,at INTEGER NOT NULL);
CREATE TABLE sessions(token TEXT PRIMARY KEY,uid INTEGER NOT NULL REFERENCES users,expires INTEGER NOT NULL);
CREATE INDEX session_expiry ON sessions(expires);
CREATE TABLE verification_challenges(id TEXT PRIMARY KEY,binding TEXT UNIQUE NOT NULL,mobile TEXT UNIQUE NOT NULL,purpose TEXT NOT NULL,provider TEXT NOT NULL,profile TEXT,service TEXT,sid TEXT,proof TEXT,attempts INTEGER DEFAULT 0,busy INTEGER DEFAULT 0,created INTEGER NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE authentication_events(id INTEGER PRIMARY KEY,uid INTEGER REFERENCES users,event TEXT NOT NULL,at INTEGER NOT NULL);
CREATE TABLE limits(bucket TEXT PRIMARY KEY,hits INTEGER NOT NULL,until INTEGER NOT NULL);
PRAGMA user_version=1;`);
    else if (version !== 1) throw Error("Unknown database version");
    db.exec("COMMIT");
    connection = db;
    return db;
  } catch (e) {
    db.exec("ROLLBACK");
    db.close();
    throw e;
  }
}
export const run = (sql: string, ...params: SQLInputValue[]) =>
  database()
    .prepare(sql)
    .run(...params);
export const one = (sql: string, ...params: SQLInputValue[]) =>
  database()
    .prepare(sql)
    .get(...params);
export function transaction<T>(fn: () => T) {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
