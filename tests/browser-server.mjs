// Isolated manual browser verification. Never uses the application's real database.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomBytes, scryptSync } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
const filename = path.join(mkdtempSync(path.join(tmpdir(), 'gate-pharma-browser-')), 'browser.sqlite');
const password = randomBytes(18).toString('hex');
const env = { ...process.env, GATE_DB_PATH: filename, GATE_ADMIN_PASSWORD: password };
const result = spawnSync(process.execPath, ['scripts/create-admin.mjs', '--name', 'Review Administrator', '--email', 'review-admin@example.test', '--institution', 'Regression College'], { env, encoding: 'utf8', windowsHide: true });
if (result.status !== 0) throw new Error(result.stderr || result.stdout);
const db = new DatabaseSync(filename), salt = randomBytes(32).toString('hex');
const student = { id: 'browser-student', name: 'Review Student', email: 'review-student@example.test', role: 'STUDENT', institution: 'Regression College', status: 'ACTIVE', createdAt: new Date().toISOString(), lastActive: '' };
db.prepare('INSERT INTO accounts VALUES(?,?,?,?)').run(student.id, student.email, `${salt}:${scryptSync(password, salt, 64).toString('hex')}`, JSON.stringify(student)); db.close();
console.log(JSON.stringify({ origin: 'http://127.0.0.1:3009', database: filename, admin: 'review-admin@example.test', student: student.email, testPassword: password }));
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3009'], { env, stdio: 'inherit', windowsHide: true });
process.on('SIGINT', () => server.kill()); process.on('SIGTERM', () => server.kill()); server.on('exit', code => process.exit(code || 0));
