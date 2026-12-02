export type QuestionType =
  | 'SINGLE'
  | 'MULTI'
  | 'ASSERTION_REASON'
  | 'TRUE_FALSE'
  | 'NUMERICAL'
  | 'MATCH';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type QuestionStatus = 'DRAFT' | 'UNDER_REVIEW' | 'PUBLISHED';

export interface Option {
  key: string;
  text: string;
}

export interface Question {
  id: string;
  type: QuestionType;
  subjectId: string;
  subjectName: string;
  difficulty: Difficulty;
  question: string;
  options: Option[];
  correctAnswer?: string; // For SINGLE, AR, TF, MATCH
  correctAnswers?: string[]; // For MULTI
  correctValue?: number | string; // For NUMERICAL
  explanation: string;
  status?: QuestionStatus;
  author?: string;
  reviewedBy?: string;
  mediaUrl?: string; // Image or diagram URL
  mediaCaption?: string; // Caption for diagram/structure
  structureType?: 
    | 'BETA_LACTAM' 
    | 'BENZODIAZEPINE' 
    | 'PHENOTHIAZINE' 
    | 'STEROID' 
    | 'INDOLE' 
    | 'PURINE' 
    | 'PYRIDINE' 
    | 'SALICYLIC_ACID'
    | 'CUSTOM_SVG';
  structureSvg?: string; // Optional custom SVG string
  institution?: string;
  ownerId?: string;
  validationErrors?: string[];
  numericalTolerance?: number;
}

export interface SubjectInfo {
  id: string;
  name: string;
  code: string;
  description: string;
  iconName: string;
  color: string;
  questionCount?: number;
}

export interface UserAnswer {
  questionId: string;
  selectedOption?: string;
  selectedOptions?: string[];
  numericalAnswer?: string;
  isCorrect?: boolean;
  timeSpentSeconds: number;
  markedForReview?: boolean;
  visited?: boolean;
  submitted?: boolean;
}

export interface TestSession {
  id: string;
  title: string;
  mode: 'practice' | 'exam';
  subjectId?: string;
  totalQuestions: number;
  durationMinutes: number;
  startedAt: string;
  completedAt?: string;
  answers: Record<string, UserAnswer>;
  score?: number;
  maxScore?: number;
  accuracy?: number;
  questions?: Question[];
  candidate?: Pick<AdminUser, 'id' | 'name' | 'institution' | 'studentType'>;
  durationSeconds?: number;
  assignmentId?: string;
}

export interface UserStats {
  testsCompleted: number;
  questionsAttempted: number;
  correctAnswers: number;
  totalTimeSpentSeconds: number;
  currentStreakDays: number;
  lastActiveDate: string;
  subjectAccuracy: Record<string, { correct: number; total: number }>;
  bookmarkedQuestionIds: string[];
  mistakeQuestionIds: string[];
}

// ── Role-Based Access Control (RBAC Hierarchy: Super Admin > Educator > Institution > Student) ──
export type SystemRole =
  | 'SUPER_ADMIN'
  | 'EDUCATOR' // Full Academic Control: Authors, Reviews, Publishes & Assigns Questions
  | 'INSTITUTION_ADMIN' // Controls Students & Batches only (No Question Manipulation)
  | 'STUDENT' // Learner taking tests and tracking progress
  | 'CONTENT_AUTHOR' // Legacy backward-compatibility alias for EDUCATOR
  | 'REVIEWER'; // Legacy backward-compatibility alias for EDUCATOR

export type PermissionKey =
  | 'practice:take'
  | 'analytics:view'
  | 'questions:create'
  | 'questions:edit'
  | 'questions:review'
  | 'questions:publish'
  | 'questions:delete'
  | 'batches:manage'
  | 'tests:assign'
  | 'users:read'
  | 'users:manage'
  | 'roles:assign'
  | 'audit:read'
  | 'institution:manage';

export interface RoleDefinition {
  name: SystemRole;
  label: string;
  description: string;
  badgeColor: string;
  permissions: PermissionKey[];
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: SystemRole;
  studentType?: 'INDIVIDUAL' | 'INSTITUTION'; // Supports both individual self-study and college/batch students
  institution: string;
  status: 'ACTIVE' | 'SUSPENDED';
  batchId?: string;
  batchName?: string;
  createdAt: string;
  lastActive: string;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  actorRole: SystemRole;
  action: string;
  target: string;
  timestamp: string;
  type: 'ROLE_ASSIGNMENT' | 'QUESTION_PUBLISH' | 'BATCH_MANAGE' | 'USER_STATUS' | 'QUESTION_CREATE';
}

export interface BatchAssignment {
  id: string;
  batchId: string;
  testTitle: string;
  subjectId: string;
  totalQuestions: number;
  dueDate: string;
  assignedBy: string;
  assignedAt: string;
  submissionCount: number;
  institution?: string;
  questionIds?: string[];
  durationMinutes?: number;
  questions?: Question[];
}

export interface Institution {
  id: string;
  name: string;
  code: string;
  batches: {
    id: string;
    name: string;
    studentCount: number;
    testsAssigned: number;
  }[];
}

export interface StudyBatch {
  id: string;
  name: string;
  institution: string;
  enrollmentCode: string;
}

export interface ActiveAttempt {
  id: string;
  title: string;
  mode: 'practice' | 'exam';
  subjectId?: string;
  questions: Question[];
  answers: Record<string, UserAnswer>;
  startedAt: string;
  deadline?: string;
  durationMinutes: number;
  assignmentId?: string;
  currentIndex: number;
  candidate?: TestSession['candidate'];
  configKey?: string;
}
