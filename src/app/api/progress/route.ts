import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { body, fail, respond } from '@/lib/server/http';
import { all, put } from '@/lib/server/db';
import { userProgress, visibleAssignments } from '@/lib/server/repository';
import type { TestSession } from '@/lib/types';
export const runtime = 'nodejs';
export async function GET(request: NextRequest) {
  return respond(() => { const user = requireUser(request); return {
    ...userProgress(user.id), history: all<TestSession & { userId: string }>('history').filter(s => s.userId === user.id).sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
    assignments: visibleAssignments(user),
  }; });
}
export async function POST(request: NextRequest) {
  return respond(async () => {
    const user = requireUser(request), input = await body(request), progress = userProgress(user.id);
    if (typeof input.id !== 'string' || input.id.length > 200) fail(400, 'A valid question ID is required.');
    const id = String(input.id);
    if (input.action === 'bookmark') progress.bookmarks = progress.bookmarks.includes(id) ? progress.bookmarks.filter(q => q !== id) : [...progress.bookmarks, id];
    else if (input.action === 'dismiss') progress.dismissed = [...new Set([...progress.dismissed, id])];
    else fail(400, 'Unknown progress action.');
    put('progress', user.id, progress); return progress;
  });
}
