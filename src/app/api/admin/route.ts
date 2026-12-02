import { NextRequest } from 'next/server';
import { randomBytes, randomUUID } from 'node:crypto';
import type { AdminUser, BatchAssignment, Question, StudyBatch } from '@/lib/types';
import { account, createAccount, requireUser, saveAccount } from '@/lib/server/auth';
import { all, db, get, put, transaction } from '@/lib/server/db';
import { allQuestions, audit, batches, inScope, publishedQuestions, visibleAssignments } from '@/lib/server/repository';
import { body, fail, respond, textField } from '@/lib/server/http';
import { hasPermission, ORDERED_ROLES } from '@/lib/permissions';
import { canonicalSubject, shuffle, uniquePrompts } from '@/lib/questions';
export const runtime = 'nodejs';
export async function GET(request: NextRequest) {
  return respond(() => {
    const user = requireUser(request, 'users:read');
    const users = db().prepare('SELECT data FROM accounts').all().map(row => JSON.parse(String(row.data)) as AdminUser).filter(u => user.role === 'SUPER_ADMIN' || !!user.institution && u.institution === user.institution);
    return { users, batches: batches(user), assignments: visibleAssignments(user),
      questions: hasPermission(user.role, 'questions:review') ? allQuestions().filter(q => inScope(user, q.institution)) : [],
      audit: user.role === 'SUPER_ADMIN' ? all('audit') : [] };
  });
}
export async function POST(request: NextRequest) {
  return respond(async () => {
    const user = requireUser(request), input = await body(request);
    const permit = (permission: Parameters<typeof hasPermission>[1]) => { if (!hasPermission(user.role, permission)) fail(403, 'Your role cannot perform this action.'); };
    return transaction(() => {
      if (input.action === 'createUser') {
        permit('users:manage'); const role = String(input.role || 'STUDENT') as AdminUser['role'];
        if (!ORDERED_ROLES.includes(role) || user.role !== 'SUPER_ADMIN' && role !== 'STUDENT') fail(403, 'Only a Super Admin can assign staff roles.');
        const created = createAccount({ ...input, institution: user.role === 'SUPER_ADMIN' ? input.institution : user.institution }, role);
        audit(user, `Created ${role} account`, created.id, 'ROLE_ASSIGNMENT'); return { user: created };
      }
      if (input.action === 'role' || input.action === 'status' || input.action === 'membership') {
        permit(input.action === 'role' ? 'roles:assign' : 'users:manage');
        const target = account(String(input.id)); if (!target || user.role !== 'SUPER_ADMIN' && (target.institution !== user.institution || target.role !== 'STUDENT')) fail(403, 'You can manage only your own institution’s students.');
        if (target!.id === user.id) fail(409, 'Use another Super Admin to change your own role or status.');
        if (input.action === 'role') {
          if (!ORDERED_ROLES.includes(input.role as AdminUser['role'])) fail(400, 'Invalid role.'); target!.role = input.role as AdminUser['role'];
        } else if (input.action === 'status') target!.status = target!.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
        else {
          const batch = get<StudyBatch>('batches', String(input.batchId));
          if (!batch || !inScope(user, batch.institution) || target!.role !== 'STUDENT') fail(400, 'Choose an accessible batch and a student account.');
          target!.batchId = batch!.id; target!.batchName = batch!.name; target!.institution = batch!.institution; target!.studentType = 'INSTITUTION';
        }
        saveAccount(target!); audit(user, `Changed account ${input.action}`, target!.id, input.action === 'role' ? 'ROLE_ASSIGNMENT' : 'USER_STATUS'); return { success: true };
      }
      if (input.action === 'batch') {
        permit('batches:manage'); const institution = user.role === 'SUPER_ADMIN' ? textField(input.institution, 'Institution') : user.institution;
        if (!institution) fail(400, 'An institution is required to create a batch.');
        const batch: StudyBatch = { id: randomUUID(), name: textField(input.name, 'Batch name'), institution, enrollmentCode: randomBytes(12).toString('hex').toUpperCase() };
        put('batches', batch.id, batch); audit(user, 'Created batch', batch.id, 'BATCH_MANAGE'); return { batch };
      }
      if (input.action === 'assignment') {
        permit('tests:assign'); const batch = get<StudyBatch>('batches', String(input.batchId)); if (!batch || !inScope(user, batch.institution)) fail(404, 'Batch not found.');
        const count = Number(input.totalQuestions), duration = Number(input.durationMinutes);
        if (!Number.isInteger(count) || count < 1 || count > 100 || !Number.isFinite(duration) || duration < 1 || duration > 240) fail(400, 'Choose 1–100 questions and a duration of 1–240 minutes.');
        const subjectId = canonicalSubject(String(input.subjectId || 'all'));
        const pool: Question[] = uniquePrompts(shuffle(publishedQuestions(user).filter(q => !q.institution || q.institution === batch!.institution).filter(q => subjectId === 'all' || q.subjectId === subjectId)));
        if (pool.length < count) fail(400, `Only ${pool.length} published questions match. Reduce the requested count.`);
        const dueDate = String(input.dueDate); if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || !Number.isFinite(Date.parse(`${dueDate}T23:59:59`)) || Date.parse(`${dueDate}T23:59:59`) < Date.now()) fail(400, 'Choose a valid future submission date.');
        const assignment: BatchAssignment = { id: randomUUID(), batchId: batch!.id, institution: batch!.institution, testTitle: textField(input.testTitle, 'Test title'), subjectId,
          questions: shuffle(pool).slice(0, count), totalQuestions: count, durationMinutes: duration, dueDate, assignedAt: new Date().toISOString(), assignedBy: user.name, submissionCount: 0 };
        assignment.questionIds = assignment.questions!.map(q => q.id);
        put('assignments', assignment.id, assignment); audit(user, 'Assigned test', assignment.id, 'BATCH_MANAGE'); return { assignment };
      }
      return fail(400, 'Unknown administration action.');
    });
  });
}
