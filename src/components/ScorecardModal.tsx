'use client';
import type { Question, TestSession, UserAnswer } from '@/lib/types';
import { gradeAnswer, hasAnswer, summarize } from '@/lib/questions';
import Modal from './Modal';
interface Props {
  isOpen: boolean; onClose: () => void; sessionTitle: string; mode: 'practice' | 'exam';
  questions: Question[]; userAnswers: Record<string, UserAnswer>; durationSeconds: number;
  candidate?: TestSession['candidate']; completedAt?: string;
}
export default function ScorecardModal({ isOpen, onClose, sessionTitle, mode, questions, userAnswers, durationSeconds, candidate, completedAt }: Props) {
  if (!isOpen) return null;
  const metrics = summarize(questions, userAnswers);
  return <Modal title="Practice scorecard" onClose={onClose} wide>
    <button onClick={() => window.print()} className="btn-primary no-print mb-5">Print / Save PDF scorecard</button>
    <article className="printable-scorecard space-y-6">
      <div className="border-b-2 border-indigo-600 pb-4"><p className="text-xs font-bold uppercase tracking-widest text-indigo-600">GatePharma study results</p><h1 className="text-2xl font-extrabold">{sessionTitle}</h1><p className="text-sm text-slate-500">{mode === 'exam' ? 'Timed mock test' : 'Practice session'} · +4 correct / −1 incorrect</p></div>
      <div className="grid grid-cols-2 gap-4 text-sm"><div><span className="text-slate-500">Candidate</span><p className="font-bold">{candidate?.name || 'Guest learner'}</p></div><div><span className="text-slate-500">Completed</span><p>{completedAt ? new Date(completedAt).toLocaleString() : 'Current session'}</p></div><div><span className="text-slate-500">Institution</span><p>{candidate?.institution || 'Individual study'}</p></div><div><span className="text-slate-500">Time spent</span><p>{Math.floor(durationSeconds / 60)}m {Math.floor(durationSeconds % 60)}s</p></div></div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{[['Score', `${metrics.score} / ${metrics.maxScore}`], ['Accuracy', `${metrics.accuracy}%`], ['Attempt rate', `${metrics.attemptRate}%`], ['Skipped', metrics.skipped]].map(([label, value]) => <div className="rounded-xl bg-sky-50 p-4" key={label}><p className="text-xs text-slate-600">{label}</p><p className="text-2xl font-bold">{value}</p></div>)}</div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="text-left font-bold mb-3">Subject results</caption><thead><tr>{['Subject', 'Total', 'Attempted', 'Correct', 'Wrong', 'Score'].map(h => <th className="p-2 border-b" key={h}>{h}</th>)}</tr></thead><tbody>{Object.entries(metrics.subjects).map(([id, s]) => <tr key={id}>{[s.name, s.total, s.attempted, s.correct, s.incorrect, s.correct * 4 - s.incorrect].map((v, i) => <td key={i} className="p-2 border-b">{v}</td>)}</tr>)}</tbody></table></div>
      <div><h2 className="font-bold mb-3">Response summary</h2><div className="grid grid-cols-5 sm:grid-cols-10 gap-2">{questions.map((q, i) => <div key={q.id} className={`rounded border p-2 text-center text-xs ${!hasAnswer(userAnswers[q.id]) ? 'bg-slate-50' : gradeAnswer(q, userAnswers[q.id]) ? 'bg-emerald-50 border-emerald-300' : 'bg-rose-50 border-rose-300'}`}>Q{i + 1}<br />{!hasAnswer(userAnswers[q.id]) ? 'Skipped' : gradeAnswer(q, userAnswers[q.id]) ? '+4' : '−1'}</div>)}</div></div>
      <p className="text-xs text-slate-500 border-t pt-4">A personal study report. Accuracy is correct answers divided by attempted answers. These practice results do not determine exam rank, admission, or scholarship eligibility.</p>
    </article>
  </Modal>;
}
