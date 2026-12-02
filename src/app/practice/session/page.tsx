'use client';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Bookmark, ChevronLeft, ChevronRight, Clock, Trophy } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import FormulaRenderer from '@/components/FormulaRenderer';
import ChemicalStructureViewer from '@/components/ChemicalStructureViewer';
import ScorecardModal from '@/components/ScorecardModal';
import { api } from '@/lib/client-api';
import { clearActiveAttempt, getActiveAttempt, saveActiveAttempt } from '@/lib/storage';
import { gradeAnswer, hasAnswer, shuffleOptions, summarize } from '@/lib/questions';
import type { ActiveAttempt, Question, TestSession, UserAnswer } from '@/lib/types';

function Session() {
  const params = useSearchParams(), configKey = params.toString();
  const { user, loading: authLoading, stats, bookmark, saveSession } = useApp();
  const userId = user?.id;
  const [attempt, setAttempt] = useState<ActiveAttempt | null>(null), [session, setSession] = useState<TestSession | null>(null);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [scorecard, setScorecard] = useState(false);
  const [now, setNow] = useState(0), [palette, setPalette] = useState(false);
  const latest = useRef<ActiveAttempt | null>(null), viewedAt = useRef(0), completing = useRef(false), finished = useRef(false);
  const loadGeneration = useRef(0);
  const cancelPendingLoad = useCallback(() => { loadGeneration.current++; }, []);

  const persist = useCallback((next: ActiveAttempt) => {
    latest.current = next; setAttempt(next);
    try { saveActiveAttempt(next, userId); } catch { setError('Browser storage is full. Keep this page open and submit the session to save your result.'); }
  }, [userId]);
  const capture = useCallback((): ActiveAttempt | null => {
    const value = latest.current; if (!value) return null;
    const q = value.questions[value.currentIndex], timestamp = Date.now();
    const previous = value.answers[q.id] || { questionId: q.id, timeSpentSeconds: 0 };
    const next = { ...value, answers: { ...value.answers, [q.id]: { ...previous, visited: true, timeSpentSeconds: previous.timeSpentSeconds + Math.max(0, (timestamp - viewedAt.current) / 1000) } } };
    viewedAt.current = timestamp; return next;
  }, []);

  const start = useCallback(async (fresh = false) => {
    const generation = ++loadGeneration.current;
    setLoading(true); setError(''); setSession(null); setAttempt(null); latest.current = null; setNow(Date.now()); finished.current = false; completing.current = false;
    try {
      if (!fresh) {
        const saved = getActiveAttempt(userId);
        if (saved?.configKey === configKey && saved.questions?.length) {
          const restored = userId ? (await api<{ attempt: ActiveAttempt & { completed?: TestSession } }>(`/api/attempts?id=${encodeURIComponent(saved.id)}`)).attempt : saved;
          if (generation !== loadGeneration.current) return;
          const completed = (restored as ActiveAttempt & { completed?: TestSession }).completed;
          if (completed) { setSession(completed); finished.current = true; clearActiveAttempt(userId); }
          else { viewedAt.current = Date.now(); persist({ ...restored, configKey }); }
          return;
        }
      }
      const query = new URLSearchParams(configKey), rawCount = query.get('limit') || '10', rawDuration = query.get('duration');
      if (!/^\d+$/.test(rawCount) || Number(rawCount) < 1 || Number(rawCount) > 100) throw new Error('Choose between 1 and 100 questions.');
      if (query.get('assignment') && !userId) throw new Error('Sign in to start an assigned test.');
      let value: ActiveAttempt;
      if (userId) {
        value = (await api<{ attempt: ActiveAttempt }>('/api/attempts', { method: 'POST', body: JSON.stringify({ action: 'start', subject: query.get('subject') || 'all', ids: query.get('ids') || '',
          mode: query.get('mode') || 'practice', difficulty: query.get('difficulty') || 'all', limit: Number(rawCount), durationMinutes: rawDuration ? Number(rawDuration) : undefined, assignmentId: query.get('assignment') || undefined }) })).attempt;
      } else {
        const url = new URLSearchParams({ subject: query.get('subject') || 'all', difficulty: query.get('difficulty') || 'all', randomize: 'true' });
        if (query.get('ids')) url.set('ids', query.get('ids')!); else url.set('limit', rawCount);
        const result = await api<{ questions: Question[] }>(`/api/questions?${url}`);
        if (!result.questions.length) throw new Error('No published questions match these filters.');
        const duration = rawDuration ? Number(rawDuration) : result.questions.length * 1.5;
        if (!Number.isFinite(duration) || duration < 1 || duration > 240) throw new Error('Choose a duration between 1 and 240 minutes.');
        const mode = query.get('mode') === 'exam' ? 'exam' : 'practice';
        value = { id: crypto.randomUUID(), title: query.get('subject') && query.get('subject') !== 'all' ? `${result.questions[0].subjectName} Practice` : 'Mixed Pharmacy Drill',
          mode, subjectId: query.get('subject') || 'all', questions: result.questions.map(shuffleOptions), answers: {}, startedAt: new Date().toISOString(), durationMinutes: duration,
          deadline: mode === 'exam' ? new Date(Date.now() + duration * 60000).toISOString() : undefined, currentIndex: 0 };
      }
      if (generation !== loadGeneration.current) return;
      viewedAt.current = Date.now(); persist({ ...value, configKey }); setNow(Date.now());
    } catch (e) { if (generation === loadGeneration.current) setError((e as Error).message); } finally { if (generation === loadGeneration.current) setLoading(false); }
  }, [userId, configKey, persist]);

  useEffect(() => { const task = setTimeout(() => { if (!authLoading) void start(); }, 0); return () => { clearTimeout(task); cancelPendingLoad(); }; }, [authLoading, start, cancelPendingLoad]);
  const finish = useCallback(async () => {
    if (completing.current || finished.current) return;
    const value = capture(); if (!value) return;
    completing.current = true; setBusy(true); setError(''); persist(value);
    try {
      let result: TestSession;
      if (userId) result = (await api<{ session: TestSession }>('/api/attempts', { method: 'POST', body: JSON.stringify({ action: 'complete', id: value.id, answers: value.answers, currentIndex: value.currentIndex }) })).session;
      else {
        const answers = Object.fromEntries(value.questions.map(q => { const answer = value.answers[q.id] || { questionId: q.id, timeSpentSeconds: 0 }; return [q.id, { ...answer, isCorrect: gradeAnswer(q, answer) }]; }));
        const metrics = summarize(value.questions, answers), ended = Math.min(Date.now(), value.deadline ? Date.parse(value.deadline) : Infinity), durationSeconds = Math.max(0, (ended - Date.parse(value.startedAt)) / 1000);
        result = { id: value.id, title: value.title, mode: value.mode, questions: value.questions, answers, subjectId: value.subjectId, candidate: value.candidate,
          totalQuestions: value.questions.length, startedAt: value.startedAt, completedAt: new Date(ended).toISOString(), durationMinutes: durationSeconds / 60, durationSeconds,
          score: metrics.score, maxScore: metrics.maxScore, accuracy: metrics.accuracy };
      }
      await saveSession(result); clearActiveAttempt(userId); finished.current = true; setSession(result);
    } catch (e) { setError((e as Error).message); } finally { completing.current = false; setBusy(false); }
  }, [capture, persist, saveSession, userId]);

  const hasAttempt = !!attempt;
  useEffect(() => {
    if (loading || !hasAttempt || session) return;
    const timer = setInterval(() => {
      setNow(Date.now()); const value = capture(); if (value) persist(value);
      if (value?.deadline && Date.now() >= Date.parse(value.deadline)) void finish();
    }, 1000);
    const save = setInterval(() => {
      const value = latest.current;
      if (userId && value && !finished.current && !completing.current) void api<{ session?: TestSession }>('/api/attempts', { method: 'POST', body: JSON.stringify({ action: 'save', id: value.id, answers: value.answers, currentIndex: value.currentIndex }) }).then(async result => {
        if (result.session) { finished.current = true; setSession(result.session); clearActiveAttempt(userId); await saveSession(result.session); }
      }).catch(e => setError(`Autosave failed: ${(e as Error).message}. Your browser copy is preserved.`));
    }, 5000);
    const leave = () => { const value = capture(); if (value && !finished.current) { try { saveActiveAttempt(value, userId); } catch { /* Keep the in-memory session for submission. */ } } };
    window.addEventListener('pagehide', leave);
    return () => { clearInterval(timer); clearInterval(save); window.removeEventListener('pagehide', leave); };
    // The interval reads the current session from latest, not a captured answer object.
  }, [loading, hasAttempt, session, capture, persist, finish, userId, saveSession]);

  const change = (patch: Partial<UserAnswer>) => {
    const value = capture(); if (!value) return; const q = value.questions[value.currentIndex];
    if (value.mode === 'practice' && value.answers[q.id]?.submitted) return;
    persist({ ...value, answers: { ...value.answers, [q.id]: { ...value.answers[q.id], ...patch, questionId: q.id } } });
  };
  const navigate = (index: number) => { const value = capture(); if (value) persist({ ...value, currentIndex: index }); };
  const toggleReview = () => { const value = capture(); if (!value) return; const q = value.questions[value.currentIndex], answer = value.answers[q.id]; persist({ ...value, answers: { ...value.answers, [q.id]: { ...answer, markedForReview: !answer.markedForReview } } }); };
  const toggleBookmark = (id: string) => { void bookmark(id).catch(e => setError((e as Error).message)); };

  if (loading || authLoading) return <div className="page text-center" role="status">Preparing your questions…</div>;
  if (!attempt && !session) return <div className="page"><div role="alert" className="card space-y-4"><h1 className="text-xl font-bold">Unable to start this session</h1><p>{error}</p><button className="btn-primary" onClick={() => void start(true)}>Try again</button><Link className="btn-secondary ml-3" href="/practice">Choose a subject</Link></div></div>;
  if (session) {
    const metrics = summarize(session.questions || [], session.answers);
    return <div className="page space-y-6">{error && <p className="error" role="alert">{error}</p>}
      <div className="rounded-3xl bg-gradient-to-r from-sky-700 to-indigo-800 p-8 text-white text-center"><Trophy className="w-12 h-12 mx-auto mb-3 text-amber-300" /><h1 className="text-3xl font-bold">Session complete</h1><div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">{[['Score', `${metrics.score} / ${metrics.maxScore}`], ['Accuracy', `${metrics.accuracy}%`], ['Correct', metrics.correct], ['Skipped', metrics.skipped]].map(([label, value]) => <div key={label} className="rounded-xl bg-white/10 p-4"><p className="text-sm">{label}</p><p className="text-2xl font-bold">{value}</p></div>)}</div></div>
      <div className="flex flex-wrap gap-3"><button className="btn-primary" onClick={() => setScorecard(true)}>Print / Save scorecard</button>{!session.assignmentId && <button className="btn-secondary" onClick={() => void start(true)}>Retake this session</button>}<Link className="btn-secondary" href="/analytics">View Analytics</Link></div>
      <h2 className="text-xl font-bold">Answers and explanations</h2>{session.questions?.map((q, index) => <QuestionReview key={q.id} question={q} answer={session.answers[q.id]} index={index} />)}
      <ScorecardModal isOpen={scorecard} onClose={() => setScorecard(false)} questions={session.questions || []} userAnswers={session.answers} sessionTitle={session.title} mode={session.mode} durationSeconds={session.durationSeconds || 0} candidate={session.candidate} completedAt={session.completedAt} />
    </div>;
  }
  const active = attempt!, q = active.questions[active.currentIndex], answer = active.answers[q.id];
  const remaining = active.deadline ? Math.max(0, Math.ceil((Date.parse(active.deadline) - now) / 1000)) : 0;
  const checked = active.mode === 'practice' && answer?.submitted;
  return <div className="page space-y-5">{error && <p className="error" role="alert">{error}</p>}
    <div className="card flex flex-wrap items-center justify-between gap-4"><div><Link href="/practice" className="text-sm text-sky-700">← Subjects</Link><h1 className="text-lg font-bold">{active.title}</h1><p className="text-sm text-slate-500">Question {active.currentIndex + 1} of {active.questions.length} · {active.mode} mode</p></div><div className="flex items-center gap-3">{active.deadline && <span role="timer" className="font-mono font-bold flex items-center gap-2"><Clock size={16} />{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</span>}<button className="btn-secondary" onClick={() => setPalette(!palette)}>Palette</button><button className="btn-primary" disabled={busy} onClick={() => void finish()}>{busy ? 'Saving…' : 'Finish & Submit'}</button></div></div>
    {palette && <nav aria-label="Question navigation" className="card flex flex-wrap gap-2">{active.questions.map((item, index) => <button key={item.id} aria-current={index === active.currentIndex ? 'step' : undefined} className={`rounded-lg border px-3 py-2 ${active.answers[item.id]?.markedForReview ? 'bg-purple-100' : hasAnswer(active.answers[item.id]) ? 'bg-emerald-100' : 'bg-slate-50'}`} onClick={() => navigate(index)}>{index + 1}</button>)}</nav>}
    <div className="card space-y-6"><div className="flex justify-between gap-3"><p className="text-sm text-slate-500">{q.subjectName} · {q.difficulty} · {q.type.replaceAll('_', ' ')}</p><button aria-label={stats.bookmarkedQuestionIds.includes(q.id) ? 'Remove bookmark' : 'Bookmark question'} onClick={() => toggleBookmark(q.id)} className="p-2 rounded-lg border"><Bookmark className={stats.bookmarkedQuestionIds.includes(q.id) ? 'fill-amber-400 text-amber-600' : ''} size={18} /></button></div>
      <div className="text-lg font-semibold whitespace-pre-line"><FormulaRenderer text={q.question} /></div><ChemicalStructureViewer structureType={q.structureType} mediaUrl={q.mediaUrl} caption={q.mediaCaption} />
      {q.type === 'NUMERICAL' ? <div><label htmlFor="numerical-answer" className="field-label">Your numerical answer</label><input id="numerical-answer" className="input" inputMode="decimal" value={answer?.numericalAnswer || ''} disabled={checked} onChange={e => change({ numericalAnswer: e.target.value })} /><p className="text-xs text-slate-500 mt-2">Enter a number. Scientific notation is accepted.</p></div> :
        <fieldset className="space-y-3"><legend className="text-sm text-slate-600 mb-3">{q.type === 'MULTI' ? 'Select every correct answer, then check your answer.' : 'Choose one answer.'}</legend>{q.options.map(option => {
          const selected = q.type === 'MULTI' ? answer?.selectedOptions?.includes(option.key) : answer?.selectedOption === option.key;
          const correct = q.type === 'MULTI' ? q.correctAnswers?.includes(option.key) : q.correctAnswer === option.key;
          return <label key={option.key} className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer ${checked && correct ? 'bg-emerald-50 border-emerald-500' : checked && selected ? 'bg-rose-50 border-rose-500' : selected ? 'bg-sky-50 border-sky-500' : 'border-slate-200'}`}><input type={q.type === 'MULTI' ? 'checkbox' : 'radio'} name={`answer-${q.id}`} checked={!!selected} disabled={checked} onChange={() => change(q.type === 'MULTI' ? { selectedOptions: selected ? answer!.selectedOptions!.filter(k => k !== option.key) : [...(answer?.selectedOptions || []), option.key] } : { selectedOption: option.key })} className="mt-1" /><FormulaRenderer text={option.text} /></label>;
        })}</fieldset>}
      {active.mode === 'practice' && !checked && <button className="btn-primary" disabled={!hasAnswer(answer)} onClick={() => change({ submitted: true })}>Check answer</button>}
      {checked && <div className={`rounded-xl p-4 ${gradeAnswer(q, answer) ? 'bg-emerald-50' : 'bg-rose-50'}`}><p className="font-bold mb-2">{gradeAnswer(q, answer) ? 'Correct' : 'Incorrect'} · Correct answer: {correctLabel(q)}</p><FormulaRenderer text={q.explanation} /></div>}
      <div className="flex flex-wrap justify-between gap-3 border-t pt-5"><button className="btn-secondary flex items-center" disabled={active.currentIndex === 0} onClick={() => navigate(active.currentIndex - 1)}><ChevronLeft size={16} />Previous</button><button className="btn-secondary" aria-pressed={!!answer?.markedForReview} onClick={toggleReview}>{answer?.markedForReview ? 'Marked for review' : 'Mark for review'}</button>{active.currentIndex < active.questions.length - 1 && <button className="btn-primary flex items-center" onClick={() => navigate(active.currentIndex + 1)}>Next question<ChevronRight size={16} /></button>}</div>
    </div><p className="text-xs text-slate-500">{userId ? 'Answers are saved to your account every five seconds.' : 'Guest progress is saved in this browser. Sign in before starting a new session to sync across devices.'}</p>
  </div>;
}
function correctLabel(q: Question): string {
  if (q.type === 'NUMERICAL') return String(q.correctValue);
  const keys = q.type === 'MULTI' ? q.correctAnswers || [] : [q.correctAnswer];
  return q.options.filter(o => keys.includes(o.key)).map(o => o.text).join('; ');
}
function QuestionReview({ question: q, answer, index }: { question: Question; answer?: UserAnswer; index: number }) {
  return <article className="card space-y-3"><p className="text-sm font-bold">Question {index + 1} · {!hasAnswer(answer) ? 'Skipped' : gradeAnswer(q, answer) ? 'Correct (+4)' : 'Incorrect (−1)'}</p><div className="font-semibold whitespace-pre-line"><FormulaRenderer text={q.question} /></div><p className="text-sm"><strong>Correct answer:</strong> {correctLabel(q)}</p><div className="bg-slate-50 p-4 rounded-xl"><FormulaRenderer text={q.explanation} /></div></article>;
}
export default function PracticeSessionPage() { return <Suspense fallback={<div className="page">Loading session…</div>}><Session /></Suspense>; }
