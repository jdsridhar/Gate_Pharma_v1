'use client';
import type { ActiveAttempt, TestSession } from './types';
import { gradeAnswer, hasAnswer } from './questions';
const HISTORY = 'gate_pharma_guest_history_v2', PROGRESS = 'gate_pharma_guest_progress_v2';
function read<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
}
export function getTestHistory(): TestSession[] {
  const items = read<unknown>(HISTORY, read('gate_pharma_history_v1', []));
  return Array.isArray(items) ? items.filter(s => s && typeof s.id === 'string' && typeof s.startedAt === 'string' && Number.isFinite(Date.parse(s.startedAt)) && s.answers && typeof s.answers === 'object' && !Array.isArray(s.answers)) : [];
}
export function getGuestProgress(): { bookmarks: string[]; dismissed: string[] } {
  const old = read<{ bookmarkedQuestionIds?: string[] }>('gate_pharma_stats_v1', {});
  const value = read(PROGRESS, { bookmarks: old.bookmarkedQuestionIds || [], dismissed: [] });
  return { bookmarks: Array.isArray(value.bookmarks) ? value.bookmarks : [], dismissed: Array.isArray(value.dismissed) ? value.dismissed : [] };
}
export function saveGuestProgress(progress: ReturnType<typeof getGuestProgress>): void { localStorage.setItem(PROGRESS, JSON.stringify(progress)); }
export function recordTestSession(session: TestSession): void {
  const history = getTestHistory().filter(s => s.id !== session.id); localStorage.setItem(HISTORY, JSON.stringify([session, ...history]));
  const progress = getGuestProgress();
  const missed = new Set(session.questions?.filter(q => hasAnswer(session.answers[q.id]) && !gradeAnswer(q, session.answers[q.id])).map(q => q.id));
  saveGuestProgress({ ...progress, dismissed: progress.dismissed.filter(id => !missed.has(id)) });
}
export const activeKey = (userId?: string) => `gate_pharma_active_v2_${userId || 'guest'}`;
export function getActiveAttempt(userId?: string): ActiveAttempt | null { return read(activeKey(userId), null); }
export function saveActiveAttempt(attempt: ActiveAttempt, userId?: string): void { localStorage.setItem(activeKey(userId), JSON.stringify(attempt)); }
export function clearActiveAttempt(userId?: string): void { localStorage.removeItem(activeKey(userId)); }
