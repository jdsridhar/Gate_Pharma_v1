import { SUBJECTS } from '@/data/subjects';
import type { Question, QuestionStatus, QuestionType, Difficulty } from './types';
import { canonicalSubject, validateQuestion } from './questions';
export const SAMPLE_CSV_CONTENT = 'subject,difficulty,type,question,optionA,optionB,optionC,optionD,correct,explanation\nPharmacology,Medium,MULTI,"Which are beta blockers?",Atenolol,Metoprolol,Amlodipine,Propranolol,"A;B;D","Atenolol, metoprolol and propranolol are beta blockers."\nPharmaceutics,Medium,NUMERICAL,"What is 0.693 divided by 0.0693?",,,,,10,"0.693 / 0.0693 = 10."';
function records(text: string): string[][] {
  const delimiter = text.split(/\r?\n/, 1)[0].includes('\t') ? '\t' : ',';
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else if (quoted || !cell.trim()) quoted = !quoted;
      else throw new Error('A quote inside a cell must be escaped as two quotes.');
    } else if (c === delimiter && !quoted) { row.push(cell.trim()); cell = ''; }
    else if ((c === '\n' || c === '\r') && !quoted) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim()); if (row.some(v => v)) rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (quoted) throw new Error('A quoted cell is missing its closing quote.');
  row.push(cell.trim()); if (row.some(v => v)) rows.push(row); return rows;
}
export function parseQuestionsCsv(text: string, status: QuestionStatus = 'UNDER_REVIEW'): { validQuestions: Question[]; errors: string[] } {
  const validQuestions: Question[] = [], errors: string[] = [];
  let rows: string[][];
  try { rows = records(text.replace(/^\uFEFF/, '')); } catch (e) { return { validQuestions, errors: [(e as Error).message] }; }
  if (rows.length < 2) return { validQuestions, errors: ['Provide a header row and at least one question.'] };
  const headers = rows[0].map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  if (!['question', 'correct', 'subject'].every(h => headers.includes(h))) return { validQuestions, errors: ['Required headers: subject, question, correct. Add option columns for choice questions.'] };
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].length > headers.length) { errors.push(`Record ${i + 1}: Too many cells. Quote text containing commas.`); continue; }
    const value = (key: string) => rows[i][headers.indexOf(key)]?.trim() || '';
    const rawSubject = value('subject').toLowerCase();
    const subject = SUBJECTS.find(s => s.id === canonicalSubject(rawSubject) || s.code.toLowerCase() === rawSubject || s.name.toLowerCase() === rawSubject);
    const rawType = (value('type') || 'SINGLE').toUpperCase();
    const difficulty = value('difficulty') || 'Medium';
    const options = 'ABCDEFGHIJ'.split('').flatMap(key => value(`option${key.toLowerCase()}`) ? [{ key, text: value(`option${key.toLowerCase()}`) }] : []);
    const correct = value('correct');
    const q: Question = { id: `import-${i}`, subjectId: subject?.id || '', subjectName: subject?.name || '', type: rawType as QuestionType,
      difficulty: (difficulty[0]?.toUpperCase() + difficulty.slice(1).toLowerCase()) as Difficulty,
      question: value('question'), options, explanation: value('explanation'), status };
    if (rawType === 'MULTI') q.correctAnswers = correct.toUpperCase().split(/[;,|\s]+/).filter(Boolean);
    else if (rawType === 'NUMERICAL') { q.correctValue = correct; if (value('tolerance')) q.numericalTolerance = Number(value('tolerance')); }
    else q.correctAnswer = correct.toUpperCase();
    if (value('mediaurl')) q.mediaUrl = value('mediaurl');
    if (value('structuretype')) q.structureType = value('structuretype').toUpperCase() as Question['structureType'];
    const issues = validateQuestion(q);
    if (issues.length) errors.push(`Record ${i + 1}: ${issues.join(' ')}`); else validQuestions.push(q);
  }
  return { validQuestions, errors };
}
export async function commitBulkImport(questions: Question[]): Promise<number> {
  if (!questions.length) return 0;
  const { api } = await import('./client-api');
  const result = await api<{ count: number }>('/api/questions', { method: 'POST', body: JSON.stringify({ questions }) }); return result.count;
}
export function downloadSampleCsvTemplate(): void {
  const url = URL.createObjectURL(new Blob([SAMPLE_CSV_CONTENT], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = 'gate_pharma_mcq_import_template.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 0);
}
