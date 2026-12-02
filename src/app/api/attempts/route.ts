import { NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import type { ActiveAttempt, BatchAssignment, Question, TestSession, UserAnswer } from '@/lib/types';
import { requireUser } from '@/lib/server/auth';
import { body, fail, respond } from '@/lib/server/http';
import { all, get, put, transaction } from '@/lib/server/db';
import { accessibleAssignment, publishedQuestions, userProgress } from '@/lib/server/repository';
import { canonicalSubject, gradeAnswer, hasAnswer, shuffle, shuffleOptions, summarize, uniquePrompts } from '@/lib/questions';
interface StoredAttempt extends ActiveAttempt { userId: string; completed?: TestSession }
function cleanAnswers(questions: Question[], value: unknown, elapsed: number): Record<string, UserAnswer> {
  const input = value && typeof value === 'object' ? value as Record<string, UserAnswer> : {};
  return Object.fromEntries(questions.map(q => {
    const answer = input[q.id], keys = q.options.map(o => o.key);
    return [q.id, { questionId: q.id, selectedOption: keys.includes(answer?.selectedOption || '') ? answer.selectedOption : undefined,
      selectedOptions: Array.isArray(answer?.selectedOptions) ? [...new Set(answer.selectedOptions.filter(k => keys.includes(k)))] : undefined,
      numericalAnswer: typeof answer?.numericalAnswer === 'string' ? answer.numericalAnswer.slice(0, 200) : undefined,
      timeSpentSeconds: Math.max(0, Math.min(elapsed, Number(answer?.timeSpentSeconds) || 0)), visited: !!answer?.visited,
      markedForReview: !!answer?.markedForReview, submitted: !!answer?.submitted } satisfies UserAnswer];
  }));
}
export const runtime = 'nodejs';
export async function GET(request: NextRequest) {
  return respond(() => {
    const user = requireUser(request), id = request.nextUrl.searchParams.get('id');
    const attempt = id ? get<StoredAttempt>('attempts', id) : undefined;
    if (!attempt || attempt.userId !== user.id) fail(404, 'Session not found.'); return { attempt };
  });
}
export async function POST(request: NextRequest) {
  return respond(async () => {
    const user = requireUser(request), input = await body(request);
    if (input.action === 'start') {
      const count = Number(input.limit ?? 10); if (!Number.isInteger(count) || count < 1 || count > 100) fail(400, 'Choose between 1 and 100 questions.');
      const assignment = typeof input.assignmentId === 'string' ? accessibleAssignment(user, input.assignmentId) : undefined;
      if (assignment && all<TestSession & { userId: string }>('history').some(s => s.userId === user.id && s.assignmentId === assignment.id)) fail(409, 'You have already submitted this assignment.');
      let questions = publishedQuestions(user);
      const subject = typeof input.subject === 'string' ? input.subject : 'all';
      if (assignment) questions = assignment.questions || questions.filter(q => assignment.questionIds?.includes(q.id));
      else {
        if (subject !== 'all') { const ids = new Set(subject.split(',').map(canonicalSubject)); questions = questions.filter(q => ids.has(q.subjectId)); }
        if (typeof input.ids === 'string' && input.ids) { const ids = new Set(input.ids.split(',')); questions = questions.filter(q => ids.has(q.id)); }
        if (typeof input.difficulty === 'string' && input.difficulty !== 'all') questions = questions.filter(q => q.difficulty.toLowerCase() === String(input.difficulty).toLowerCase());
      }
      questions = assignment ? questions : input.ids ? shuffle(questions).slice(0, 100) : uniquePrompts(shuffle(questions)).slice(0, count);
      if (!questions.length) fail(404, 'No published questions match these filters.');
      const duration = assignment?.durationMinutes ?? Number(input.durationMinutes ?? questions.length * 1.5);
      if (!Number.isFinite(duration) || duration < 1 || duration > 240) fail(400, 'Duration must be between 1 and 240 minutes.');
      const mode = assignment || input.mode === 'exam' ? 'exam' : 'practice';
      const attempt: StoredAttempt = { id: randomUUID(), userId: user.id, title: assignment?.testTitle || (subject === 'all' ? 'Mixed Pharmacy Drill' : `${questions[0].subjectName} Practice`), mode, subjectId: subject,
        questions: questions.map(shuffleOptions), answers: {}, startedAt: new Date().toISOString(), deadline: mode === 'exam' ? new Date(Math.min(Date.now() + duration * 60000, assignment ? Date.parse(`${assignment.dueDate}T23:59:59`) : Infinity)).toISOString() : undefined,
        durationMinutes: duration, assignmentId: assignment?.id, currentIndex: 0, candidate: { id: user.id, name: user.name, institution: user.institution, studentType: user.studentType } };
      put('attempts', attempt.id, attempt); return { attempt };
    }
    const attempt = typeof input.id === 'string' ? get<StoredAttempt>('attempts', input.id) : undefined;
    if (!attempt || attempt.userId !== user.id) fail(404, 'Session not found.');
    if (attempt!.completed) return { session: attempt!.completed };
    const elapsed = Math.max(0, (Date.now() - Date.parse(attempt!.startedAt)) / 1000);
    const deadline = attempt!.deadline ? Date.parse(attempt!.deadline) : Infinity;
    // A small transport grace period lets the last autosave and expiry submission arrive together.
    if (Date.now() <= deadline + 5000) attempt!.answers = cleanAnswers(attempt!.questions, input.answers, elapsed);
    attempt!.currentIndex = Math.max(0, Math.min(attempt!.questions.length - 1, Number(input.currentIndex) || 0));
    if (input.action === 'save' && Date.now() < deadline) { put('attempts', attempt!.id, attempt); return { attempt }; }
    if (input.action !== 'complete' && input.action !== 'save') fail(400, 'Unknown session action.');
    const answers = Object.fromEntries(attempt!.questions.map(q => {
      const answer = attempt!.answers[q.id] || { questionId: q.id, timeSpentSeconds: 0 };
      return [q.id, { ...answer, isCorrect: gradeAnswer(q, answer) }];
    }));
    const metrics = summarize(attempt!.questions, answers), durationSeconds = Math.min(elapsed, attempt!.mode === 'exam' ? attempt!.durationMinutes * 60 : elapsed);
    const session: TestSession = { id: attempt!.id, title: attempt!.title, mode: attempt!.mode, subjectId: attempt!.subjectId,
      totalQuestions: attempt!.questions.length, questions: attempt!.questions, candidate: attempt!.candidate, answers, startedAt: attempt!.startedAt,
      completedAt: new Date(Math.min(Date.now(), deadline)).toISOString(), durationSeconds, durationMinutes: durationSeconds / 60, assignmentId: attempt!.assignmentId,
      score: metrics.score, maxScore: metrics.maxScore, accuracy: metrics.accuracy };
    transaction(() => {
      if (session.assignmentId && all<TestSession & { userId: string }>('history').some(s => s.userId === user.id && s.assignmentId === session.assignmentId && s.id !== session.id)) fail(409, 'You have already submitted this assignment.');
      put('history', session.id, { ...session, userId: user.id }); attempt!.completed = session; put('attempts', attempt!.id, attempt);
      const progress = userProgress(user.id);
      progress.dismissed = progress.dismissed.filter(id => !hasAnswer(answers[id]) || answers[id].isCorrect);
      put('progress', user.id, progress);
      if (session.assignmentId) {
        const assignment = get<BatchAssignment>('assignments', session.assignmentId);
        if (assignment) { assignment.submissionCount = all<TestSession>('history').filter(s => s.assignmentId === assignment.id).length; put('assignments', assignment.id, assignment); }
      }
    });
    return { session };
  });
}
