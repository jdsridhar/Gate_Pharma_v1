import { SUBJECTS } from '@/data/subjects';
import type { Question, UserAnswer } from './types';

const aliases: Record<string, string> = {
  'pharmaceutical-chemistry': 'medicinal-chemistry',
  'pharmaceutical-analysis': 'analysis',
  biopharmaceutics: 'pharmacokinetics',
  'human-anatomy': 'physiology',
  'pharmaceutical-jurisprudence': 'jurisprudence',
};
export function canonicalSubject(id: string): string { return aliases[id] || id; }

export function normalizeQuestion(input: Question): Question {
  const subjectId = canonicalSubject(input.subjectId);
  return { ...input, subjectId, subjectName: SUBJECTS.find(s => s.id === subjectId)?.name || input.subjectName };
}

export function validateQuestion(value: unknown): string[] {
  if (!value || typeof value !== 'object') return ['Question must be an object.'];
  const q = value as Question;
  const errors: string[] = [];
  if (typeof q.question !== 'string' || q.question.trim().length < 5) errors.push('A question prompt of at least 5 characters is required.');
  if (!SUBJECTS.some(s => s.id === canonicalSubject(q.subjectId))) errors.push('Choose a valid subject.');
  if (!['SINGLE', 'MULTI', 'ASSERTION_REASON', 'TRUE_FALSE', 'NUMERICAL', 'MATCH'].includes(q.type)) errors.push('Invalid question type.');
  if (!['Easy', 'Medium', 'Hard'].includes(q.difficulty)) errors.push('Invalid difficulty.');
  if (!['DRAFT', 'UNDER_REVIEW', 'PUBLISHED'].includes(q.status || 'PUBLISHED')) errors.push('Invalid publication status.');
  if (typeof q.explanation !== 'string' || !q.explanation.trim() || /\bundefined\b/.test(q.explanation)) errors.push('A complete explanation is required.');
  if (q.type === 'NUMERICAL') {
    if (q.correctValue === undefined || String(q.correctValue).trim() === '' || !Number.isFinite(Number(q.correctValue))) errors.push('A finite numerical answer is required.');
    if (q.numericalTolerance !== undefined && (!Number.isFinite(q.numericalTolerance) || q.numericalTolerance < 0)) errors.push('Numerical tolerance must be non-negative.');
  } else {
    if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 10) errors.push('Provide between 2 and 10 options.');
    const options = Array.isArray(q.options) ? q.options : [];
    if (options.some(o => !o || typeof o.key !== 'string' || !o.key.trim() || typeof o.text !== 'string' || !o.text.trim() || /Alternative permutation/.test(o.text))) errors.push('Every option needs a unique key and complete text.');
    const keys = options.map(o => o?.key);
    if (new Set(keys).size !== keys.length) errors.push('Option keys must be unique.');
    if (q.type === 'MULTI') {
      if (!Array.isArray(q.correctAnswers) || q.correctAnswers.length < 1 || new Set(q.correctAnswers).size !== q.correctAnswers.length || q.correctAnswers.some(k => !keys.includes(k))) errors.push('Select valid, unique correct answers.');
    } else if (!keys.includes(q.correctAnswer || '')) errors.push('Correct answer must identify an option.');
    if (q.type === 'MATCH' && !/\n/.test(q.question || '')) errors.push('Include both matching lists in the prompt, on separate lines.');
  }
  if (q.mediaUrl && !/^https?:\/\//i.test(q.mediaUrl)) errors.push('Images must use an HTTP or HTTPS URL.');
  if (q.structureType && !['BETA_LACTAM', 'BENZODIAZEPINE', 'PHENOTHIAZINE', 'STEROID', 'INDOLE', 'PURINE', 'PYRIDINE', 'SALICYLIC_ACID', 'CUSTOM_SVG'].includes(q.structureType)) errors.push('Choose a supported built-in structure.');
  if (q.structureSvg || q.structureType === 'CUSTOM_SVG') errors.push('Raw SVG markup is not accepted. Use an image URL or a built-in structure.');
  return errors;
}

export function isPublished(q: Question): boolean {
  return (q.status || 'PUBLISHED') === 'PUBLISHED' && validateQuestion(q).length === 0;
}
export function hasAnswer(answer?: UserAnswer): boolean {
  return !!answer && (!!answer.selectedOption || !!answer.selectedOptions?.length || (typeof answer.numericalAnswer === 'string' && answer.numericalAnswer.trim() !== ''));
}
export function gradeAnswer(question: Question, answer?: UserAnswer): boolean {
  if (!hasAnswer(answer)) return false;
  if (question.type === 'MULTI') {
    const selected = new Set(answer?.selectedOptions || []);
    const correct = question.correctAnswers || [];
    return correct.length > 0 && selected.size === correct.length && correct.every(k => selected.has(k));
  }
  if (question.type === 'NUMERICAL') {
    const raw = answer?.numericalAnswer?.trim() || '';
    return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) && Number.isFinite(Number(raw)) && Math.abs(Number(raw) - Number(question.correctValue)) <= (question.numericalTolerance ?? 1e-6);
  }
  return answer?.selectedOption === question.correctAnswer;
}
export function summarize(questions: Question[], answers: Record<string, UserAnswer>) {
  const subjects: Record<string, { name: string; total: number; attempted: number; correct: number; incorrect: number }> = {};
  let correct = 0, incorrect = 0;
  for (const q of questions) {
    const subject = subjects[q.subjectId] ||= { name: q.subjectName, total: 0, attempted: 0, correct: 0, incorrect: 0 };
    subject.total++;
    if (hasAnswer(answers[q.id])) {
      subject.attempted++;
      if (gradeAnswer(q, answers[q.id])) { correct++; subject.correct++; }
      else { incorrect++; subject.incorrect++; }
    }
  }
  const attempted = correct + incorrect;
  return { correct, incorrect, attempted, skipped: questions.length - attempted, score: correct * 4 - incorrect,
    maxScore: questions.length * 4, accuracy: attempted ? Math.round(correct / attempted * 100) : 0,
    attemptRate: questions.length ? Math.round(attempted / questions.length * 100) : 0, subjects };
}
export function shuffle<T>(items: T[], random = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function shuffleOptions(q: Question): Question {
  if (q.type === 'NUMERICAL') return { ...q, options: [] };
  return { ...q, options: shuffle(q.options) };
}
export function uniquePrompts(questions: Question[]): Question[] {
  const seen = new Set<string>();
  return questions.filter(q => {
    const prompt = q.question.replace(/\s+/g, ' ').trim().toLowerCase();
    if (seen.has(prompt)) return false; seen.add(prompt); return true;
  });
}
