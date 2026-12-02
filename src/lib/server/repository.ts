import 'server-only';
import { randomUUID } from 'node:crypto';
import rawQuestions from '@/data/questions.json';
import type { Question, AdminUser, AuditLogEntry, BatchAssignment, StudyBatch } from '../types';
import { isPublished, normalizeQuestion, validateQuestion } from '../questions';
import { all, get, put } from './db';
import { fail } from './http';
export function audit(user: AdminUser, action: string, target: string, type: AuditLogEntry['type']): void {
  const id = randomUUID(); put('audit', id, { id, actorName: user.name, actorRole: user.role, institution: user.institution, action, target, type, timestamp: new Date().toISOString() });
}
export function inScope(user: AdminUser | null, institution?: string): boolean {
  return !institution || user?.role === 'SUPER_ADMIN' || !!user?.institution && user.institution === institution;
}
export function allQuestions(): Question[] {
  const merged = new Map((rawQuestions as Question[]).map(q => [q.id, normalizeQuestion(q)]));
  for (const q of all<Question>('questions')) merged.set(q.id, normalizeQuestion(q)); return [...merged.values()];
}
export function publishedQuestions(user: AdminUser | null): Question[] { return allQuestions().filter(q => isPublished(q) && inScope(user, q.institution)); }
export function saveQuestion(user: AdminUser, input: unknown): Question {
  const q = normalizeQuestion(input as Question), errors = validateQuestion(q); if (errors.length) fail(400, errors.join(' '));
  const existing = q.id ? allQuestions().find(x => x.id === q.id) : undefined;
  if (existing && user.role !== 'SUPER_ADMIN' && (existing.ownerId !== user.id && (!existing.institution || existing.institution !== user.institution))) fail(403, 'You cannot edit this question.');
  const saved: Question = { ...q, validationErrors: undefined, id: existing?.id || randomUUID(), author: existing?.author || user.name, ownerId: existing?.ownerId || user.id, institution: existing?.institution ?? user.institution, status: q.status || 'DRAFT', reviewedBy: q.status === 'PUBLISHED' ? user.name : undefined };
  put('questions', saved.id, saved); audit(user, `${existing ? 'Updated' : 'Created'} question (${saved.status})`, saved.id, saved.status === 'PUBLISHED' ? 'QUESTION_PUBLISH' : 'QUESTION_CREATE'); return saved;
}
export function visibleAssignments(user: AdminUser): BatchAssignment[] {
  return all<BatchAssignment>('assignments').filter(a => user.role === 'STUDENT' ? !!user.batchId && a.batchId === user.batchId : inScope(user, a.institution));
}
export function accessibleAssignment(user: AdminUser, id: string): BatchAssignment {
  const assignment = visibleAssignments(user).find(a => a.id === id); if (!assignment) return fail(404, 'Assignment not found.');
  if (new Date(`${assignment.dueDate}T23:59:59`).getTime() < Date.now()) fail(409, 'The assignment deadline has passed.'); return assignment;
}
export function userProgress(id: string): { bookmarks: string[]; dismissed: string[] } { return get('progress', id) || { bookmarks: [], dismissed: [] }; }
export function batches(user: AdminUser): StudyBatch[] { return all<StudyBatch>('batches').filter(b => inScope(user, b.institution)); }
