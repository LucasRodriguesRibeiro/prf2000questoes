import { useState, useMemo } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  ArrowLeft,
  Search,
  Play,
  Car,
  Scale,
  AlertCircle,
  Trophy,
  X,
  Layers,
  FileText,
  RotateCcw,
} from 'lucide-react';
import type { DisciplineSummary, Question, AnswerRecord, MateriaDeck } from '../types';

export const MATERIAS_VIEW_ID = '__MATERIAS__';

interface DisciplinesViewProps {
  disciplines: DisciplineSummary[];
  questions: Question[];
  materias: MateriaDeck[];
  answers: Record<string, AnswerRecord>;
  totalQuestions: number;
  totalAnswered: number;
  totalWrong: number;
  accuracy: number;
  selectedBloco: string | null;
  onSelectBloco: (bloco: string | null) => void;
  onSelectDiscipline: (disciplineId: string, topic?: string) => void;
  onSelectMateria: (deck: MateriaDeck) => void;
  onClearAnswers: (questionIds: string[]) => void;
  onStartWrongReview: () => void;
  onGoToSimulado: () => void;
}

const BLOCOS = [
  {
    id: 'Bloco I',
    shortLabel: 'Bloco 1',
    shortSub: 'Básicos',
    fullTitle: 'Bloco 1 — Conhecimentos Básicos',
    icon: BookOpen,
  },
  {
    id: 'Bloco II',
    shortLabel: 'Bloco 2',
    shortSub: 'Trânsito',
    fullTitle: 'Bloco 2 — Legislação de Trânsito',
    icon: Car,
  },
  {
    id: 'Bloco III',
    shortLabel: 'Bloco 3',
    shortSub: 'Direitos',
    fullTitle: 'Bloco 3 — Conhecimentos Específicos',
    icon: Scale,
  },
] as const;

export function DisciplinesView({
  disciplines,
  questions,
  materias,
  answers,
  totalQuestions,
  totalAnswered,
  totalWrong,
  accuracy,
  selectedBloco,
  onSelectBloco,
  onSelectDiscipline,
  onSelectMateria,
  onClearAnswers,
  onStartWrongReview,
  onGoToSimulado,
}: DisciplinesViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState<{
    label: string;
    questionIds: string[];
    answeredCount: number;
  } | null>(null);

  const handleConfirmClear = () => {
    if (!confirmClear) return;
    onClearAnswers(confirmClear.questionIds);
    setConfirmClear(null);
  };

  const confirmModal = confirmClear ? (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={() => setConfirmClear(null)}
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
                {confirmClear.answeredCount}{' '}
                {confirmClear.answeredCount === 1 ? 'resposta' : 'respostas'}
              </strong>{' '}
              de <strong className="text-black dark:text-white">{confirmClear.label}</strong> para
              você refazer do zero. Os outros cadernos, favoritos e anotações serão mantidos.
            </p>
          </div>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => setConfirmClear(null)}
            className="flex-1 rounded-xl border border-neutral-300 py-2.5 text-xs font-bold text-neutral-700 transition hover:border-black dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirmClear}
            className="flex-1 rounded-xl bg-rose-600 py-2.5 text-xs font-extrabold text-white transition hover:bg-rose-700 active:scale-[0.98]"
          >
            Limpar respostas
          </button>
        </div>
      </div>
    </div>
  ) : null;

  const { blocoStats, discStats, topicStats } = useMemo(() => {
    const bMap: Record<string, { total: number; answered: number; correct: number }> = {};
    const dMap: Record<string, { answered: number; correct: number }> = {};
    const tMap: Record<string, { answered: number; correct: number }> = {};

    for (const q of questions) {
      if (!bMap[q.bloco]) bMap[q.bloco] = { total: 0, answered: 0, correct: 0 };
      bMap[q.bloco].total++;

      const rec = answers[q.id];
      if (!rec) continue;

      bMap[q.bloco].answered++;
      if (rec.isCorrect) bMap[q.bloco].correct++;

      if (!dMap[q.disciplineId]) dMap[q.disciplineId] = { answered: 0, correct: 0 };
      dMap[q.disciplineId].answered++;
      if (rec.isCorrect) dMap[q.disciplineId].correct++;

      const tKey = `${q.disciplineId}::${q.topic}`;
      if (!tMap[tKey]) tMap[tKey] = { answered: 0, correct: 0 };
      tMap[tKey].answered++;
      if (rec.isCorrect) tMap[tKey].correct++;
    }
    return { blocoStats: bMap, discStats: dMap, topicStats: tMap };
  }, [questions, answers]);

  const handleOpenBloco = (blocoId: string) => {
    setSearchTerm('');
    const blocoDiscs = disciplines.filter((d) => d.bloco === blocoId);
    setExpandedId(blocoDiscs.length === 1 ? blocoDiscs[0].id : null);
    onSelectBloco(blocoId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    setSearchTerm('');
    onSelectBloco(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const overallPct = Math.round((totalAnswered / totalQuestions) * 100);
  const formattedTotalQuestions = totalQuestions.toLocaleString('pt-BR');
  const totalMateriaQuestions = useMemo(
    () => materias.reduce((acc, m) => acc + m.questions.length, 0),
    [materias]
  );

  // ================= HOME LIMPA P&B COM FOTO E LOGO PRF =================
  if (!selectedBloco) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-5 pb-8">
        {/* Editorial Black & White PRF Photo Hero */}
        <section className="relative overflow-hidden rounded-2xl border border-neutral-800 bg-black text-white shadow-lg">
          <img
            src="/brand/prf-bg.jpg"
            alt="Policial e viatura da Polícia Rodoviária Federal"
            className="absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-35 blur-[2px] grayscale"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/75 to-black/55" />

          <div className="relative p-5 sm:p-6">
            <div className="flex items-center gap-4">
              <img
                src="/brand/prf-logo.png"
                alt="Brasão Oficial PRF"
                className="h-16 w-auto shrink-0 object-contain drop-shadow-md sm:h-20"
              />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-300">
                  Polícia Rodoviária Federal
                </p>
                <h1 className="mt-0.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                  {formattedTotalQuestions} Questões PRF
                </h1>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-white/15 bg-black/50 p-3 backdrop-blur-xs">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-neutral-300">
                  Progresso: <strong className="text-white">{totalAnswered}</strong> / {formattedTotalQuestions}
                </span>
                <span className="font-bold text-white">
                  {totalAnswered > 0 ? `${accuracy}% acertos` : `${overallPct}%`}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${Math.max(overallPct, totalAnswered > 0 ? 2 : 0)}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* 3 Square Buttons in Sequence: Bloco 1, Bloco 2, Bloco 3 */}
        <section aria-label="Blocos do Edital PRF" className="space-y-2.5">
          <p className="px-1 text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Selecione o bloco
          </p>
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            {BLOCOS.map((b) => {
              const Icon = b.icon;
              const st = blocoStats[b.id] || { total: 0, answered: 0, correct: 0 };
              const pct = st.total > 0 ? Math.round((st.answered / st.total) * 100) : 0;

              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleOpenBloco(b.id)}
                  className="group flex aspect-square flex-col items-center justify-between rounded-2xl border-2 border-neutral-200 bg-white p-3 text-center shadow-xs transition hover:border-black hover:shadow-md active:scale-[0.97] sm:p-5 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-black text-white transition group-hover:scale-105 sm:h-14 sm:w-14 sm:rounded-2xl dark:bg-white dark:text-black">
                    <Icon className="h-5 w-5 sm:h-7 sm:w-7" />
                  </div>

                  <div className="space-y-0.5">
                    <h2 className="text-sm font-extrabold text-black sm:text-lg dark:text-white">
                      {b.shortLabel}
                    </h2>
                    <p className="text-[11px] font-medium text-neutral-500 sm:text-xs dark:text-neutral-400">
                      {b.shortSub}
                    </p>
                  </div>

                  <div className="w-full space-y-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                      <div
                        className="h-full rounded-full bg-black transition-all dark:bg-white"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[10px] font-semibold text-neutral-500 sm:text-xs dark:text-neutral-400">
                      {st.total} q.
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Botão Matérias */}
        <section aria-label="Matérias Extras">
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              onSelectBloco(MATERIAS_VIEW_ID);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="group flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-black bg-white px-4 py-3.5 text-left shadow-xs transition hover:bg-neutral-50 hover:shadow-md active:scale-[0.99] dark:border-white dark:bg-neutral-950 dark:hover:bg-neutral-900"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-black text-white transition group-hover:scale-105 dark:bg-white dark:text-black">
                <Layers className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-extrabold tracking-tight text-black dark:text-white">
                  Matérias
                </h2>
                <p className="truncate text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  {materias.length === 1
                    ? `1 caderno • ${totalMateriaQuestions} questões`
                    : `${materias.length} cadernos • ${totalMateriaQuestions} questões disponíveis`}
                </p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-neutral-400 transition group-hover:translate-x-0.5 group-hover:text-black dark:group-hover:text-white" />
          </button>
        </section>

        {/* Clean Quick Actions */}
        <section className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={onGoToSimulado}
            className="flex items-center justify-center gap-2 rounded-2xl bg-black px-4 py-3.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-neutral-800 active:scale-[0.99] dark:bg-white dark:text-black dark:hover:bg-neutral-200"
          >
            <Trophy className="h-4 w-4" />
            Modo Simulado
          </button>

          {totalWrong > 0 && (
            <button
              type="button"
              onClick={onStartWrongReview}
              className="flex items-center justify-center gap-2 rounded-2xl border-2 border-neutral-300 bg-white px-4 py-3.5 text-sm font-bold text-black transition hover:border-black active:scale-[0.99] dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:hover:border-white"
            >
              <AlertCircle className="h-4 w-4" />
              Caderno de Erros ({totalWrong})
            </button>
          )}
        </section>
      </div>
    );
  }

  // ================= TELA DE MATÉRIAS (CADERNOS POR PDF) =================
  if (selectedBloco === MATERIAS_VIEW_ID) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 pb-8">
        {/* Back Header */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-bold text-black shadow-xs transition hover:border-black active:scale-95 dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:hover:border-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </button>

          <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
            {totalMateriaQuestions} questões
          </span>
        </div>

        {/* Matérias Header */}
        <div className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-black text-white dark:bg-white dark:text-black">
            <Layers className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-extrabold text-black sm:text-lg dark:text-white">
              Matérias
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Selecione o caderno para resolver as questões comentadas
            </p>
          </div>
        </div>

        {/* Deck List */}
        <div className="space-y-3">
          {materias.map((deck) => {
            const total = deck.questions.length;
            let answered = 0;
            let correct = 0;
            for (const q of deck.questions) {
              const rec = answers[q.id];
              if (rec) {
                answered++;
                if (rec.isCorrect) correct++;
              }
            }
            const pct = total > 0 ? Math.round((answered / total) * 100) : 0;
            const acc = answered > 0 ? Math.round((correct / answered) * 100) : null;

            return (
              <div
                key={deck.id}
                className="group flex w-full items-center gap-2.5 rounded-2xl border-2 border-neutral-200 bg-white p-3.5 shadow-xs transition hover:border-black hover:shadow-md sm:gap-3.5 sm:p-5 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white"
              >
                <button
                  type="button"
                  onClick={() => onSelectMateria(deck)}
                  className="flex min-w-0 flex-1 items-center gap-3.5 text-left active:scale-[0.99]"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-black text-white transition group-hover:scale-105 dark:bg-white dark:text-black">
                    <FileText className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-extrabold text-black sm:text-base dark:text-white">
                        {deck.title}
                      </h2>
                      <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-bold text-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
                        {total} q.
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                      {deck.subtitle}
                    </p>

                    <div className="mt-2.5 flex items-center gap-2.5">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                        <div
                          className="h-full rounded-full bg-black transition-all dark:bg-white"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                        {answered}/{total}
                        {acc !== null ? ` • ${acc}%` : ''}
                      </span>
                    </div>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1.5">
                  {answered > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmClear({
                          label: deck.title,
                          questionIds: deck.questions.map((q) => q.id),
                          answeredCount: answered,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-neutral-300 bg-white px-2.5 py-2 text-xs font-bold text-neutral-700 transition hover:border-rose-600 hover:bg-rose-50 hover:text-rose-700 active:scale-95 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-rose-500 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                      title={`Limpar ${answered} ${answered === 1 ? 'resposta' : 'respostas'} de ${deck.title}`}
                      aria-label={`Limpar respostas de ${deck.title}`}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Limpar</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSelectMateria(deck)}
                    className="inline-flex items-center gap-1 rounded-xl bg-black px-3 py-2 text-xs font-bold text-white transition hover:bg-neutral-800 active:scale-95 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span className="hidden sm:inline">Estudar</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        {confirmModal}
      </div>
    );
  }

  // ================= TELA INTERNA DO BLOCO SELECIONADO =================
  const currentBlocoMeta = BLOCOS.find((b) => b.id === selectedBloco) || BLOCOS[0];
  const BlocoIcon = currentBlocoMeta.icon;
  const blocoDiscs = disciplines.filter((d) => d.bloco === selectedBloco);
  const normalizedQuery = searchTerm.trim().toLowerCase();

  const filteredDisciplines = blocoDiscs
    .map((d) => {
      if (!normalizedQuery) return { disc: d, matchingTopics: d.topics, autoExpand: false };
      const discMatches = d.name.toLowerCase().includes(normalizedQuery);
      const matchingTopics = d.topics.filter((t) =>
        t.name.toLowerCase().includes(normalizedQuery)
      );
      if (discMatches) return { disc: d, matchingTopics: d.topics, autoExpand: false };
      if (matchingTopics.length > 0) return { disc: d, matchingTopics, autoExpand: true };
      return null;
    })
    .filter(Boolean) as Array<{
    disc: DisciplineSummary;
    matchingTopics: DisciplineSummary['topics'];
    autoExpand: boolean;
  }>;

  const blocoTotal = blocoDiscs.reduce((acc, d) => acc + d.total, 0);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 pb-8">
      {/* Back Header */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-bold text-black shadow-xs transition hover:border-black active:scale-95 dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:hover:border-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </button>

        <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
          {blocoTotal} questões
        </span>
      </div>

      {/* Selected Bloco Title */}
      <div className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-black text-white dark:bg-white dark:text-black">
          <BlocoIcon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-base font-extrabold text-black sm:text-lg dark:text-white">
            {currentBlocoMeta.fullTitle}
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {blocoDiscs.length} {blocoDiscs.length === 1 ? 'disciplina' : 'disciplinas'} • toque para ver os tópicos do edital
          </p>
        </div>
      </div>

      {/* Search within Bloco */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={`Filtrar disciplina ou tópico do ${currentBlocoMeta.shortLabel}...`}
          className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-10 pr-9 text-sm text-black shadow-xs outline-none transition placeholder:text-neutral-400 focus:border-black dark:border-neutral-800 dark:bg-neutral-950 dark:text-white dark:placeholder:text-neutral-500 dark:focus:border-white"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-black dark:hover:bg-neutral-800 dark:hover:text-white"
            aria-label="Limpar busca"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Disciplines & Topics */}
      {filteredDisciplines.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-8 text-center dark:border-neutral-700 dark:bg-neutral-950">
          <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400">
            Nenhum resultado para "{searchTerm}" neste bloco.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredDisciplines.map(({ disc, matchingTopics, autoExpand }) => {
            const isOpen = autoExpand || expandedId === disc.id;
            const st = discStats[disc.id] || { answered: 0, correct: 0 };
            const pct = Math.round((st.answered / disc.total) * 100);
            const acc = st.answered > 0 ? Math.round((st.correct / st.answered) * 100) : null;

            return (
              <div
                key={disc.id}
                className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs transition dark:border-neutral-800 dark:bg-neutral-950"
              >
                <div className="flex items-center gap-2 p-3.5 sm:p-4">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen && !autoExpand ? null : disc.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    aria-expanded={isOpen}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700 transition dark:bg-neutral-900 dark:text-neutral-300">
                      {isOpen ? (
                        <ChevronDown className="h-5 w-5" />
                      ) : (
                        <ChevronRight className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <h2 className="truncate text-sm font-bold text-black sm:text-base dark:text-white">
                          {disc.name}
                        </h2>
                        <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[11px] font-semibold text-neutral-600 dark:bg-neutral-900 dark:text-neutral-300">
                          {disc.total} q.
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2.5">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                          <div
                            className="h-full rounded-full bg-black transition-all dark:bg-white"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="shrink-0 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                          {st.answered}/{disc.total}
                          {acc !== null ? ` • ${acc}%` : ''}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {st.answered > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmClear({
                            label: disc.name,
                            questionIds: questions
                              .filter((q) => q.disciplineId === disc.id)
                              .map((q) => q.id),
                            answeredCount: st.answered,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-neutral-300 bg-white px-2.5 py-2 text-xs font-bold text-neutral-700 transition hover:border-rose-600 hover:bg-rose-50 hover:text-rose-700 active:scale-95 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-rose-500 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                        title={`Limpar respostas de ${disc.name}`}
                        aria-label={`Limpar respostas de ${disc.name}`}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Limpar</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectDiscipline(disc.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-black px-3 py-2 text-xs font-bold text-white transition hover:bg-neutral-800 active:scale-95 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
                      title={`Estudar todas as questões de ${disc.name}`}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span className="hidden sm:inline">Estudar</span>
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-neutral-100 bg-neutral-50/90 px-3 py-2.5 sm:px-4 dark:border-neutral-800 dark:bg-black/60">
                    <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      Tópicos do Edital ({matchingTopics.length})
                    </p>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {matchingTopics.map((topic) => {
                        const tSt = topicStats[`${disc.id}::${topic.name}`] || {
                          answered: 0,
                          correct: 0,
                        };
                        const tPct = Math.round((tSt.answered / topic.count) * 100);
                        const tAcc =
                          tSt.answered > 0
                            ? Math.round((tSt.correct / tSt.answered) * 100)
                            : null;

                        return (
                          <div
                            key={topic.name}
                            className="group flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2.5 transition hover:border-black hover:shadow-xs dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectDiscipline(disc.id, topic.name)}
                              className="min-w-0 flex-1 text-left active:scale-[0.99]"
                            >
                              <p className="line-clamp-2 text-xs font-semibold text-neutral-800 group-hover:text-black dark:text-neutral-200 dark:group-hover:text-white">
                                {topic.name}
                              </p>
                              <div className="mt-1.5 flex items-center gap-2">
                                <div className="h-1 w-16 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                                  <div
                                    className="h-full rounded-full bg-black dark:bg-white"
                                    style={{ width: `${tPct}%` }}
                                  />
                                </div>
                                <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                  {tSt.answered}/{topic.count}
                                  {tAcc !== null ? ` • ${tAcc}%` : ''}
                                </span>
                              </div>
                            </button>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {tSt.answered > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmClear({
                                      label: `${disc.name} — ${topic.name}`,
                                      questionIds: questions
                                        .filter(
                                          (q) =>
                                            q.disciplineId === disc.id && q.topic === topic.name
                                        )
                                        .map((q) => q.id),
                                      answeredCount: tSt.answered,
                                    })
                                  }
                                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-500 transition hover:border-rose-600 hover:bg-rose-50 hover:text-rose-700 active:scale-95 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:border-rose-500 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                                  title={`Limpar respostas de ${topic.name}`}
                                  aria-label={`Limpar respostas de ${topic.name}`}
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onSelectDiscipline(disc.id, topic.name)}
                                className="rounded-lg bg-neutral-100 px-2 py-1 text-xs font-bold text-neutral-800 group-hover:bg-black group-hover:text-white dark:bg-neutral-900 dark:text-neutral-200 dark:group-hover:bg-white dark:group-hover:text-black"
                              >
                                {topic.count}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {confirmModal}
    </div>
  );
}
