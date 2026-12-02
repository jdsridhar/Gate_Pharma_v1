'use client';
import { useState } from 'react';
import type { Question } from '@/lib/types';
import { normalizeQuestion, validateQuestion } from '@/lib/questions';
import { api } from '@/lib/client-api';
import Modal from './Modal';
export default function LegacyQuestionImport({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [source] = useState(() => { try { const value = JSON.parse(localStorage.getItem('gate_pharma_custom_questions_v1') || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } });
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const records = source.map((q: Question) => normalizeQuestion({ ...q, status: 'UNDER_REVIEW', structureSvg: undefined }));
  const valid = records.filter(q => !validateQuestion(q).length), invalid = records.filter(q => validateQuestion(q).length);
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(source, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = 'previous-browser-questions.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 0);
  };
  const save = async () => { setBusy(true); try { await api('/api/questions', { method: 'POST', body: JSON.stringify({ questions: valid }) }); onSaved(); onClose(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };
  return <Modal title="Recover previous browser questions" onClose={onClose}><p className="text-sm mb-4">Found {source.length} previous questions: {valid.length} complete and {invalid.length} requiring repair. The original browser records will be retained.</p>
    {!!source.length && <button className="btn-secondary mb-4" onClick={download}>Download original records</button>}
    {!!invalid.length && <ul className="text-sm text-amber-800 list-disc pl-5 mb-4">{invalid.map((q, i) => <li key={i}>{q.id || `Record ${i + 1}`}: {validateQuestion(q).join(' ')}</li>)}</ul>}
    {error && <p className="error mb-4" role="alert">{error}</p>}<button className="btn-primary" disabled={!valid.length || busy} onClick={() => void save()}>{busy ? 'Saving…' : `Recover ${valid.length} complete records for review`}</button>
  </Modal>;
}
