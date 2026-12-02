'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/components/AppProvider';
import { api } from '@/lib/client-api';
import type { Question } from '@/lib/types';
import FormulaRenderer from '@/components/FormulaRenderer';
import ChemicalStructureViewer from '@/components/ChemicalStructureViewer';
export default function NotebookPage() {
  const { stats, history, bookmark, dismissMistake, user } = useApp();
  const [tab, setTab] = useState<'mistakes' | 'bookmarks'>('mistakes'), [search, setSearch] = useState(''), [questions, setQuestions] = useState<Question[]>([]), [error, setError] = useState('');
  useEffect(() => { let live = true; void api<{ questions: Question[] }>('/api/questions').then(r => { if (live) setQuestions(r.questions); }).catch(e => { if (live) setError(e.message); }); return () => { live = false; }; }, [user?.id]);
  const repository = useMemo(() => { const map = new Map<string, Question>(); for (const s of [...history].reverse()) for (const q of s.questions || []) map.set(q.id, q); for (const q of questions) map.set(q.id, q); return map; }, [history, questions]);
  const ids = tab === 'mistakes' ? stats.mistakeQuestionIds : stats.bookmarkedQuestionIds;
  const available = ids.map(id => repository.get(id)).filter((q): q is Question => !!q);
  const filtered = available.filter(q => `${q.question} ${q.explanation} ${q.subjectName}`.toLowerCase().includes(search.toLowerCase()));
  const action = (operation: Promise<void>) => { void operation.catch(e => setError(e.message)); };
  return <div className="page space-y-6"><h1 className="text-3xl font-extrabold">Revision notebook</h1><p className="text-slate-500">Review mistakes and save questions for later.</p>{error && <p className="error" role="alert">{error}</p>}
    <div className="flex flex-wrap gap-3 items-center"><button className={tab === 'mistakes' ? 'btn-primary' : 'btn-secondary'} onClick={() => setTab('mistakes')}>Mistakes ({stats.mistakeQuestionIds.length})</button><button className={tab === 'bookmarks' ? 'btn-primary' : 'btn-secondary'} onClick={() => setTab('bookmarks')}>Bookmarks ({stats.bookmarkedQuestionIds.length})</button><label className="sr-only" htmlFor="notebook-search">Search notebook</label><input id="notebook-search" className="input max-w-sm" placeholder="Search saved questions" value={search} onChange={e => setSearch(e.target.value)} /></div>
    {!!available.length && <Link className="btn-primary inline-block" href={`/practice/session?ids=${available.map(q => q.id).join(',')}&mode=practice&limit=100`}>Practice available questions</Link>}
    {ids.length > available.length && <p role="status" className="text-sm text-amber-800">{ids.length - available.length} saved questions are no longer available. Existing session snapshots remain in your history.</p>}
    {!filtered.length && <div className="card text-slate-500">{ids.length ? 'No available questions match this search.' : tab === 'mistakes' ? 'No pending mistakes.' : 'No bookmarks yet.'}</div>}
    {filtered.map(q => <article key={q.id} className="card space-y-4"><p className="text-xs font-bold text-sky-700">{q.subjectName}</p><div className="font-semibold whitespace-pre-line"><FormulaRenderer text={q.question} /></div><ChemicalStructureViewer structureType={q.structureType} mediaUrl={q.mediaUrl} caption={q.mediaCaption} /><div className="rounded-xl p-4 bg-slate-50"><FormulaRenderer text={q.explanation} /></div><div className="flex gap-3"><button className="btn-secondary" onClick={() => action(bookmark(q.id))}>{stats.bookmarkedQuestionIds.includes(q.id) ? 'Remove bookmark' : 'Bookmark'}</button>{tab === 'mistakes' && <button className="btn-secondary" onClick={() => action(dismissMistake(q.id))}>Mark revised</button>}</div></article>)}
  </div>;
}
