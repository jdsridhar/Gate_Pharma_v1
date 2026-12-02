'use client';
import { useMemo, useState } from 'react';
import Modal from './Modal';
import { commitBulkImport, downloadSampleCsvTemplate, parseQuestionsCsv, SAMPLE_CSV_CONTENT } from '@/lib/importer';
import type { QuestionStatus } from '@/lib/types';
export default function BulkQuestionImporter({ isOpen, onClose, onImportComplete }: { isOpen: boolean; onClose: () => void; onImportComplete: (count: number) => void }) {
  const [text, setText] = useState(''), [status, setStatus] = useState<QuestionStatus>('UNDER_REVIEW'), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const parsed = useMemo(() => text.trim() ? parseQuestionsCsv(text, status) : { validQuestions: [], errors: [] }, [text, status]);
  if (!isOpen) return null;
  const load = async (file?: File) => { if (!file) return; if (file.size > 1_500_000) { setError('Choose a file smaller than 1.5 MB.'); return; } try { setText(await file.text()); setError(''); } catch { setError('The file could not be read.'); } };
  const commit = async () => {
    setBusy(true); setError(''); try { const count = await commitBulkImport(parsed.validQuestions); onImportComplete(count); setText(''); onClose(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return <Modal title="Import questions" onClose={onClose}>
    <p className="text-sm text-slate-600 mb-4">Upload CSV or paste CSV or tab-separated spreadsheet cells. Quoted multiline questions are supported.</p>
    <div className="flex flex-wrap gap-3 mb-4"><button className="btn-secondary" onClick={downloadSampleCsvTemplate}>Download template</button><button className="btn-secondary" onClick={() => setText(SAMPLE_CSV_CONTENT)}>Load example</button></div>
    <div className="rounded-xl border-2 border-dashed p-4 mb-4" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void load(e.dataTransfer.files[0]); }}>
      <label htmlFor="import-file" className="block text-sm font-semibold mb-2">Choose a CSV / TSV file, or drop it here</label><input id="import-file" type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" onChange={e => void load(e.target.files?.[0])} />
    </div>
    <label htmlFor="import-text" className="field-label">Spreadsheet data</label><textarea id="import-text" className="input font-mono" rows={8} value={text} onChange={e => setText(e.target.value)} />
    <label htmlFor="import-status" className="field-label mt-4">Initial status</label><select id="import-status" className="input" value={status} onChange={e => setStatus(e.target.value as QuestionStatus)}><option value="UNDER_REVIEW">Submit for review</option><option value="DRAFT">Save as draft</option><option value="PUBLISHED">Publish</option></select>
    {parsed.errors.length > 0 && <div role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm"><p className="font-bold">Correct these records before import:</p><ul className="list-disc pl-5">{parsed.errors.map((err, i) => <li key={i}>{err}</li>)}</ul></div>}
    {error && <p role="alert" className="error mt-4">{error}</p>}
    <p className="my-4 text-sm">{parsed.validQuestions.length} valid questions. Imports are saved as a single transaction.</p>
    <button className="btn-primary" disabled={busy || !parsed.validQuestions.length || parsed.errors.length > 0} onClick={() => void commit()}>{busy ? 'Saving…' : `Import ${parsed.validQuestions.length} questions`}</button>
  </Modal>;
}
