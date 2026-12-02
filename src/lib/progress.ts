import type { TestSession, UserStats } from './types';
import { canonicalSubject, gradeAnswer, hasAnswer } from './questions';

export function emptyStats(): UserStats {
  return { testsCompleted: 0, questionsAttempted: 0, correctAnswers: 0, totalTimeSpentSeconds: 0,
    currentStreakDays: 0, lastActiveDate: '', subjectAccuracy: {}, bookmarkedQuestionIds: [], mistakeQuestionIds: [] };
}
export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function calculateStats(history: TestSession[], bookmarks: string[] = [], dismissed: string[] = [], now = new Date()): UserStats {
  const stats = emptyStats();
  stats.bookmarkedQuestionIds = [...new Set(bookmarks)];
  const mistakes = new Set<string>();
  const activeDates = new Set<string>();
  const unique = [...new Map(history.map(s => [s.id, s])).values()].filter(s => s.completedAt);
  stats.testsCompleted = unique.length;
  for (const session of unique.sort((a, b) => a.startedAt.localeCompare(b.startedAt))) {
    activeDates.add(localDate(new Date(session.completedAt!)));
    stats.totalTimeSpentSeconds += Math.max(0, session.durationSeconds ?? session.durationMinutes * 60);
    const questions = new Map(session.questions?.map(q => [q.id, q]));
    for (const ans of Object.values(session.answers)) {
      if (!hasAnswer(ans)) continue;
      stats.questionsAttempted++;
      const q = questions.get(ans.questionId);
      const correct = q ? gradeAnswer(q, ans) : !!ans.isCorrect;
      if (correct) { stats.correctAnswers++; mistakes.delete(ans.questionId); }
      else mistakes.add(ans.questionId);
      if (q) {
        const subject = stats.subjectAccuracy[canonicalSubject(q.subjectId)] ||= { correct: 0, total: 0 };
        subject.total++; if (correct) subject.correct++;
      }
    }
  }
  stats.mistakeQuestionIds = [...mistakes].filter(id => !dismissed.includes(id));
  stats.lastActiveDate = [...activeDates].sort().at(-1) || '';
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!activeDates.has(localDate(day))) day.setDate(day.getDate() - 1);
  while (activeDates.has(localDate(day))) { stats.currentStreakDays++; day.setDate(day.getDate() - 1); }
  return stats;
}
