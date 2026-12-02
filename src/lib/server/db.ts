import 'server-only';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
let database: DatabaseSync | undefined;
function ensureBootstrapAdmin(dbInstance: DatabaseSync): void {
  const email = process.env.GATE_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.GATE_ADMIN_PASSWORD;
  if (!email || !password || password.length < 12 || password.length > 128) return;
  if (dbInstance.prepare('SELECT id FROM accounts WHERE email=?').get(email)) return;
  const name = process.env.GATE_ADMIN_NAME?.trim() || 'Administrator';
  const now = new Date().toISOString();
  const user = { id: randomUUID(), name, email, institution: '', role: 'SUPER_ADMIN', status: 'ACTIVE', createdAt: now, lastActive: now };
  const salt = randomBytes(32).toString('hex');
  const hash = `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
  dbInstance.prepare('INSERT INTO accounts(id,email,password,data) VALUES(?,?,?,?)').run(user.id, email, hash, JSON.stringify(user));
}
export function db(): DatabaseSync {
  if (!database) {
    const filename = path.resolve(process.env.GATE_DB_PATH || path.join(process.cwd(), '.local', 'gate-pharma.sqlite'));
    mkdirSync(path.dirname(filename), { recursive: true });
    database = new DatabaseSync(filename);
    database.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS login_sessions (token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS entities (kind TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(kind,id));
      CREATE TABLE IF NOT EXISTS auth_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset INTEGER NOT NULL);`);
    ensureBootstrapAdmin(database);
  }
  return database;
}
export function all<T>(kind: string): T[] {
  return db().prepare('SELECT data FROM entities WHERE kind=? ORDER BY rowid DESC').all(kind).map(row => JSON.parse(String(row.data)) as T);
}
export function get<T>(kind: string, id: string): T | undefined {
  const row = db().prepare('SELECT data FROM entities WHERE kind=? AND id=?').get(kind, id);
  return row ? JSON.parse(String(row.data)) as T : undefined;
}
export function put(kind: string, id: string, value: unknown): void {
  db().prepare('INSERT INTO entities(kind,id,data) VALUES(?,?,?) ON CONFLICT(kind,id) DO UPDATE SET data=excluded.data').run(kind, id, JSON.stringify(value));
}
export function remove(kind: string, id: string): void { db().prepare('DELETE FROM entities WHERE kind=? AND id=?').run(kind, id); }
export function transaction<T>(operation: () => T): T {
  const database = db(); database.exec('BEGIN IMMEDIATE');
  try { const result = operation(); database.exec('COMMIT'); return result; }
  catch (error) { database.exec('ROLLBACK'); throw error; }
}
