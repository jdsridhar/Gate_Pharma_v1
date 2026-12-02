import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer } from 'node:net';
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes, scryptSync } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { ActiveAttempt, AdminUser, BatchAssignment, Question, TestSession } from '../src/lib/types';
let base: string, processHandle: ChildProcess, database: DatabaseSync;
const directory = mkdtempSync(path.join(tmpdir(), 'gate-pharma-regression-'));
const filename = path.join(directory, 'test.sqlite');
const password = randomBytes(20).toString('hex');
class Client {
  cookie = '';
  async request(route: string, value?: unknown, method = 'POST') {
    const response = await fetch(base + route, { method: value === undefined ? 'GET' : method,
      headers: { 'Content-Type': 'application/json', Origin: base, ...(this.cookie ? { Cookie: this.cookie } : {}) }, body: value === undefined ? undefined : JSON.stringify(value) });
    const cookie = response.headers.get('set-cookie'); if (cookie) this.cookie = cookie.split(';')[0];
    return { status: response.status, data: await response.json() };
  }
  async login(email: string) { const r = await this.request('/api/auth', { action: 'login', email, password }); assert.equal(r.status, 200, JSON.stringify(r.data)); }
}
function seedAccount(id: string, role: AdminUser['role'], institution = '') {
  const email = `${id}@example.test`, salt = randomBytes(32).toString('hex');
  const data: AdminUser = { id, email, name: id, role, institution, status: 'ACTIVE', createdAt: new Date().toISOString(), lastActive: '' };
  database.prepare('INSERT INTO accounts VALUES(?,?,?,?)').run(id, email, `${salt}:${scryptSync(password, salt, 64).toString('hex')}`, JSON.stringify(data)); return email;
}
before(async () => {
  const server = createServer(); await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address(); assert.ok(address && typeof address === 'object'); const port = address.port; await new Promise<void>(resolve => server.close(() => resolve())); base = `http://127.0.0.1:${port}`;
  processHandle = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], { cwd: process.cwd(), env: { ...process.env, GATE_DB_PATH: filename }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  let output = ''; processHandle.stdout?.on('data', chunk => { output += chunk; }); processHandle.stderr?.on('data', chunk => { output += chunk; });
  let ready = false; for (let i = 0; i < 200; i++) { try { if ((await fetch(base + '/api/auth')).ok) { ready = true; break; } } catch { /* Wait for this test server only. */ } await new Promise(resolve => setTimeout(resolve, 100)); }
  assert.ok(ready, output); assert.equal((await fetch(base + '/api/questions')).status, 200, output);
  database = new DatabaseSync(filename); database.exec('PRAGMA busy_timeout=5000');
});
after(async () => { database?.close(); processHandle?.kill(); });
test('authenticated persistence and institutional boundaries', async t => {
  const guest = new Client(), admin = new Client(), faculty = new Client(), student = new Client(), outsider = new Client();
  await t.test('new visitors have no privileges; mutations require authentication and origin', async () => {
    assert.equal((await guest.request('/api/auth')).data.user, null);
    assert.equal((await guest.request('/api/admin')).status, 401);
    assert.equal((await guest.request('/api/questions', { question: 'Unauthorized question' })).status, 401);
    const csrf = await fetch(base + '/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); assert.equal(csrf.status, 403);
    seedAccount('admin', 'SUPER_ADMIN'); seedAccount('faculty', 'EDUCATOR', 'College A'); seedAccount('student', 'STUDENT', 'College A'); seedAccount('outsider', 'STUDENT', 'College B');
    await admin.login('admin@example.test'); await faculty.login('faculty@example.test'); await student.login('student@example.test'); await outsider.login('outsider@example.test');
  });
  let custom: Question;
  await t.test('public signup cannot select a role, institution or batch', async () => {
    const registrant = new Client();
    const registered = await registrant.request('/api/auth', { action: 'register', name: 'New Student', email: 'signup@example.test', password, role: 'SUPER_ADMIN', institution: 'College A', batchId: 'anything' });
    assert.equal(registered.status, 200); assert.equal(registered.data.user.role, 'STUDENT'); assert.equal(registered.data.user.institution, ''); assert.equal(registered.data.user.batchId, undefined);
    assert.equal((await registrant.request('/api/admin')).status, 403);
  });
  await t.test('question writes persist and unpublished/institution content stays scoped', async () => {
    const sample = { type: 'MULTI', subjectId: 'pharmacology', subjectName: 'Pharmacology', difficulty: 'Medium', question: 'Choose the two correct review options.', options: [{ key: 'A', text: 'First' }, { key: 'B', text: 'Second' }, { key: 'C', text: 'Third' }], correctAnswers: ['A', 'B'], explanation: 'First and second are correct.', status: 'UNDER_REVIEW' };
    let result = await faculty.request('/api/questions', { question: sample }); assert.equal(result.status, 200); custom = result.data.question;
    assert.equal((await student.request(`/api/questions?ids=${custom.id}`)).data.count, 0);
    result = await faculty.request('/api/questions', { question: { ...custom, status: 'PUBLISHED' }, update: true }); assert.equal(result.status, 200); custom = result.data.question;
    assert.equal((await student.request(`/api/questions?ids=${custom.id}`)).data.count, 1);
    assert.equal((await outsider.request(`/api/questions?ids=${custom.id}`)).data.count, 0); assert.equal((await guest.request(`/api/questions?ids=${custom.id}`)).data.count, 0);
    assert.equal((await student.request('/api/questions', { question: sample })).status, 403);
    assert.equal((await guest.request('/api/questions?limit=-1')).status, 400); assert.equal((await guest.request('/api/questions?limit=abc')).status, 400);
    assert.equal((await guest.request('/api/questions?subject=medicinal-chemistry')).data.total > 0, true);
  });
  let attempt: ActiveAttempt;
  await t.test('attempt snapshots include skips and server ignores client grading claims', async () => {
    const result = await student.request('/api/attempts', { action: 'start', ids: `${custom.id},gp-struct-1`, mode: 'exam', limit: 2, durationMinutes: 1 }); assert.equal(result.status, 200); attempt = result.data.attempt;
    assert.equal(attempt.questions.length, 2); const answers = { [custom.id]: { questionId: custom.id, selectedOptions: ['B', 'A'], isCorrect: false, timeSpentSeconds: 1 } };
    await student.request('/api/attempts', { action: 'save', id: attempt.id, answers });
    const resumed = await student.request(`/api/attempts?id=${attempt.id}`); assert.deepEqual(resumed.data.attempt.answers[custom.id].selectedOptions, ['B', 'A']);
    assert.equal((await outsider.request(`/api/attempts?id=${attempt.id}`)).status, 404);
    const finished = await student.request('/api/attempts', { action: 'complete', id: attempt.id, answers }); assert.equal(finished.status, 200);
    const session: TestSession = finished.data.session; assert.equal(session.score, 4); assert.equal(session.maxScore, 8); assert.equal(session.questions?.length, 2); assert.equal(Object.keys(session.answers).length, 2); assert.ok(session.durationSeconds! < 60);
    await student.request('/api/attempts', { action: 'complete', id: attempt.id, answers: {} }); const history = (await student.request('/api/progress')).data.history; assert.equal(history.length, 1); assert.equal(history[0].maxScore, 8);
    assert.equal((await outsider.request('/api/progress')).data.history.length, 0);
  });
  await t.test('expiry submission uses the latest answers and retains the complete paper', async () => {
    const result = await student.request('/api/attempts', { action: 'start', ids: 'gp-struct-1', mode: 'exam', limit: 1, durationMinutes: 1 }); const active = result.data.attempt;
    active.deadline = new Date(Date.now() - 500).toISOString(); const row = database.prepare('SELECT data FROM entities WHERE kind=? AND id=?').get('attempts', active.id)!;
    database.prepare('UPDATE entities SET data=? WHERE kind=? AND id=?').run(JSON.stringify({ ...JSON.parse(String(row.data)), deadline: active.deadline }), 'attempts', active.id);
    const final = await student.request('/api/attempts', { action: 'complete', id: active.id, answers: { 'gp-struct-1': { questionId: 'gp-struct-1', selectedOption: 'A', timeSpentSeconds: 1 } } }); assert.equal(final.data.session.score, 4); assert.equal(final.data.session.questions.length, 1);
  });
  await t.test('bookmark progress is per account and custom question IDs persist', async () => {
    await student.request('/api/progress', { action: 'bookmark', id: custom.id }); assert.ok((await student.request('/api/progress')).data.bookmarks.includes(custom.id)); assert.equal((await outsider.request('/api/progress')).data.bookmarks.length, 0);
  });
  let assignment: BatchAssignment;
  await t.test('real batches, enrollment and assigned papers are scoped and counted once', async () => {
    const created = await admin.request('/api/admin', { action: 'batch', name: 'Alpha', institution: 'College A' }); assert.equal(created.status, 200); const batch = created.data.batch;
    assert.equal((await student.request('/api/enrollment', { code: 'FAKE-GPAT-CODE' })).status, 404);
    assert.equal((await student.request('/api/enrollment', { code: batch.enrollmentCode })).status, 200);
    const assigned = await faculty.request('/api/admin', { action: 'assignment', batchId: batch.id, testTitle: 'Regression paper', subjectId: 'pharmacology', totalQuestions: 2, durationMinutes: 5, dueDate: '2099-12-31' }); assert.equal(assigned.status, 200); assignment = assigned.data.assignment;
    assert.equal((await student.request('/api/progress')).data.assignments.length, 1); assert.equal((await outsider.request('/api/progress')).data.assignments.length, 0);
    assert.equal((await outsider.request('/api/attempts', { action: 'start', assignmentId: assignment.id })).status, 404);
    const first = await student.request('/api/attempts', { action: 'start', assignmentId: assignment.id }); const second = await student.request('/api/attempts', { action: 'start', assignmentId: assignment.id });
    assert.equal(first.data.attempt.durationMinutes, 5); assert.deepEqual(first.data.attempt.questions.map((q: Question) => q.id), assignment.questionIds);
    assert.equal((await student.request('/api/attempts', { action: 'complete', id: first.data.attempt.id, answers: {} })).status, 200);
    assert.equal((await student.request('/api/attempts', { action: 'complete', id: second.data.attempt.id, answers: {} })).status, 409);
    assert.equal((await faculty.request('/api/admin')).data.assignments[0].submissionCount, 1);
  });
  await t.test('institution administrators cannot promote themselves or manage outside accounts', async () => {
    seedAccount('institution-admin', 'INSTITUTION_ADMIN', 'College A'); const institution = new Client(); await institution.login('institution-admin@example.test');
    assert.equal((await institution.request('/api/admin', { action: 'role', id: 'student', role: 'SUPER_ADMIN' })).status, 403);
    assert.equal((await institution.request('/api/admin', { action: 'status', id: 'outsider' })).status, 403);
    assert.equal((await institution.request('/api/admin')).data.users.some((u: AdminUser) => u.id === 'outsider'), false);
    assert.equal((await admin.request('/api/admin', { action: 'status', id: 'student' })).status, 200);
    assert.equal((await student.request('/api/progress')).status, 401);
  });
  await t.test('bulk imports are atomic when any record fails validation', async () => {
    const result = await faculty.request('/api/questions', { questions: [{ ...custom, id: 'new1' }, { ...custom, id: 'new2', correctAnswers: ['INVALID'] }] }); assert.equal(result.status, 400);
    const stored = database.prepare("SELECT count(*) AS count FROM entities WHERE kind='questions'").get(); assert.equal(Number(stored!.count), 1);
  });
});
