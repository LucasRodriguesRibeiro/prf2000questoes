import { useState, useMemo, useRef } from 'react';
import {
  CheckCircle2,
  XCircle,
  Flame,
  Bookmark,
  Download,
  Upload,
  Trash2,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Target,
} from 'lucide-react';
import type { DisciplineSummary, Question, AnswerRecord } from '../types';

interface StatsViewProps {
  disciplines: DisciplineSummary[];
  questions: Question[];
  totalQuestions: number;
  answers: Record<string, AnswerRecord>;
  bookmarksCount: number;
  stats: {
    answered: number;
    correct: number;
    wrong: number;
    accuracy: number;
    todayCount: number;
    streak: number;
  };
  onOpenWrongQueue: () => void;
  onOpenBookmarksQueue: () => void;
  onPracticeTopic: (disciplineId: string, topic: string) => void;
  onExport: () => void;
  onImport: (jsonText: string) => boolean;
  onReset: () => void;
}

export function StatsView({
  disciplines,
  questions,
  totalQuestions,
  answers,
  bookmarksCount,
  stats,
  onOpenWrongQueue,
  onOpenBookmarksQueue,
  onPracticeTopic,
  onExport,
  onImport,
  onReset,
}: StatsViewProps) {
  const [expandedDisc, setExpandedDisc] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const breakdown = useMemo(() => {
    const discMap: Record<
      string,
      {
        answered: number;
        correct: number;
        topics: Record<string, { total: number; answered: number; correct: number }>;
      }
    > = {};

    for (const q of questions) {
      if (!discMap[q.disciplineId]) {
        discMap[q.disciplineId] = { answered: 0, correct: 0, topics: {} };
      }
      if (!discMap[q.disciplineId].topics[q.topic]) {
        discMap[q.disciplineId].topics[q.topic] = { total: 0, answered: 0, correct: 0 };
      }
      discMap[q.disciplineId].topics[q.topic].total++;

      const rec = answers[q.id];
      if (rec) {
        discMap[q.disciplineId].answered++;
        discMap[q.disciplineId].topics[q.topic].answered++;
        if (rec.isCorrect) {
          discMap[q.disciplineId].correct++;
          discMap[q.disciplineId].topics[q.topic].correct++;
        }
      }
    }
    return discMap;
  }, [questions, answers]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImport(String(reader.result || ''));
      setImportMsg(ok ? 'Progresso importado com sucesso!' : 'Arquivo JSON inválido.');
      setTimeout(() => setImportMsg(null), 4000);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 pb-8">
      {/* Header with PRF Photo */}
      <div className="relative overflow-hidden rounded-2xl border border-neutral-800 bg-black p-5 text-white shadow-lg">
        <img
          src="/brand/prf-bg.jpg"
          alt="PRF"
          className="absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-30 blur-[2px] grayscale"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-black/90 via-black/80 to-black/60" />

        <div className="relative">
          <div className="flex items-center gap-3.5">
            <img
              src="/brand/prf-logo.png"
              alt="Logo Oficial PRF"
              className="h-14 w-auto shrink-0 object-contain drop-shadow-md"
            />
            <div>
              <h1 className="text-xl font-extrabold sm:text-2xl">Seu Desempenho PRF</h1>
              <p className="text-xs text-neutral-300">
                Evolução por disciplina e tópico do edital salva localmente.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-white/15 bg-black/50 p-3">
              <p className="text-[11px] text-neutral-400">Resolvidas</p>
              <p className="mt-0.5 text-xl font-extrabold text-white">
                {stats.answered}
                <span className="text-xs font-normal text-neutral-400">/{totalQuestions.toLocaleString('pt-BR')}</span>
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/50 p-3">
              <p className="text-[11px] text-neutral-400">Taxa de Acerto</p>
              <p className="mt-0.5 text-xl font-extrabold text-white">{stats.accuracy}%</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/50 p-3">
              <p className="flex items-center gap-1 text-[11px] text-neutral-400">
                <Flame className="h-3.5 w-3.5 text-white" /> Hoje / Sequência
              </p>
              <p className="mt-0.5 text-xl font-extrabold text-white">
                {stats.todayCount}{' '}
                <span className="text-xs font-normal text-neutral-400">• {stats.streak}d</span>
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/50 p-3">
              <p className="text-[11px] text-neutral-400">Acertos / Erros</p>
              <p className="mt-0.5 text-base font-extrabold">
                <span className="text-emerald-400">{stats.correct}</span> /{' '}
                <span className="text-rose-400">{stats.wrong}</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Review Queues */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={onOpenWrongQueue}
          disabled={stats.wrong === 0}
          className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 text-left transition hover:border-black disabled:opacity-45 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-black text-white dark:bg-white dark:text-black">
              <XCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-black dark:text-white">
                Caderno de Erros
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {stats.wrong > 0
                  ? `Revisar ${stats.wrong} questões erradas`
                  : 'Nenhum erro registrado ainda'}
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-neutral-400" />
        </button>

        <button
          type="button"
          onClick={onOpenBookmarksQueue}
          disabled={bookmarksCount === 0}
          className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 text-left transition hover:border-black disabled:opacity-45 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-black text-white dark:bg-white dark:text-black">
              <Bookmark className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-black dark:text-white">
                Questões Favoritas
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {bookmarksCount > 0
                  ? `${bookmarksCount} questões salvas`
                  : 'Salve questões para revisão rápida'}
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-neutral-400" />
        </button>
      </div>

      {/* Detailed Discipline & Topic Progress */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
        <div className="mb-3 flex items-center gap-2">
          <Target className="h-4 w-4 text-black dark:text-white" />
          <h2 className="text-sm font-extrabold text-black dark:text-white">
            Raio-X por Disciplina e Tópico do Edital
          </h2>
        </div>

        <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {disciplines.map((d) => {
            const st = breakdown[d.id] || { answered: 0, correct: 0, topics: {} };
            const acc = st.answered > 0 ? Math.round((st.correct / st.answered) * 100) : null;
            const pct = Math.round((st.answered / d.total) * 100);
            const isOpen = expandedDisc === d.id;

            return (
              <div key={d.id} className="py-3 first:pt-1 last:pb-1">
                <button
                  type="button"
                  onClick={() => setExpandedDisc(isOpen ? null : d.id)}
                  className="flex w-full items-center gap-2.5 text-left"
                >
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-neutral-400" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-bold text-neutral-900 dark:text-neutral-100">
                        {d.name}
                      </span>
                      <span className="shrink-0 font-semibold text-neutral-500 dark:text-neutral-400">
                        {st.answered}/{d.total}
                        {acc !== null && (
                          <span className="ml-2 font-extrabold text-black dark:text-white">
                            {acc}%
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                      <div
                        className="h-full rounded-full bg-black transition-all dark:bg-white"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="mt-2.5 space-y-1.5 pl-6">
                    {d.topics.map((t) => {
                      const tst = st.topics[t.name] || { total: t.count, answered: 0, correct: 0 };
                      const tAcc =
                        tst.answered > 0 ? Math.round((tst.correct / tst.answered) * 100) : null;
                      return (
                        <div
                          key={t.name}
                          className="flex items-center justify-between gap-2 rounded-lg bg-neutral-50 px-2.5 py-2 text-xs dark:bg-neutral-900"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-neutral-800 dark:text-neutral-200">
                              {t.name}
                            </p>
                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                              {tst.answered}/{tst.total} resolvidas
                              {tAcc !== null ? ` • ${tAcc}% acertos` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onPracticeTopic(d.id, t.name)}
                            className="shrink-0 rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-[11px] font-bold text-black hover:bg-black hover:text-white dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:hover:bg-white dark:hover:text-black"
                          >
                            Treinar
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Backup & Reset */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
        <h2 className="text-sm font-extrabold text-black dark:text-white">
          Backup e Dados Locais
        </h2>
        <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
          Exporte seu histórico de respostas, favoritas e anotações para transferir entre celular e computador.
        </p>

        <div className="mt-3 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onExport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-100 px-3.5 py-2 text-xs font-bold text-black transition hover:bg-neutral-200 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800"
          >
            <Download className="h-4 w-4" /> Exportar JSON
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-100 px-3.5 py-2 text-xs font-bold text-black transition hover:bg-neutral-200 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800"
          >
            <Upload className="h-4 w-4" /> Importar JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleFileChange}
            className="hidden"
          />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 px-3.5 py-2 text-xs font-bold text-neutral-700 transition hover:border-black hover:text-black dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
            >
              <Trash2 className="h-4 w-4" /> Zerar progresso
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-neutral-300 bg-neutral-100 px-3 py-1.5 dark:border-neutral-700 dark:bg-neutral-900">
              <AlertTriangle className="h-4 w-4 text-black dark:text-white" />
              <span className="text-xs font-bold text-black dark:text-white">
                Confirmar?
              </span>
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-black px-2.5 py-1 text-xs font-bold text-white dark:bg-white dark:text-black"
              >
                Sim, apagar
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-xs font-semibold text-neutral-600 dark:text-neutral-400"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>

        {importMsg && (
          <p className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-black dark:text-white">
            <CheckCircle2 className="h-4 w-4" /> {importMsg}
          </p>
        )}
      </div>
    </div>
  );
}
