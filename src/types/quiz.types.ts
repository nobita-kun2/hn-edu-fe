export type QuizSkillType = "GRAMMAR" | "VOCABULARY" | "READING";

export interface QuizChoice {
  id: number;
  choiceText: string;
  isCorrect: boolean;
}

export interface QuizQuestion {
  id: number;
  questionText: string;
  explanation?: string | null;
  orderIndex: number;
  choices: QuizChoice[];
}

export interface Quiz {
  id: number;
  scheduleId?: number | null;
  lessonNumber?: number | null;
  sessionDate?: string | null;
  classId?: number;
  courseId?: number;
  title: string;
  skillType: QuizSkillType;
  createdBy: number;
  dueDate?: string;
  timeLimitMinutes?: number;
  createdAt: string;
  questions: QuizQuestion[];
  /** Only populated when the caller is a STUDENT viewing GET /quizzes/get-list-class-quiz?classId={classId}; null otherwise. */
  submitted?: boolean;
  submittedAt?: string;
  score?: number;
}

export interface QuizChoicePayload {
  choiceText: string;
  isCorrect: boolean;
}

export interface QuizQuestionPayload {
  questionText: string;
  explanation?: string | null;
  choices: QuizChoicePayload[];
}

export interface QuizPayload {
  title: string;
  skillType: QuizSkillType;
  dueDate?: string;
  timeLimitMinutes?: number;
  questions: QuizQuestionPayload[];
}

export interface QuizAnswerPayload {
  questionId: number;
  selectedChoiceId?: number;
}

export interface QuizAnswerResult {
  questionId: number;
  questionText: string;
  explanation?: string | null;
  selectedChoiceId?: number;
  selectedChoiceText?: string;
  correctChoiceId: number;
  correctChoiceText: string;
  isCorrect: boolean;
}

export interface QuizSubmission {
  id: number;
  quizId: number;
  studentUserId: number;
  studentName: string;
  submittedAt: string;
  score: number;
  totalCorrect: number;
  totalQuestions: number;
  answers: QuizAnswerResult[];
}

export interface QuestionStat {
  questionId: number;
  questionText: string;
  explanation?: string | null;
  totalSubmissions: number;
  totalCorrect: number;
  correctPercentage: number;
}
