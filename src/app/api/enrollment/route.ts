import { NextRequest } from 'next/server';
import { requireUser, saveAccount, rateLimit } from '@/lib/server/auth';
import { body, fail, respond, textField } from '@/lib/server/http';
import { all } from '@/lib/server/db';
import { audit } from '@/lib/server/repository';
import type { StudyBatch } from '@/lib/types';
export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  return respond(async () => {
    const user = requireUser(request), input = await body(request); if (user.role !== 'STUDENT') fail(403, 'Batch enrollment is for student accounts.');
    rateLimit(`enroll:${user.id}`); const code = textField(input.code, 'Enrollment code', 100).toUpperCase();
    const batch = all<StudyBatch>('batches').find(b => b.enrollmentCode === code); if (!batch) fail(404, 'That enrollment code was not found.');
    user.batchId = batch!.id; user.batchName = batch!.name; user.institution = batch!.institution; user.studentType = 'INSTITUTION';
    saveAccount(user); audit(user, 'Joined batch', batch!.id, 'BATCH_MANAGE'); return { user };
  });
}
