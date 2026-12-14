export interface QuestionOption {
  letter: string;
  text: string;
  images?: string[];
}

export interface Question {
  id: string;
  number: number;
  disciplineId: string;
  discipline: string;
  bloco: 'Bloco I' | 'Bloco II' | 'Bloco III';
  topic: string;
  banca: string;
  year: number | null;
  type: 'certo_errado' | 'multipla_escolha';
  baseText?: string;
  baseImages?: string[];
  statement: string;
  options?: QuestionOption[];
  answer: string; // 'CERTO' | 'ERRADO' | 'A' | 'B' | 'C' | 'D' | 'E'
  comment?: string;
  images?: string[];
  page: number;
  sharedFrom?: string;
}

export interface MateriaDeck {
  id: string;
  title: string;
  subtitle: string;
  description?: string;
  questions: Question[];
}

export interface TopicSummary {
  name: string;
  count: number;
}

export interface DisciplineSummary {
  id: string;
  name: string;
  bloco: 'Bloco I' | 'Bloco II' | 'Bloco III';
  total: number;
  certoErrado: number;
  multiplaEscolha: number;
  topics: TopicSummary[];
}

export interface AnswerRecord {
  selected: string;
  isCorrect: boolean;
  timestamp: number;
  attempts: number;
}

export type FontSize = 'sm' | 'md' | 'lg';
export type ActiveTab = 'disciplines' | 'solver' | 'revisions' | 'simulado' | 'stats' | 'raiox';

export type StatusFilter = 'all' | 'unanswered' | 'wrong' | 'correct' | 'bookmarked';
export type TypeFilter = 'all' | 'certo_errado' | 'multipla_escolha';

export interface FilterState {
  bloco: string;
  disciplineId: string;
  topic: string;
  type: TypeFilter;
  status: StatusFilter;
  year: string;
  search: string;
  shuffled: boolean;
}

export interface ErrorHistoryEntry {
  firstWrongAt: number;
  lastWrongAt: number;
  wrongCount: number;
  lastWrongSelected: string;
  wrongSelections: string[];
  masteredAfterError?: boolean;
  masteredAt?: number;
}

export interface StudyStoreData {
  answers: Record<string, AnswerRecord>;
  errorHistory: Record<string, ErrorHistoryEntry>;
  revisionReviewed: Record<string, number>; // questionId -> last reviewed timestamp
  revisionNotes: Record<string, string>; // topicKey or questionId -> user custom summary note
  bookmarks: string[];
  notes: Record<string, string>;
  dailyLog: Record<string, number>; // YYYY-MM-DD -> count
  darkMode: boolean;
  fontSize: FontSize;
}
