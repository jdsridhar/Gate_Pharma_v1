import { test } from 'node:test';
import assert from 'node:assert/strict';
import rawQuestions from '../src/data/questions.json';
import { SUBJECTS } from '../src/data/subjects';
import { canonicalSubject, gradeAnswer, hasAnswer, isPublished, shuffle, shuffleOptions, summarize, validateQuestion, uniquePrompts } from '../src/lib/questions';
import { parseQuestionsCsv, SAMPLE_CSV_CONTENT } from '../src/lib/importer';
import { calculateStats } from '../src/lib/progress';
import type { Question, TestSession, UserAnswer } from '../src/lib/types';
import { commitBulkImport } from '../src/lib/importer';
import { recordTestSession } from '../src/lib/storage';
const questions = rawQuestions as Question[];
const multi = questions.find(q => q.type === 'MULTI')!;
const numerical = questions.find(q => q.type === 'NUMERICAL')!;
const single = questions.find(q => q.type === 'SINGLE')!;
const answer = (value: Partial<UserAnswer>): UserAnswer => ({ questionId: single.id, timeSpentSeconds: 0, ...value });
test('all twelve subjects and all 13403 questions are published and valid', () => {
  assert.equal(questions.length, 13403); assert.equal(new Set(questions.map(q => q.id)).size, 13403);
  assert.equal(questions.filter(isPublished).length, 13403);
  for (const subject of SUBJECTS) assert.ok(questions.some(q => q.subjectId === subject.id && isPublished(q)), subject.id);
  const matches = questions.filter(q => q.type === 'MATCH'); assert.equal(matches.length, 60);
  for (const q of matches) { assert.equal(q.status, 'PUBLISHED'); assert.deepEqual(validateQuestion(q), [], q.id); assert.equal(isPublished(q), true); }
  assert.equal(canonicalSubject('pharmaceutical-chemistry'), 'medicinal-chemistry');
  for (const q of questions.filter(q => q.status === 'PUBLISHED')) assert.deepEqual(validateQuestion(q), [], q.id);
});
test('multiple answers require the entire exact set, in any order', () => {
  assert.equal(gradeAnswer(multi, answer({ selectedOptions: [...multi.correctAnswers!].reverse() })), true);
  assert.equal(gradeAnswer(multi, answer({ selectedOption: multi.correctAnswers![0] })), false);
  assert.equal(gradeAnswer(multi, answer({ selectedOptions: multi.correctAnswers!.slice(1) })), false);
  assert.equal(gradeAnswer(multi, answer({ selectedOptions: multi.options.map(o => o.key) })), false);
});
test('numerical grading accepts zero, decimal and scientific notation and rejects empty/nonfinite inputs', () => {
  const q = { ...numerical, correctValue: 0, numericalTolerance: 0.001 };
  assert.equal(gradeAnswer(q, answer({ numericalAnswer: '0' })), true);
  assert.equal(gradeAnswer(q, answer({ numericalAnswer: '1e-4' })), true);
  for (const value of ['', ' ', 'Infinity', 'NaN', '0x0', 'wrong', '0.01']) assert.equal(gradeAnswer(q, answer({ numericalAnswer: value })), false, value);
  assert.equal(hasAnswer(answer({ numericalAnswer: '0' })), true);
});
test('one scoring function retains skips and negative marks', () => {
  const q1 = { ...single, id: 'one' }, q2 = { ...single, id: 'two' }, q3 = { ...single, id: 'three' };
  const result = summarize([q1, q2, q3], { one: answer({ selectedOption: single.correctAnswer }), two: answer({ selectedOption: 'wrong' }) });
  assert.equal(result.score, 3); assert.equal(result.maxScore, 12); assert.equal(result.accuracy, 50); assert.equal(result.skipped, 1); assert.equal(result.attemptRate, 67);
  assert.equal(summarize([single], { [single.id]: answer({ selectedOption: 'wrong', isCorrect: true }) }).score, -1);
});
test('stats use subject snapshots, elapsed duration, local calendar days and unique session IDs', () => {
  const date = new Date(2026, 10, 15, 12).toISOString();
  const session: TestSession = { id: 'session', title: 'Practice', mode: 'exam', totalQuestions: 1, durationMinutes: 2, durationSeconds: 85, startedAt: date, completedAt: date, questions: [single], answers: { [single.id]: answer({ questionId: single.id, selectedOption: single.correctAnswer, isCorrect: false }) } };
  const stats = calculateStats([session, session], [], [], new Date(2026, 10, 16, 12));
  assert.equal(stats.testsCompleted, 1); assert.equal(stats.totalTimeSpentSeconds, 85); assert.equal(stats.correctAnswers, 1); assert.equal(stats.currentStreakDays, 1);
  assert.deepEqual(stats.subjectAccuracy[single.subjectId], { total: 1, correct: 1 }); assert.equal(Object.keys(stats.subjectAccuracy).length, 1);
  assert.equal(calculateStats([session], [], [], new Date(2026, 10, 18, 12)).currentStreakDays, 0);
});
test('CSV preserves multiple and numerical answers without silently defaulting to A', () => {
  const parsed = parseQuestionsCsv(SAMPLE_CSV_CONTENT); assert.equal(parsed.errors.length, 0); assert.equal(parsed.validQuestions.length, 2);
  assert.deepEqual(parsed.validQuestions[0].correctAnswers, ['A', 'B', 'D']); assert.equal(parsed.validQuestions[1].correctValue, '10');
  const invalid = parseQuestionsCsv('subject,question,optionA,optionB,correct,explanation\nPharmacology,Which is correct?,First,Second,Z,Complete explanation');
  assert.equal(invalid.validQuestions.length, 0); assert.ok(invalid.errors.length);
});
test('CSV reads quoted newlines, escaped quotes and spreadsheet tabs', () => {
  const csv = 'subject,type,question,optionA,optionB,correct,explanation\nPharmacology,SINGLE,"Which is correct?\nRead the ""second"" line.",First,Second,B,Complete explanation';
  const result = parseQuestionsCsv(csv); assert.deepEqual(result.errors, []); assert.match(result.validQuestions[0].question, /\nRead the "second" line/);
  const tabs = parseQuestionsCsv('subject\ttype\tquestion\tcorrect\texplanation\nPharmaceutics\tNUMERICAL\tWhat is 5 minus 5?\t0\tThe result is zero.'); assert.equal(tabs.validQuestions[0].correctValue, '0');
});
test('malformed and short rows return validation errors instead of throwing', () => {
  const short = parseQuestionsCsv('question,optionA,optionB,correct,subject\nValid short row?,First,Second,A'); assert.equal(short.validQuestions.length, 0); assert.ok(short.errors.length);
  assert.ok(parseQuestionsCsv('subject,question,correct\nPharmacology,"Missing closing quote,10').errors.length);
  const unknown = parseQuestionsCsv('subject,type,question,correct,explanation\nUnknown,NUMERICAL,How much is two?,2,Two.'); assert.ok(unknown.errors.length);
});
test('question validation rejects unsafe markup, unknown media schemes and inconsistent keys', () => {
  assert.ok(validateQuestion({ ...single, structureSvg: '<svg onload="alert(1)" />' }).length);
  assert.ok(validateQuestion({ ...single, mediaUrl: 'javascript:alert(1)' }).length);
  assert.ok(validateQuestion({ ...single, options: [{ key: 'A', text: '' }, { key: 'A', text: 'duplicate' }] }).length);
});
test('shuffling the combined pool does not mutate records or invalidate keys', () => {
  const pool = [1, 2, 3, 4]; const randomized = shuffle(pool, () => 0); assert.deepEqual(pool, [1, 2, 3, 4]); assert.notDeepEqual(randomized, pool);
  const copy = shuffleOptions(multi); assert.equal(gradeAnswer(copy, answer({ selectedOptions: multi.correctAnswers })), true); assert.equal(copy.options.length, multi.options.length);
  assert.deepEqual(shuffleOptions(numerical).options, []);
  assert.equal(uniquePrompts([single, { ...single, id: 'duplicate', question: `  ${single.question}\n` }]).length, 1);
});
test('storage and import failures propagate instead of returning a success count', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ error: 'The transaction could not be saved.' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  try { await assert.rejects(commitBulkImport([single]), /could not be saved/); } finally { globalThis.fetch = originalFetch; }
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window'), oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'window', { value: {}, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } }, configurable: true });
  try { assert.throws(() => recordTestSession({ id: 'quota', title: 'Quota', mode: 'practice', totalQuestions: 1, durationMinutes: 1, startedAt: new Date().toISOString(), answers: {} }), /QuotaExceededError/); }
  finally { if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow); else Reflect.deleteProperty(globalThis, 'window'); if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage); else Reflect.deleteProperty(globalThis, 'localStorage'); }
});
