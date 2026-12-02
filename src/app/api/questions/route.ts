import { NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { currentUser, requireUser } from '@/lib/server/auth';
import { body, fail, respond } from '@/lib/server/http';
import { allQuestions, audit, inScope, publishedQuestions, saveQuestion } from '@/lib/server/repository';
import { canonicalSubject, shuffle, uniquePrompts } from '@/lib/questions';
import { put, transaction } from '@/lib/server/db';
import type { Question } from '@/lib/types';
export const runtime = 'nodejs';
export async function GET(request: NextRequest) {
  return respond(() => {
    const params = request.nextUrl.searchParams, user = currentUser(request);
    const reviewer = params.get('admin') === 'true' ? requireUser(request, 'questions:review') : null;
    let questions = reviewer ? allQuestions().filter(q => inScope(reviewer, q.institution)) : publishedQuestions(user);
    const ids = params.get('ids'); if (ids) { const wanted = new Set(ids.split(',').map(x => x.trim())); questions = questions.filter(q => wanted.has(q.id)); }
    const subject = params.get('subject'); if (subject && subject !== 'all') { const wanted = new Set(subject.split(',').map(canonicalSubject)); questions = questions.filter(q => wanted.has(q.subjectId)); }
    const difficulty = params.get('difficulty'); if (difficulty && difficulty !== 'all') questions = questions.filter(q => q.difficulty.toLowerCase() === difficulty.toLowerCase());
    const type = params.get('type'); if (type && type !== 'all') questions = questions.filter(q => q.type === type);
    const search = params.get('search')?.toLowerCase(); if (search) questions = questions.filter(q => `${q.question} ${q.explanation} ${q.subjectName}`.toLowerCase().includes(search));
    const total = questions.length, raw = params.get('limit');
    if (raw !== null && (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > 1000)) fail(400, 'Limit must be an integer between 1 and 1000.');
    if (params.get('randomize') === 'true') questions = ids ? shuffle(questions) : uniquePrompts(shuffle(questions));
    questions = questions.slice(0, raw ? Number(raw) : 1000); return { total, count: questions.length, questions };
  });
}
export async function POST(request: NextRequest) {
  return respond(async () => {
    const user = requireUser(request, 'questions:create'), input = await body(request);
    const items = Array.isArray(input.questions) ? input.questions : [input.question && typeof input.question === 'object' ? input.question : input];
    if (items.length < 1 || items.length > 500) fail(400, 'Import between 1 and 500 questions at a time.');
    const saved = transaction(() => items.map(q => saveQuestion(user, { ...(q as Question), id: input.update === true ? (q as Question).id : randomUUID() })));
    return { success: true, count: saved.length, questions: saved, question: saved[0] };
  });
}
export async function DELETE(request: NextRequest) {
  return respond(async () => {
    const user = requireUser(request, 'questions:delete'), input = await body(request);
    const q = allQuestions().find(q => q.id === input.id); if (!q) fail(404, 'Question not found.');
    put('questions', q!.id, { ...q, status: 'DRAFT' }); audit(user, 'Archived question', q!.id, 'QUESTION_PUBLISH'); return { success: true };
  });
}
