'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Clock, NotebookPen, ArrowRight } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { api } from '@/lib/client-api';
import { SUBJECTS } from '@/data/subjects';
import type { BatchAssignment, Question } from '@/lib/types';
export default function Dashboard() {
  const { user, stats, history, refresh } = useApp();
  const [assignments, setAssignments] = useState<BatchAssignment[]>([]), [counts, setCounts] = useState<Record<string, number>>({}), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [clock, setClock] = useState(0), signedIn = !!user;
  useEffect(() => { let live = true; void api<{ questions: Question[] }>('/api/questions').then(r => { if (live) setCounts(r.questions.reduce<Record<string, number>>((acc, q) => { acc[q.subjectId] = (acc[q.subjectId] || 0) + 1; return acc; }, {})); }).catch(e => { if (live) setError(e.message); });
    const tick = setInterval(() => setClock(Date.now()), 30000);
    Promise.resolve().then(() => { if (live) setClock(Date.now()); });
    if (signedIn) void api<{ assignments: BatchAssignment[] }>('/api/progress').then(r => { if (live) setAssignments(r.assignments); }).catch(e => { if (live) setError(e.message); });
    else Promise.resolve().then(() => { if (live) setAssignments([]); }); return () => { live = false; clearInterval(tick); };
  }, [signedIn, user?.id, user?.batchId]);
  const enroll = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const code = new FormData(event.currentTarget).get('code'); setBusy(true); setError('');
    try { await api('/api/enrollment', { method: 'POST', body: JSON.stringify({ code }) }); await refresh(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const total = Object.values(counts).reduce((a, b) => a + b, 0), accuracy = stats.questionsAttempted ? Math.round(stats.correctAnswers / stats.questionsAttempted * 100) : 0;
  return <div className="page space-y-8">{error && <p className="error" role="alert">{error}</p>}
    <section className="rounded-3xl bg-gradient-to-r from-sky-700 to-indigo-800 p-6 sm:p-10 text-white"><p className="text-sm text-sky-100">{user ? `Welcome, ${user.name}` : 'Your pharmacy preparation starts here'}</p><h1 className="text-3xl sm:text-4xl font-extrabold mt-3">Build knowledge, one question at a time.</h1><p className="text-sky-100 mt-3 max-w-2xl">{total || 'Published'} questions across 12 pharmacy subjects. Learn with explanations or practice under a timed mock test.</p><div className="flex flex-wrap gap-3 mt-6"><Link className="rounded-xl bg-white text-sky-800 px-5 py-3 font-bold" href="/practice/session?limit=10&mode=practice">Quick 10-question drill</Link><Link className="rounded-xl border border-white/40 px-5 py-3 font-semibold" href="/exam">Choose a mock test</Link></div></section>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[['Tests completed', stats.testsCompleted], ['Questions attempted', stats.questionsAttempted], ['Accuracy', `${accuracy}%`], ['Study streak', `${stats.currentStreakDays} days`]].map(([label, value]) => <div className="card" key={label}><p className="text-xs text-slate-500 uppercase font-semibold">{label}</p><p className="mt-3 text-3xl font-bold">{value}</p></div>)}</div>
    <div className="grid md:grid-cols-3 gap-4">{[{ href: '/practice', title: 'Subject practice', text: 'Focus your revision on a subject.', icon: BookOpen }, { href: '/exam', title: 'Timed mock tests', text: 'Practice pacing and negative marking.', icon: Clock }, { href: '/notebook', title: 'Revision notebook', text: `${stats.mistakeQuestionIds.length} mistakes · ${stats.bookmarkedQuestionIds.length} bookmarks`, icon: NotebookPen }].map(card => <Link className="card hover:border-sky-300" href={card.href} key={card.href}><card.icon className="text-sky-600 mb-4" /><h2 className="font-bold text-lg">{card.title}</h2><p className="text-sm text-slate-500 mt-1">{card.text}</p></Link>)}</div>
    {user?.role === 'STUDENT' && <section className="card"><h2 className="text-xl font-bold">Your institution</h2>{user.batchId ? <p className="text-sm mt-3">{user.institution} · {user.batchName}</p> : <form className="mt-4 flex flex-wrap gap-3" onSubmit={e => void enroll(e)}><label htmlFor="enrollment-code" className="sr-only">Batch enrollment code</label><input id="enrollment-code" name="code" required className="input max-w-sm" placeholder="Enrollment code from your institution" /><button className="btn-primary" disabled={busy}>Join batch</button></form>}
      {assignments.length > 0 && <div className="grid md:grid-cols-2 gap-4 mt-5">{assignments.map(a => { const completed = history.some(s => s.assignmentId === a.id), expired = Date.parse(`${a.dueDate}T23:59:59`) < clock; return <div className="rounded-xl border p-4" key={a.id}><h3 className="font-bold">{a.testTitle}</h3><p className="text-xs text-slate-500 my-2">{a.totalQuestions} questions · {a.durationMinutes} min · Due {a.dueDate}</p>{completed ? <p className="text-emerald-700 text-sm">Submitted</p> : expired ? <p className="text-slate-500 text-sm">Deadline passed</p> : <Link className="text-sky-700 font-semibold text-sm" href={`/practice/session?assignment=${a.id}&mode=exam&limit=${a.totalQuestions}`}>Start assigned test →</Link>}</div>; })}</div>}
    </section>}
    {!user && <p className="text-sm text-slate-600">Guest progress stays in this browser. <Link className="text-sky-700 underline" href="/login">Sign in</Link> to sync future sessions across devices.</p>}
    <section><h2 className="text-xl font-bold mb-4">Explore by subject</h2><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{SUBJECTS.map(s => <Link href={`/practice/session?subject=${s.id}&mode=practice&limit=10`} className="card hover:border-sky-300" key={s.id}><p className="text-xs font-bold text-sky-700">{s.name} · {counts[s.id] ?? '…'} questions</p><h3 className="font-bold mt-2">{s.name}</h3><p className="text-sm text-slate-500 mt-2">{s.description}</p><ArrowRight size={16} className="mt-4 text-sky-600" /></Link>)}</div></section>
  </div>;
}
