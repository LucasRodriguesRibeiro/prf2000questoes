import { useState, useEffect, useMemo } from 'react';
import {
  SlidersHorizontal,
  Shuffle,
  Bookmark,
  StickyNote,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  XCircle,
  RotateCcw,
  FileText,
  ZoomIn,
  Scissors,
  X,
  Search,
  Hash,
  ArrowLeft,
} from 'lucide-react';
import type {
  Question,
  DisciplineSummary,
  AnswerRecord,
  FilterState,
  FontSize,
} from '../types';
import { QuestionSummaryCard } from './QuestionSummaryCard';

interface QuestionSolverProps {
  questions: Question[];
  disciplines: DisciplineSummary[];
  filters: FilterState;
  onChangeFilters: (next: FilterState) => void;
  answers: Record<string, AnswerRecord>;
  bookmarks: Set<string>;
  notes: Record<string, string>;
  fontSize: FontSize;
  onSetFontSize: (size: FontSize) => void;
  onAnswer: (questionId: string, selected: string, isCorrect: boolean) => void;
  onClearAnswer: (questionId: string) => void;
  onClearAnswers: (questionIds: string[]) => void;
  onToggleBookmark: (questionId: string) => void;
  onSaveNote: (questionId: string, text: string) => void;
  onZoomImage: (src: string) => void;
  deckTitle?: string;
  deckSubtitle?: string;
  onBackFromDeck?: () => void;
}

const FONT_SIZE_CLASSES: Record<FontSize, string> = {
  sm: 'text-[13.5px] leading-relaxed',
  md: 'text-[15px] leading-[1.68]',
  lg: 'text-[17px] leading-[1.72]',
};

function seededShuffle<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = seed;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function renderParagraphs(text: string) {
  return text.split('\n\n').map((para, idx) => {
    const isTableRow = para.includes('   ') && para.length < 120;
    if (isTableRow) {
      return (
        <p
          key={idx}
          className="overflow-x-auto whitespace-pre rounded-lg bg-neutral-100 px-3 py-1.5 font-mono text-xs text-neutral-900 dark:bg-neutral-900 dark:text-neutral-200"
        >
          {para}
        </p>
      );
    }
    return (
      <p key={idx} className="whitespace-pre-line">
        {para}
      </p>
    );
  });
}

export function QuestionSolver({
  questions,
  disciplines,
  filters,
  onChangeFilters,
  answers,
  bookmarks,
  notes,
  fontSize,
  onSetFontSize,
  onAnswer,
  onClearAnswer,
  onClearAnswers,
  onToggleBookmark,
  onSaveNote,
  onZoomImage,
  deckTitle,
  deckSubtitle,
  onBackFromDeck,
}: QuestionSolverProps) {
  const [shuffleSeed, setShuffleSeed] = useState(42);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [struckOptions, setStruckOptions] = useState<Set<string>>(new Set());
  const [showBaseText, setShowBaseText] = useState(true);
  const [showNotes, setShowNotes] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showJumpModal, setShowJumpModal] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);
  const [jumpInput, setJumpInput] = useState('');

  const [statusSnapshot, setStatusSnapshot] = useState<Record<string, AnswerRecord>>(answers);
  const filterKey = `${deckTitle || 'prf'}|${filters.bloco}|${filters.disciplineId}|${filters.topic}|${filters.type}|${filters.status}|${filters.year}|${filters.search}|${filters.shuffled}|${shuffleSeed}`;

  useEffect(() => {
    setStatusSnapshot(answers);
    setCurrentIndex(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey]);

  const availableYears = useMemo(() => {
    const s = new Set<number>();
    for (const q of questions) {
      if (q.year) s.add(q.year);
    }
    return [...s].sort((a, b) => b - a);
  }, [questions]);

  const deckTopics = useMemo(() => {
    if (!deckTitle) return [];
    const counts = new Map<string, number>();
    for (const q of questions) {
      counts.set(q.topic, (counts.get(q.topic) || 0) + 1);
    }
    return [...counts.entries()].map(([name, count]) => ({ name, count }));
  }, [deckTitle, questions]);

  const filteredQuestions = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    const list = questions.filter((q) => {
      if (filters.bloco !== 'all' && q.bloco !== filters.bloco) return false;
      if (filters.disciplineId !== 'all' && q.disciplineId !== filters.disciplineId) return false;
      if (filters.topic !== 'all' && q.topic !== filters.topic) return false;
      if (filters.type !== 'all' && q.type !== filters.type) return false;
      if (filters.year !== 'all' && String(q.year) !== filters.year) return false;

      if (filters.status !== 'all') {
        const rec = statusSnapshot[q.id];
        if (filters.status === 'unanswered' && rec) return false;
        if (filters.status === 'wrong' && (!rec || rec.isCorrect)) return false;
        if (filters.status === 'correct' && (!rec || !rec.isCorrect)) return false;
        if (filters.status === 'bookmarked' && !bookmarks.has(q.id)) return false;
      }

      if (query) {
        const haystack = `${q.statement} ${q.baseText || ''} ${q.topic} ${q.discipline} ${(q.options || []).map((o) => o.text).join(' ')}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    return filters.shuffled ? seededShuffle(list, shuffleSeed) : list;
  }, [questions, filters, statusSnapshot, bookmarks, shuffleSeed]);

  const safeIndex = Math.min(currentIndex, Math.max(0, filteredQuestions.length - 1));
  const currentQuestion = filteredQuestions[safeIndex] || null;
  const currentRecord = currentQuestion ? answers[currentQuestion.id] : undefined;

  const answeredInScopeIds = useMemo(() => {
    const scope = deckTitle ? questions : filteredQuestions;
    return scope.filter((q) => Boolean(answers[q.id])).map((q) => q.id);
  }, [deckTitle, questions, filteredQuestions, answers]);

  const handleConfirmClearScope = () => {
    if (!answeredInScopeIds.length) {
      setShowClearModal(false);
      return;
    }
    const clearedSet = new Set(answeredInScopeIds);
    onClearAnswers(answeredInScopeIds);
    if (currentQuestion && clearedSet.has(currentQuestion.id)) {
      setSelectedChoice(null);
    }
    setStatusSnapshot((prev) => {
      const next = { ...prev };
      for (const id of answeredInScopeIds) {
        delete next[id];
      }
      return next;
    });
    setShowClearModal(false);
  };

  useEffect(() => {
    if (!currentQuestion) return;
    setSelectedChoice(answers[currentQuestion.id]?.selected || null);
    setStruckOptions(new Set());
    setNoteDraft(notes[currentQuestion.id] || '');
    setShowNotes(false);
    setShowBaseText((currentQuestion.baseText?.length || 0) < 1200 || window.innerWidth >= 768);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion?.id]);

  const handleConfirm = () => {
    if (!currentQuestion || !selectedChoice) return;
    const isCorrect = selectedChoice === currentQuestion.answer;
    onAnswer(currentQuestion.id, selectedChoice, isCorrect);
  };

  const handleRetry = () => {
    if (!currentQuestion) return;
    onClearAnswer(currentQuestion.id);
    setSelectedChoice(null);
  };

  const handlePrev = () => {
    if (safeIndex > 0) {
      setCurrentIndex(safeIndex - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNext = () => {
    if (safeIndex < filteredQuestions.length - 1) {
      setCurrentIndex(safeIndex + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showFilterModal || showJumpModal || showClearModal) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!currentQuestion) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'Enter') {
        if (!currentRecord && selectedChoice) {
          e.preventDefault();
          handleConfirm();
        } else if (currentRecord) {
          e.preventDefault();
          handleNext();
        }
      } else if (!currentRecord) {
        const k = e.key.toUpperCase();
        if (currentQuestion.type === 'certo_errado') {
          if (k === 'C') setSelectedChoice('CERTO');
          if (k === 'E') setSelectedChoice('ERRADO');
        } else if (currentQuestion.options?.some((o) => o.letter === k)) {
          setSelectedChoice(k);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion, currentRecord, selectedChoice, safeIndex, filteredQuestions.length, showFilterModal, showJumpModal, showClearModal]);

  const toggleStrike = (letter: string) => {
    setStruckOptions((prev) => {
      const next = new Set(prev);
      if (next.has(letter)) next.delete(letter);
      else next.add(letter);
      return next;
    });
  };

  const activeFilterCount = [
    filters.bloco !== 'all',
    filters.disciplineId !== 'all',
    filters.topic !== 'all',
    filters.type !== 'all',
    filters.status !== 'all',
    filters.year !== 'all',
    filters.search.trim() !== '',
  ].filter(Boolean).length;

  const selectedDisciplineObj = disciplines.find((d) => d.id === filters.disciplineId);

  const clearAllFilters = () => {
    onChangeFilters({
      bloco: 'all',
      disciplineId: 'all',
      topic: 'all',
      type: 'all',
      status: 'all',
      year: 'all',
      search: '',
      shuffled: false,
    });
  };

  const cycleFontSize = () => {
    const order: FontSize[] = ['sm', 'md', 'lg'];
    const next = order[(order.indexOf(fontSize) + 1) % order.length];
    onSetFontSize(next);
  };

  const handleToggleShuffle = () => {
    if (!filters.shuffled) {
      setShuffleSeed(Math.floor(Math.random() * 100000));
    }
    onChangeFilters({ ...filters, shuffled: !filters.shuffled });
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseInt(jumpInput, 10);
    if (!isNaN(n) && n >= 1 && n <= filteredQuestions.length) {
      setCurrentIndex(n - 1);
      setShowJumpModal(false);
      setJumpInput('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl pb-24 md:pb-10">
      {/* Deck Context Header (for Matérias PDF decks) */}
      {deckTitle && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white px-3.5 py-3 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
          <div className="flex min-w-0 items-center gap-2.5">
            {onBackFromDeck && (
              <button
                type="button"
                onClick={onBackFromDeck}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs font-bold text-black transition hover:border-black active:scale-95 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:border-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar
              </button>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold text-black sm:text-base dark:text-white">
                {deckTitle}
              </h1>
              {deckSubtitle && (
                <p className="truncate text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  {deckSubtitle}
                </p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {answeredInScopeIds.length > 0 && (
              <button
                type="button"
                onClick={() => setShowClearModal(true)}
                className="inline-flex items-center gap-1 rounded-xl border border-neutral-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-neutral-700 transition hover:border-rose-600 hover:bg-rose-50 hover:text-rose-700 active:scale-95 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-rose-500 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                title={`Limpar ${answeredInScopeIds.length} respostas deste caderno`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Limpar respostas</span>
              </button>
            )}
            <span className="rounded-lg bg-black px-2.5 py-1 text-[11px] font-bold text-white dark:bg-white dark:text-black">
              {questions.length} questões
            </span>
          </div>
        </div>
      )}

      {/* Top Toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white px-3 py-2.5 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilterModal(true)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              activeFilterCount > 0
                ? 'bg-black text-white dark:bg-white dark:text-black'
                : 'bg-neutral-100 text-neutral-800 hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filtros
            {activeFilterCount > 0 && (
              <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-extrabold text-black dark:bg-black dark:text-white">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleShuffle}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
              filters.shuffled
                ? 'bg-black text-white dark:bg-white dark:text-black'
                : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-300'
            }`}
            title="Embaralhar ordem das questões"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Embaralhar</span>
          </button>

          <button
            type="button"
            onClick={cycleFontSize}
            className="inline-flex items-center rounded-xl bg-neutral-100 px-2.5 py-1.5 text-xs font-bold text-neutral-700 transition hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-300"
            title="Alternar tamanho da fonte"
          >
            {fontSize === 'sm' ? 'A-' : fontSize === 'md' ? 'A' : 'A+'}
          </button>

          {!deckTitle && answeredInScopeIds.length > 0 && (
            <button
              type="button"
              onClick={() => setShowClearModal(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-bold text-neutral-700 transition hover:border-rose-600 hover:bg-rose-50 hover:text-rose-700 active:scale-95 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-rose-500 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
              title={`Limpar ${answeredInScopeIds.length} respostas desta seleção`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Limpar respostas</span>
            </button>
          )}
        </div>

        {filteredQuestions.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setJumpInput(String(safeIndex + 1));
              setShowJumpModal(true);
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-neutral-100 px-2.5 py-1.5 text-xs font-bold text-neutral-800 transition hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-200"
            title="Ir para questão específica"
          >
            <Hash className="h-3.5 w-3.5 text-neutral-400" />
            <span>
              {safeIndex + 1} / {filteredQuestions.length}
            </span>
          </button>
        )}
      </div>

      {/* Active Filter Chips */}
      {activeFilterCount > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {filters.bloco !== 'all' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-neutral-200 px-2.5 py-1 text-[11px] font-semibold text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100">
              {filters.bloco}
              <button
                type="button"
                onClick={() => onChangeFilters({ ...filters, bloco: 'all' })}
                aria-label="Remover filtro de bloco"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {selectedDisciplineObj && (
            <span className="inline-flex items-center gap-1 rounded-full bg-black px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-white dark:text-black">
              {selectedDisciplineObj.name}
              <button
                type="button"
                onClick={() =>
                  onChangeFilters({ ...filters, disciplineId: 'all', topic: 'all' })
                }
                aria-label="Remover filtro de disciplina"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {filters.topic !== 'all' && (
            <span className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100">
              <span className="max-w-[210px] truncate">{filters.topic}</span>
              <button
                type="button"
                onClick={() => onChangeFilters({ ...filters, topic: 'all' })}
                aria-label="Remover filtro de tópico"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {filters.status !== 'all' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-neutral-200 px-2.5 py-1 text-[11px] font-semibold text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100">
              {
                {
                  unanswered: 'Não resolvidas',
                  wrong: 'Caderno de Erros',
                  correct: 'Acertadas',
                  bookmarked: 'Favoritas',
                }[filters.status]
              }
              <button
                type="button"
                onClick={() => onChangeFilters({ ...filters, status: 'all' })}
                aria-label="Remover filtro de status"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {filters.type !== 'all' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-neutral-200 px-2.5 py-1 text-[11px] font-semibold text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100">
              {filters.type === 'certo_errado' ? 'Certo / Errado' : 'Múltipla Escolha'}
              <button
                type="button"
                onClick={() => onChangeFilters({ ...filters, type: 'all' })}
                aria-label="Remover filtro de tipo"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {filters.year !== 'all' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-neutral-200 px-2.5 py-1 text-[11px] font-semibold text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100">
              Ano: {filters.year}
              <button
                type="button"
                onClick={() => onChangeFilters({ ...filters, year: 'all' })}
                aria-label="Remover filtro de ano"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {filters.search.trim() !== '' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-neutral-200 px-2.5 py-1 text-[11px] font-semibold text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100">
              "{filters.search.trim()}"
              <button
                type="button"
                onClick={() => onChangeFilters({ ...filters, search: '' })}
                aria-label="Remover busca"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-[11px] font-semibold text-neutral-500 underline hover:text-black dark:text-neutral-400 dark:hover:text-white"
          >
            Limpar tudo
          </button>
        </div>
      )}

      {/* Empty State */}
      {!currentQuestion ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center dark:border-neutral-700 dark:bg-neutral-950">
          <p className="text-base font-bold text-black dark:text-white">
            Nenhuma questão encontrada com esses filtros.
          </p>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Experimente limpar alguns filtros para voltar a estudar.
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2.5 text-xs font-bold text-white dark:bg-white dark:text-black"
          >
            Limpar todos os filtros
          </button>
        </div>
      ) : (
        <article className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
          {/* Question Card Header */}
          <div className="border-b border-neutral-100 bg-neutral-50 px-4 py-3 sm:px-5 dark:border-neutral-800 dark:bg-neutral-900/60">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-lg bg-black px-2 py-0.5 text-[11px] font-extrabold text-white dark:bg-white dark:text-black">
                  Q{currentQuestion.number}
                </span>
                <span className="rounded-lg border border-neutral-300 bg-white px-2 py-0.5 text-[11px] font-bold text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100">
                  {currentQuestion.discipline}
                </span>
                <span className="rounded-lg bg-neutral-200/80 px-2 py-0.5 text-[11px] font-semibold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                  {currentQuestion.banca}
                  {currentQuestion.year ? ` • ${currentQuestion.year}` : ''}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onToggleBookmark(currentQuestion.id)}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                    bookmarks.has(currentQuestion.id)
                      ? 'bg-black text-white dark:bg-white dark:text-black'
                      : 'text-neutral-400 hover:bg-neutral-200/70 hover:text-black dark:hover:bg-neutral-800 dark:hover:text-white'
                  }`}
                  title="Favoritar questão"
                  aria-label="Favoritar questão"
                >
                  <Bookmark
                    className={`h-4 w-4 ${bookmarks.has(currentQuestion.id) ? 'fill-current' : ''}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setShowNotes((v) => !v)}
                  className={`relative flex h-8 w-8 items-center justify-center rounded-lg transition ${
                    showNotes || notes[currentQuestion.id]
                      ? 'bg-black text-white dark:bg-white dark:text-black'
                      : 'text-neutral-400 hover:bg-neutral-200/70 hover:text-black dark:hover:bg-neutral-800 dark:hover:text-white'
                  }`}
                  title="Anotação pessoal"
                  aria-label="Anotação pessoal"
                >
                  <StickyNote className="h-4 w-4" />
                  {notes[currentQuestion.id] && (
                    <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-neutral-400 ring-1 ring-white dark:ring-black" />
                  )}
                </button>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-neutral-500 dark:text-neutral-400">
              <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                {deckTitle ? 'Tema:' : `Edital (${currentQuestion.bloco}):`}
              </span>
              <span className="font-semibold text-black dark:text-white">
                {currentQuestion.topic}
              </span>
            </div>
          </div>

          {/* Question Body */}
          <div className="space-y-4 p-4 sm:p-6">
            {/* Shared Base Text (Texto de Apoio) */}
            {(currentQuestion.baseText || currentQuestion.baseImages?.length) && (
              <div className="overflow-hidden rounded-xl border border-neutral-300 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900/70">
                <button
                  type="button"
                  onClick={() => setShowBaseText((v) => !v)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left"
                >
                  <span className="flex items-center gap-2 text-xs font-bold text-black dark:text-white">
                    <FileText className="h-4 w-4" />
                    Texto de Apoio Associado
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                    {showBaseText ? 'Recolher' : 'Ler texto'}
                    {showBaseText ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </span>
                </button>
                {showBaseText && (
                  <div
                    className={`space-y-2.5 border-t border-neutral-200 px-3.5 py-3 text-neutral-800 dark:border-neutral-800 dark:text-neutral-200 ${FONT_SIZE_CLASSES[fontSize]}`}
                  >
                    {currentQuestion.baseImages?.map((src) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => onZoomImage(src)}
                        className="group relative mx-auto block overflow-hidden rounded-xl border border-neutral-200 bg-white p-2 shadow-xs"
                      >
                        <img
                          src={src}
                          alt="Imagem de apoio da questão"
                          className="mx-auto max-h-64 w-auto object-contain"
                          loading="lazy"
                        />
                        <span className="mt-1 flex items-center justify-center gap-1 text-[11px] font-medium text-neutral-500">
                          <ZoomIn className="h-3 w-3" /> Toque para ampliar
                        </span>
                      </button>
                    ))}
                    {currentQuestion.baseText && renderParagraphs(currentQuestion.baseText)}
                  </div>
                )}
              </div>
            )}

            {/* Direct Question Images */}
            {currentQuestion.images && currentQuestion.images.length > 0 && (
              <div className="flex flex-wrap justify-center gap-3">
                {currentQuestion.images.map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => onZoomImage(src)}
                    className="group relative overflow-hidden rounded-xl border border-neutral-200 bg-white p-2.5 shadow-xs transition hover:border-black dark:border-neutral-700"
                  >
                    <img
                      src={src}
                      alt="Figura da questão"
                      className="mx-auto max-h-72 w-auto object-contain"
                    />
                    <span className="mt-1.5 flex items-center justify-center gap-1 text-[11px] font-medium text-neutral-500 group-hover:text-black">
                      <ZoomIn className="h-3.5 w-3.5" /> Toque para ampliar
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Statement */}
            <div
              className={`space-y-3 font-normal text-neutral-900 dark:text-neutral-100 ${FONT_SIZE_CLASSES[fontSize]}`}
            >
              {renderParagraphs(currentQuestion.statement)}
            </div>

            {/* Answer Choices */}
            <div className="pt-2">
              {currentQuestion.type === 'certo_errado' ? (
                <div className="grid grid-cols-2 gap-3">
                  {(['CERTO', 'ERRADO'] as const).map((choice) => {
                    const isSelected = selectedChoice === choice;
                    const isCorrectOpt = currentQuestion.answer === choice;
                    const revealed = Boolean(currentRecord);

                    let btnStyle =
                      'border-neutral-200 bg-white text-neutral-900 hover:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:border-white';

                    if (revealed) {
                      if (isCorrectOpt) {
                        btnStyle =
                          'border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-500/20 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200';
                      } else if (isSelected && !isCorrectOpt) {
                        btnStyle =
                          'border-rose-600 bg-rose-50 text-rose-950 ring-2 ring-rose-500/20 dark:border-rose-500 dark:bg-rose-950/50 dark:text-rose-200';
                      } else {
                        btnStyle =
                          'border-neutral-200 bg-neutral-50 text-neutral-400 opacity-60 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-600';
                      }
                    } else if (isSelected) {
                      btnStyle =
                        'border-black bg-black text-white shadow-sm dark:border-white dark:bg-white dark:text-black';
                    }

                    return (
                      <button
                        key={choice}
                        type="button"
                        disabled={revealed}
                        onClick={() => setSelectedChoice(choice)}
                        className={`flex min-h-[56px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-sm font-extrabold tracking-wide transition active:scale-[0.98] ${btnStyle}`}
                      >
                        {revealed && isCorrectOpt && (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        )}
                        {revealed && isSelected && !isCorrectOpt && (
                          <XCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                        )}
                        {choice}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {currentQuestion.options?.map((opt) => {
                    const isSelected = selectedChoice === opt.letter;
                    const isCorrectOpt = currentQuestion.answer === opt.letter;
                    const revealed = Boolean(currentRecord);
                    const isStruck = struckOptions.has(opt.letter);

                    let cardStyle =
                      'border-neutral-200 bg-white hover:border-black dark:border-neutral-800 dark:bg-neutral-900/70 dark:hover:border-white';

                    if (revealed) {
                      if (isCorrectOpt) {
                        cardStyle =
                          'border-emerald-600 bg-emerald-50/90 ring-2 ring-emerald-500/20 dark:border-emerald-500 dark:bg-emerald-950/40';
                      } else if (isSelected && !isCorrectOpt) {
                        cardStyle =
                          'border-rose-600 bg-rose-50/90 ring-2 ring-rose-500/20 dark:border-rose-500 dark:bg-rose-950/40';
                      } else {
                        cardStyle =
                          'border-neutral-200/70 bg-neutral-50/60 opacity-60 dark:border-neutral-800 dark:bg-neutral-950/50';
                      }
                    } else if (isSelected) {
                      cardStyle =
                        'border-black bg-neutral-100 ring-2 ring-black/10 dark:border-white dark:bg-neutral-800/90';
                    }

                    return (
                      <div
                        key={opt.letter}
                        className={`flex items-stretch overflow-hidden rounded-xl border-2 transition ${cardStyle}`}
                      >
                        <button
                          type="button"
                          disabled={revealed}
                          onClick={() => setSelectedChoice(opt.letter)}
                          className="flex min-w-0 flex-1 items-start gap-3 p-3 text-left sm:p-3.5"
                        >
                          <span
                            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold transition ${
                              revealed && isCorrectOpt
                                ? 'bg-emerald-600 text-white'
                                : revealed && isSelected && !isCorrectOpt
                                  ? 'bg-rose-600 text-white'
                                  : isSelected
                                    ? 'bg-black text-white dark:bg-white dark:text-black'
                                    : 'bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200'
                            }`}
                          >
                            {opt.letter}
                          </span>
                          <div className="min-w-0 flex-1 space-y-2">
                            {opt.text && (
                              <span
                                className={`block text-neutral-900 dark:text-neutral-100 ${FONT_SIZE_CLASSES[fontSize]} ${
                                  isStruck && !revealed ? 'text-neutral-400 line-through dark:text-neutral-500' : ''
                                }`}
                              >
                                {opt.text}
                              </span>
                            )}
                            {opt.images?.map((src) => (
                              <img
                                key={src}
                                src={src}
                                alt={`Alternativa ${opt.letter}`}
                                className="max-h-24 rounded border border-neutral-200 bg-white p-1"
                              />
                            ))}
                          </div>
                        </button>

                        {!revealed && (
                          <button
                            type="button"
                            onClick={() => toggleStrike(opt.letter)}
                            className={`flex w-10 shrink-0 items-center justify-center border-l border-neutral-200/80 transition dark:border-neutral-800 ${
                              isStruck
                                ? 'bg-neutral-200 text-black dark:bg-neutral-700 dark:text-white'
                                : 'text-neutral-400 hover:bg-neutral-100 hover:text-black dark:hover:bg-neutral-800'
                            }`}
                            title={isStruck ? 'Desfazer risco' : 'Riscar alternativa'}
                            aria-label={`Riscar alternativa ${opt.letter}`}
                          >
                            <Scissors className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Instant Feedback Banner + Automatic Question Summary */}
            {currentRecord && (
              <div className="space-y-3">
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                    currentRecord.isCorrect
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                      : 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {currentRecord.isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <XCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                    )}
                    <div>
                      <p className="text-sm font-extrabold">
                        {currentRecord.isCorrect ? 'Parabéns! Resposta correta.' : 'Resposta incorreta.'}
                      </p>
                      <p className="text-xs opacity-90">
                        Gabarito oficial: <strong>{currentQuestion.answer}</strong>
                        {!currentRecord.isCorrect && (
                          <> • Você marcou: <strong>{currentRecord.selected}</strong></>
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/90 px-2.5 py-1.5 text-xs font-bold text-black shadow-xs transition hover:bg-white dark:bg-neutral-900 dark:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Refazer
                  </button>
                </div>

                <QuestionSummaryCard question={currentQuestion} fontSize={fontSize} />
              </div>
            )}

            {/* Personal Note Box */}
            {showNotes && (
              <div className="rounded-xl border border-neutral-300 bg-neutral-50 p-3.5 dark:border-neutral-800 dark:bg-neutral-900">
                <label className="mb-1.5 block text-xs font-bold text-black dark:text-white">
                  Sua anotação pessoal nesta questão
                </label>
                <textarea
                  value={noteDraft}
                  onChange={(e) => {
                    setNoteDraft(e.target.value);
                    onSaveNote(currentQuestion.id, e.target.value);
                  }}
                  rows={3}
                  placeholder="Anote a súmula, artigo de lei, pegadinha da banca ou bizu para revisão..."
                  className="w-full rounded-lg border border-neutral-300 bg-white p-2.5 text-sm text-black outline-none focus:border-black dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:focus:border-white"
                />
              </div>
            )}
          </div>
        </article>
      )}

      {/* Sticky Thumb-Friendly Action Footer */}
      {currentQuestion && (
        <div className="fixed inset-x-0 bottom-[62px] z-30 border-t border-neutral-200 bg-white/95 px-3 py-2.5 backdrop-blur-md md:static md:mt-4 md:rounded-2xl md:border md:bg-white md:px-4 md:py-3 md:shadow-xs dark:border-neutral-800 dark:bg-neutral-950/95">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={handlePrev}
              disabled={safeIndex === 0}
              className="inline-flex h-11 items-center justify-center gap-1 rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-bold text-black transition hover:border-black disabled:opacity-35 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </button>

            {!currentRecord ? (
              <button
                type="button"
                onClick={handleConfirm}
                disabled={!selectedChoice}
                className="h-11 flex-1 rounded-xl bg-black px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-neutral-800 active:scale-[0.98] disabled:bg-neutral-200 disabled:text-neutral-400 dark:bg-white dark:text-black dark:hover:bg-neutral-200 dark:disabled:bg-neutral-800 dark:disabled:text-neutral-600"
              >
                Responder
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                disabled={safeIndex >= filteredQuestions.length - 1}
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-black px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-neutral-800 active:scale-[0.98] disabled:opacity-40 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
              >
                Próxima questão
                <ChevronRight className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              disabled={safeIndex >= filteredQuestions.length - 1}
              className="inline-flex h-11 items-center justify-center gap-1 rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-bold text-black transition hover:border-black disabled:opacity-35 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            >
              Próxima
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Filter Drawer / Modal */}
      {showFilterModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setShowFilterModal(false)}
        >
          <div
            className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-neutral-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-neutral-800 dark:bg-neutral-950"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-neutral-100 pb-3 dark:border-neutral-800">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-black dark:text-white">
                <SlidersHorizontal className="h-4 w-4" />
                Filtrar Questões
              </h3>
              <button
                type="button"
                onClick={() => setShowFilterModal(false)}
                className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-black dark:hover:bg-neutral-800 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-neutral-600 dark:text-neutral-300">
                  Buscar no enunciado ou texto
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="text"
                    value={filters.search}
                    onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
                    placeholder="Palavra-chave (ex: flagrante, crase, CTB)..."
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 pl-9 pr-3 text-sm text-black outline-none focus:border-black focus:bg-white dark:border-neutral-800 dark:bg-neutral-900 dark:text-white dark:focus:border-white"
                  />
                </div>
              </div>

              {deckTitle && deckTopics.length > 1 && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-neutral-600 dark:text-neutral-300">
                    Assunto ({deckTopics.length})
                  </label>
                  <select
                    value={filters.topic}
                    onChange={(e) => onChangeFilters({ ...filters, topic: e.target.value })}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
                  >
                    <option value="all">Todos os assuntos ({questions.length})</option>
                    {deckTopics.map((t) => (
                      <option key={t.name} value={t.name}>
                        {t.name} ({t.count})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!deckTitle && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-neutral-600 dark:text-neutral-300">
                      Bloco PRF
                    </label>
                    <select
                      value={filters.bloco}
                      onChange={(e) =>
                        onChangeFilters({
                          ...filters,
                          bloco: e.target.value,
                          disciplineId: 'all',
                          topic: 'all',
                        })
                      }
                      className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
                    >
                      <option value="all">Todos os Blocos</option>
                      <option value="Bloco I">Bloco 1 — Conhecimentos Básicos</option>
                      <option value="Bloco II">Bloco 2 — Legislação de Trânsito</option>
                      <option value="Bloco III">Bloco 3 — Conhecimentos Específicos (Direitos)</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-neutral-600 dark:text-neutral-300">
                      Disciplina
                    </label>
                    <select
                      value={filters.disciplineId}
                      onChange={(e) =>
                        onChangeFilters({
                          ...filters,
                          disciplineId: e.target.value,
                          topic: 'all',
                        })
                      }
                      className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
                    >
                      <option value="all">Todas as Disciplinas (15)</option>
                      {disciplines
                        .filter((d) => filters.bloco === 'all' || d.bloco === filters.bloco)
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} ({d.total})
                          </option>
                        ))}
                    </select>
                  </div>

                  {selectedDisciplineObj && (
                    <div>
                      <label className="mb-1 block text-xs font-bold text-neutral-600 dark:text-neutral-300">
                        Tópico do Edital ({selectedDisciplineObj.topics.length})
                      </label>
                      <select
                        value={filters.topic}
                        onChange={(e) => onChangeFilters({ ...filters, topic: e.target.value })}
                        className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
                      >
                        <option value="all">Todos os tópicos de {selectedDisciplineObj.name}</option>
                        {selectedDisciplineObj.topics.map((t) => (
                          <option key={t.name} value={t.name}>
                            {t.name} ({t.count})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-neutral-600 dark:text-neutral-300">
                    Status
                  </label>
                  <select
                    value={filters.status}
                    onChange={(e) =>
                      onChangeFilters({
                        ...filters,
                        status: e.target.value as FilterState['status'],
                      })
                    }
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
                  >
                    <option value="all">Todas</option>
                    <option value="unanswered">Não resolvidas</option>
                    <option value="wrong">Apenas erradas</option>
                    <option value="correct">Apenas acertadas</option>
                    <option value="bookmarked">Favoritas</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-neutral-600 dark:text-neutral-300">
                    Modalidade
                  </label>
                  <select
                    value={filters.type}
                    onChange={(e) =>
                      onChangeFilters({
                        ...filters,
                        type: e.target.value as FilterState['type'],
                      })
                    }
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
                  >
                    <option value="all">Todas</option>
                    <option value="certo_errado">Certo / Errado</option>
                    <option value="multipla_escolha">Múltipla Escolha</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-neutral-600 dark:text-neutral-300">
                  Ano da Prova
                </label>
                <select
                  value={filters.year}
                  onChange={(e) => onChangeFilters({ ...filters, year: e.target.value })}
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
                >
                  <option value="all">Todos os anos</option>
                  {availableYears.map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-2.5 border-t border-neutral-100 pt-4 dark:border-neutral-800">
              <button
                type="button"
                onClick={clearAllFilters}
                className="rounded-xl border border-neutral-300 px-4 py-2.5 text-xs font-bold text-neutral-700 hover:border-black dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white"
              >
                Limpar
              </button>
              <button
                type="button"
                onClick={() => setShowFilterModal(false)}
                className="flex-1 rounded-xl bg-black py-2.5 text-sm font-extrabold text-white dark:bg-white dark:text-black"
              >
                Ver {filteredQuestions.length}{' '}
                {filteredQuestions.length === 1 ? 'questão' : 'questões'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Jump Modal */}
      {showJumpModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setShowJumpModal(false)}
        >
          <form
            onSubmit={handleJumpSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-neutral-800 dark:bg-neutral-950"
          >
            <h3 className="text-sm font-extrabold text-black dark:text-white">
              Ir para questão (1 a {filteredQuestions.length})
            </h3>
            <input
              type="number"
              min={1}
              max={filteredQuestions.length}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              autoFocus
              className="mt-3 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3.5 py-2.5 text-center text-lg font-bold text-black outline-none focus:border-black dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:focus:border-white"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setShowJumpModal(false)}
                className="flex-1 rounded-xl border border-neutral-300 py-2 text-xs font-bold text-neutral-700 dark:border-neutral-700 dark:text-neutral-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-black py-2 text-xs font-extrabold text-white dark:bg-white dark:text-black"
              >
                Ir
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Clear Scope Answers Confirmation Modal */}
      {showClearModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setShowClearModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-neutral-800 dark:bg-neutral-950"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400">
                <RotateCcw className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-extrabold text-black dark:text-white">
                  Limpar respostas?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  Isso vai apagar{' '}
                  <strong className="text-black dark:text-white">
                    {answeredInScopeIds.length}{' '}
                    {answeredInScopeIds.length === 1 ? 'resposta' : 'respostas'}
                  </strong>{' '}
                  de{' '}
                  <strong className="text-black dark:text-white">
                    {deckTitle
                      ? deckTitle
                      : selectedDisciplineObj
                        ? filters.topic !== 'all'
                          ? `${selectedDisciplineObj.name} — ${filters.topic}`
                          : selectedDisciplineObj.name
                        : filters.bloco !== 'all'
                          ? filters.bloco
                          : 'esta lista atual'}
                  </strong>{' '}
                  para você refazer do zero. Os outros cadernos, favoritos e anotações serão mantidos.
                </p>
              </div>
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setShowClearModal(false)}
                className="flex-1 rounded-xl border border-neutral-300 py-2.5 text-xs font-bold text-neutral-700 transition hover:border-black dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmClearScope}
                className="flex-1 rounded-xl bg-rose-600 py-2.5 text-xs font-extrabold text-white transition hover:bg-rose-700 active:scale-[0.98]"
              >
                Limpar respostas
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
