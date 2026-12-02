'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/components/AppProvider';
import { api } from '@/lib/client-api';
import { hasPermission, ORDERED_ROLES, getRoleDefinition } from '@/lib/permissions';
import { SUBJECTS } from '@/data/subjects';
import type { AdminUser, AuditLogEntry, BatchAssignment, Question, StudyBatch } from '@/lib/types';
import Modal from '@/components/Modal';
import QuestionEditor from '@/components/QuestionEditor';
import BulkQuestionImporter from '@/components/BulkQuestionImporter';
import FormulaRenderer from '@/components/FormulaRenderer';
import LegacyQuestionImport from '@/components/LegacyQuestionImport';
interface AdminData { users: AdminUser[]; batches: StudyBatch[]; assignments: BatchAssignment[]; questions: Question[]; audit: AuditLogEntry[] }
const QUESTION_STATUSES = [
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'UNDER_REVIEW', label: 'Under review' },
  { value: 'DRAFT', label: 'Drafts' },
] as const;
export default function AdminPage() {
  const { user, loading } = useApp();
  const [data, setData] = useState<AdminData>({ users: [], batches: [], assignments: [], questions: [], audit: [] });
  const [tab, setTab] = useState('users'), [search, setSearch] = useState(''), [filter, setFilter] = useState('all'), [page, setPage] = useState(0);
  const [legacy, setLegacy] = useState(false);
  const [error, setError] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [modal, setModal] = useState<'user' | 'batch' | 'assignment' | null>(null), [editor, setEditor] = useState<Question | 'new' | null>(null), [importer, setImporter] = useState(false);
  const allowed = !!user && hasPermission(user.role, 'users:read');
  const refresh = useCallback(async () => { if (!allowed) return; try { setData(await api<AdminData>('/api/admin')); setDataLoaded(true); setError(''); } catch (e) { setError((e as Error).message); } }, [allowed]);
  useEffect(() => { const task = setTimeout(() => void refresh(), 0); return () => clearTimeout(task); }, [refresh]);
  const execute = async (value: Record<string, unknown>) => {
    setBusy(true); setError(''); try { await api('/api/admin', { method: 'POST', body: JSON.stringify(value) }); await refresh(); setModal(null); setMessage('Changes saved.'); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const submit = (event: React.FormEvent<HTMLFormElement>, action: string) => { event.preventDefault(); void execute({ ...Object.fromEntries(new FormData(event.currentTarget)), action }); };
  if (loading) return <div className="page" role="status">Loading account…</div>;
  if (!allowed) return <div className="page"><div className="card"><h1 className="text-2xl font-bold">Staff access required</h1><p className="text-slate-600 mt-3">Sign in with an educator, institution administrator, or Super Admin account to manage content and classes.</p>{!user && <Link className="btn-primary inline-block mt-5" href="/login">Sign in</Link>}</div></div>;
  const canQuestions = hasPermission(user!.role, 'questions:create'), canUsers = hasPermission(user!.role, 'users:manage');
  const filtered = data.questions.filter(q => (filter === 'all' || (q.status ?? 'DRAFT') === filter) && `${q.question} ${q.subjectName}`.toLowerCase().includes(search.toLowerCase()));
  const openQuestionStatus = (status: string) => {
    setTab('questions');
    setFilter(status);
    setSearch('');
    setPage(0);
  };
  const canEditQuestion = (q: Question) => user!.role === 'SUPER_ADMIN' || q.ownerId === user!.id || !!q.institution && q.institution === user!.institution;
  const archive = async (q: Question) => { setError(''); try { await api('/api/questions', { method: 'DELETE', body: JSON.stringify({ id: q.id }) }); await refresh(); } catch (e) { setError((e as Error).message); } };
  return <div className="page space-y-6"><div className="rounded-2xl bg-slate-900 p-6 text-white"><p className="text-xs uppercase text-sky-300">{getRoleDefinition(user!.role).label}</p><h1 className="text-2xl font-extrabold mt-2">Administration</h1><p className="text-sm text-slate-300 mt-2">{user!.institution || 'All institutions'} · {user!.name}</p></div>
    {canQuestions && dataLoaded && <QuestionStats questions={data.questions} onSelectStatus={openQuestionStatus} />}
    <nav className="flex flex-wrap gap-3" aria-label="Administration sections">{[...(canQuestions ? ['questions'] : []), 'users', 'batches', 'assignments', ...(user!.role === 'SUPER_ADMIN' ? ['audit'] : [])].map(name => <button key={name} className={tab === name ? 'btn-primary capitalize' : 'btn-secondary capitalize'} onClick={() => setTab(name)}>{name}</button>)}</nav>
    {error && <p role="alert" className="error">{error}</p>}{message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
    {tab === 'questions' && canQuestions && <><div className="flex flex-wrap gap-3"><button className="btn-primary" onClick={() => setEditor('new')}>Author question</button><button className="btn-secondary" onClick={() => setImporter(true)}>Bulk import</button><label className="sr-only" htmlFor="question-search">Search questions</label><input id="question-search" className="input max-w-sm" placeholder="Search question bank" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} /><label htmlFor="question-filter" className="sr-only">Question status</label><select id="question-filter" className="input max-w-xs" value={filter} onChange={e => { setFilter(e.target.value); setPage(0); }}><option value="all">All statuses</option>{['PUBLISHED', 'UNDER_REVIEW', 'DRAFT'].map(s => <option key={s}>{s}</option>)}</select></div><p className="text-sm text-slate-500">{filtered.length} questions · {data.questions.filter(q => q.validationErrors?.length).length} preserved incomplete drafts</p>
      {filtered.slice(page * 20, page * 20 + 20).map(q => <article key={q.id} className="card space-y-3"><div className="text-xs font-bold text-slate-500">{q.subjectName} · {q.type} · {q.status}</div><div className="font-semibold whitespace-pre-line"><FormulaRenderer text={q.question} /></div>{q.validationErrors?.length && <p className="text-sm text-amber-800">Incomplete content requires author review.</p>}<div className="flex gap-3"><button className="btn-secondary" onClick={() => setEditor(canEditQuestion(q) ? q : { ...q, id: '', status: 'DRAFT' })}>{canEditQuestion(q) ? 'Edit / review' : 'Copy / adapt'}</button>{hasPermission(user!.role, 'questions:delete') && q.status !== 'DRAFT' && <button className="btn-secondary" onClick={() => void archive(q)}>Archive</button>}</div></article>)}
      <div className="flex gap-3 items-center"><button className="btn-secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous page</button><span className="text-sm">Page {page + 1} of {Math.max(1, Math.ceil(filtered.length / 20))}</span><button className="btn-secondary" disabled={(page + 1) * 20 >= filtered.length} onClick={() => setPage(page + 1)}>Next page</button></div></>}
    {(tab === 'users' || !canQuestions && tab === 'questions') && <section className="card">{canUsers && <button className="btn-primary mb-5" onClick={() => setModal('user')}>Create account</button>}<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Member', 'Institution', 'Role', 'Status', 'Batch', 'Actions'].map(h => <th className="p-3 border-b" key={h}>{h}</th>)}</tr></thead><tbody>{data.users.map(member => <tr key={member.id}><td className="p-3 border-b">{member.name}<p className="text-xs text-slate-500">{member.email}</p></td><td className="p-3 border-b">{member.institution || 'Individual'}</td><td className="p-3 border-b">{hasPermission(user!.role, 'roles:assign') && member.id !== user!.id ? <select aria-label={`Role for ${member.name}`} className="input" value={member.role} disabled={busy} onChange={e => void execute({ action: 'role', id: member.id, role: e.target.value })}>{ORDERED_ROLES.map(role => <option key={role} value={role}>{getRoleDefinition(role).label}</option>)}</select> : getRoleDefinition(member.role).label}</td><td className="p-3 border-b">{member.status}</td><td className="p-3 border-b">{canUsers && member.role === 'STUDENT' ? <select aria-label={`Batch for ${member.name}`} value={member.batchId || ''} className="input" disabled={busy} onChange={e => void execute({ action: 'membership', id: member.id, batchId: e.target.value })}><option value="" disabled>Choose batch</option>{data.batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select> : member.batchName || '—'}</td><td className="p-3 border-b">{canUsers && member.id !== user!.id && (user!.role === 'SUPER_ADMIN' || member.role === 'STUDENT') && <button className="btn-secondary" disabled={busy} onClick={() => void execute({ action: 'status', id: member.id })}>{member.status === 'ACTIVE' ? 'Suspend' : 'Activate'}</button>}</td></tr>)}</tbody></table></div></section>}
    {tab === 'batches' && <><button className="btn-primary" onClick={() => setModal('batch')}>Create batch</button><div className="grid md:grid-cols-2 gap-4">{data.batches.map(b => <div className="card space-y-2" key={b.id}><h2 className="font-bold">{b.name}</h2><p className="text-sm text-slate-500">{b.institution}</p><p className="text-sm">{data.users.filter(u => u.batchId === b.id).length} enrolled students</p><label className="field-label" htmlFor={`code-${b.id}`}>Student enrollment code</label><input id={`code-${b.id}`} className="input font-mono" readOnly value={b.enrollmentCode} /></div>)}</div></>}
    {tab === 'assignments' && <>{hasPermission(user!.role, 'tests:assign') && <button className="btn-primary" onClick={() => setModal('assignment')}>Assign test</button>}<div className="grid md:grid-cols-2 gap-4">{data.assignments.map(a => <div className="card space-y-2" key={a.id}><h2 className="font-bold">{a.testTitle}</h2><p className="text-sm">{data.batches.find(b => b.id === a.batchId)?.name} · {a.totalQuestions} questions · {a.durationMinutes} min</p><p className="text-sm text-slate-500">Due {a.dueDate} · {a.submissionCount} submissions</p></div>)}</div></>}
    {tab === 'audit' && user!.role === 'SUPER_ADMIN' && <section className="card"><h2 className="text-xl font-bold mb-5">Administrative activity</h2>{data.audit.map(entry => <div className="py-3 border-b text-sm" key={entry.id}><p className="font-semibold">{entry.action}</p><p className="text-slate-500 text-xs mt-1">{entry.actorName} · {new Date(entry.timestamp).toLocaleString()}</p></div>)}</section>}
    {editor && <QuestionEditor initial={editor === 'new' ? undefined : editor} onClose={() => setEditor(null)} onSaved={() => void refresh()} />}
    <BulkQuestionImporter isOpen={importer} onClose={() => setImporter(false)} onImportComplete={count => { setMessage(`${count} questions imported.`); void refresh(); }} />
    {canQuestions && <button className="text-sm text-slate-500 underline" onClick={() => setLegacy(true)}>Recover previous browser questions</button>}
    {legacy && <LegacyQuestionImport onClose={() => setLegacy(false)} onSaved={() => void refresh()} />}
    {modal && <Modal title={modal === 'user' ? 'Create account' : modal === 'batch' ? 'Create batch' : 'Assign test'} onClose={() => setModal(null)}><form className="space-y-4" onSubmit={e => submit(e, modal === 'user' ? 'createUser' : modal === 'batch' ? 'batch' : 'assignment')}>
      {modal === 'user' && <><Field name="name" label="Full name" /><Field name="email" label="Email address" type="email" /><Field name="password" label="Initial password (12–128 characters)" type="password" minLength={12} maxLength={128} /><label className="field-label" htmlFor="new-role">Role</label><select id="new-role" className="input" name="role" defaultValue="STUDENT">{(user!.role === 'SUPER_ADMIN' ? ORDERED_ROLES : ['STUDENT']).map(role => <option value={role} key={role}>{getRoleDefinition(role).label}</option>)}</select></>}
      {modal === 'batch' && <Field name="name" label="Batch name" />}
      {(modal === 'batch' || modal === 'user') && user!.role === 'SUPER_ADMIN' && <Field name="institution" label="Institution" required={modal === 'batch'} />}
      {modal === 'assignment' && <><label htmlFor="assign-batch" className="field-label">Batch</label><select className="input" required name="batchId" id="assign-batch"><option value="">Choose batch</option>{data.batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select><Field name="testTitle" label="Test title" /><label className="field-label" htmlFor="assign-subject">Subject</label><select className="input" name="subjectId" id="assign-subject"><option value="all">All subjects</option>{SUBJECTS.map(s => <option value={s.id} key={s.id}>{s.name}</option>)}</select><Field name="totalQuestions" label="Question count" type="number" min={1} max={100} defaultValue={10} /><Field name="durationMinutes" label="Duration (minutes)" type="number" min={1} max={240} defaultValue={15} /><Field name="dueDate" label="Submission deadline" type="date" /></>}
      {error && <p className="error" role="alert">{error}</p>}<button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
    </form></Modal>}
  </div>;
}
function QuestionStats({ questions, onSelectStatus }: { questions: Question[]; onSelectStatus: (status: string) => void }) {
  const counts = { PUBLISHED: 0, UNDER_REVIEW: 0, DRAFT: 0 };
  const subjects = new Map<string, { name: string; count: number }>();
  for (const question of questions) {
    counts[question.status ?? 'DRAFT']++;
    const subject = subjects.get(question.subjectId) ?? { name: question.subjectName || 'Unassigned', count: 0 };
    subjects.set(question.subjectId, { ...subject, count: subject.count + 1 });
  }
  const stats = [
    { value: 'all', label: 'Total questions', count: questions.length },
    ...QUESTION_STATUSES.map(status => ({ ...status, count: counts[status.value] })),
  ];
  return <section className="card space-y-4" aria-labelledby="question-stats-heading">
    <h2 className="text-lg font-bold" id="question-stats-heading">Question bank stats</h2>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {stats.map(stat => <button key={stat.value} type="button" className="btn-secondary flex flex-col items-start gap-1 text-left" onClick={() => onSelectStatus(stat.value)}>
        <span className="text-sm">{stat.label}</span>
        <span className="text-2xl font-bold tabular-nums">{stat.count.toLocaleString()}</span>
      </button>)}
    </div>
    {subjects.size > 0 && <details>
      <summary className="cursor-pointer text-sm font-semibold">Questions by subject</summary>
      <dl className="mt-2 grid gap-x-6 sm:grid-cols-2">
        {[...subjects].sort(([, a], [, b]) => a.name.localeCompare(b.name)).map(([id, subject]) =>
          <div className="flex justify-between gap-3 border-b border-slate-200 py-2 text-sm" key={id}>
            <dt>{subject.name}</dt><dd className="tabular-nums">{subject.count.toLocaleString()}</dd>
          </div>)}
      </dl>
    </details>}
  </section>;
}
function Field({ name, label, ...props }: { name: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) { return <div><label htmlFor={`admin-${name}`} className="field-label">{label}</label><input id={`admin-${name}`} name={name} className="input" required {...props} /></div>; }
