import { useState, useEffect, useMemo } from 'react';
import {
  Timer,
  Trophy,
  Play,
  Grid,
  CheckCircle2,
  XCircle,
  MinusCircle,
  ChevronLeft,
  ChevronRight,
  Flag,
  FileText,
  ZoomIn,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  X,
  ShieldAlert,
  Radar,
  ClipboardList,
} from 'lucide-react';
import type { Question, DisciplineSummary, AnswerRecord, FontSize } from '../types';
import { QuestionSummaryCard } from './QuestionSummaryCard';

interface SimuladoViewProps {
  questions: Question[];
  raioxSimuladoQuestions: Question[];
  disciplines: DisciplineSummary[];
  answers: Record<string, AnswerRecord>;
  fontSize: FontSize;
  onBatchRecord: (
    entries: Array<{ questionId: string; selected: string; isCorrect: boolean }>
  ) => void;
  onClearAnswers: (questionIds: string[]) => void;
  onOpenRaioXInSolver: (title: string, subtitle: string, items: Question[]) => void;
  onZoomImage: (src: string) => void;
}

type SimuladoPhase = 'setup' | 'running' | 'finished';

interface ActiveSimulado {
  title: string;
  items: Question[];
  cebraspeRule: boolean;
  totalSeconds: number;
  startedAt: number;
}

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatClock(sec: number): string {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function SimuladoView({
  questions,
  raioxSimuladoQuestions,
  disciplines,
  answers,
  fontSize,
  onBatchRecord,
  onClearAnswers,
  onOpenRaioXInSolver,
  onZoomImage,
}: SimuladoViewProps) {
  const [phase, setPhase] = useState<SimuladoPhase>('setup');
  const [simulado, setSimulado] = useState<ActiveSimulado | null>(null);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [idx, setIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showGrid, setShowGrid] = useState(false);
  const [showBaseText, setShowBaseText] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong' | 'blank'>('all');
  const [expandedSummaryId, setExpandedSummaryId] = useState<string | null>(null);

  const [customScope, setCustomScope] = useState('all');
  const [customCount, setCustomCount] = useState(30);
  const [customType, setCustomType] = useState<'all' | 'certo_errado' | 'multipla_escolha'>('all');
  const [customCebraspe, setCustomCebraspe] = useState(true);
  const [onlyUnanswered, setOnlyUnanswered] = useState(false);
  const [setupError, setSetupError] = useState('');
  const [showRaioXTopics, setShowRaioXTopics] = useState(false);
  const [confirmClearRaioX, setConfirmClearRaioX] = useState<{
    label: string;
    questionIds: string[];
    answeredCount: number;
  } | null>(null);

  const raioxTopicsByDisc = useMemo(() => {
    const groups: Array<{
      discipline: string;
      topics: Array<{ topic: string; items: Question[]; answered: number; correct: number }>;
    }> = [];
    const discMap = new Map<string, Map<string, Question[]>>();
    for (const q of raioxSimuladoQuestions) {
      if (!discMap.has(q.discipline)) discMap.set(q.discipline, new Map());
      const tMap = discMap.get(q.discipline)!;
      if (!tMap.has(q.topic)) tMap.set(q.topic, []);
      tMap.get(q.topic)!.push(q);
    }
    for (const [discipline, tMap] of discMap.entries()) {
      const topics = [...tMap.entries()].map(([topic, items]) => {
        let answered = 0;
        let correct = 0;
        for (const item of items) {
          const rec = answers[item.id];
          if (rec) {
            answered++;
            if (rec.isCorrect) correct++;
          }
        }
        return { topic, items, answered, correct };
      });
      groups.push({ discipline, topics });
    }
    return groups;
  }, [raioxSimuladoQuestions, answers]);

  const raioxProgress = useMemo(() => {
    let answered = 0;
    let correct = 0;
    for (const q of raioxSimuladoQuestions) {
      const rec = answers[q.id];
      if (rec) {
        answered++;
        if (rec.isCorrect) correct++;
      }
    }
    const total = raioxSimuladoQuestions.length;
    const pct = total > 0 ? Math.round((answered / total) * 100) : 0;
    const acc = answered > 0 ? Math.round((correct / answered) * 100) : null;
    return { total, answered, correct, pct, acc };
  }, [raioxSimuladoQuestions, answers]);

  useEffect(() => {
    if (phase !== 'running' || !simulado) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, simulado]);

  useEffect(() => {
    if (phase === 'running' && simulado && secondsLeft === 0 && elapsedSeconds > 0) {
      finishSimulado();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, phase]);

  const startPreset = (
    title: string,
    b1: number,
    b2: number,
    b3: number,
    minutes: number,
    cebraspeRule: boolean
  ) => {
    setSetupError('');
    const pool1 = shuffleArr(
      questions.filter((q) => q.bloco === 'Bloco I' && q.type === 'certo_errado')
    );
    const pool2 = shuffleArr(
      questions.filter((q) => q.bloco === 'Bloco II' && q.type === 'certo_errado')
    );
    const pool3 = shuffleArr(
      questions.filter((q) => q.bloco === 'Bloco III' && q.type === 'certo_errado')
    );

    const chosen = [...pool1.slice(0, b1), ...pool2.slice(0, b2), ...pool3.slice(0, b3)];
    launchSimulado(title, chosen, minutes * 60, cebraspeRule);
  };

  const startCustom = () => {
    setSetupError('');
    const pool = questions.filter((q) => {
      if (customScope === 'Bloco I' || customScope === 'Bloco II' || customScope === 'Bloco III') {
        if (q.bloco !== customScope) return false;
      } else if (customScope !== 'all') {
        if (q.disciplineId !== customScope) return false;
      }
      if (customType !== 'all' && q.type !== customType) return false;
      if (onlyUnanswered && answers[q.id]) return false;
      return true;
    });

    if (pool.length === 0) {
      setSetupError('Nenhuma questão disponível com essa combinação. Ajuste os filtros.');
      return;
    }

    const chosen = shuffleArr(pool).slice(0, Math.min(customCount, pool.length));
    const scopeLabel =
      customScope === 'all'
        ? 'Geral PRF'
        : disciplines.find((d) => d.id === customScope)?.name || customScope;

    launchSimulado(
      `Simulado Personalizado • ${scopeLabel}`,
      chosen,
      Math.max(10, Math.round(chosen.length * 2)) * 60,
      customCebraspe
    );
  };

  const launchSimulado = (
    title: string,
    items: Question[],
    totalSeconds: number,
    cebraspeRule: boolean
  ) => {
    setSimulado({
      title,
      items,
      cebraspeRule,
      totalSeconds,
      startedAt: Date.now(),
    });
    setChoices({});
    setIdx(0);
    setSecondsLeft(totalSeconds);
    setElapsedSeconds(0);
    setShowGrid(false);
    setShowBaseText(false);
    setPhase('running');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const finishSimulado = () => {
    if (!simulado) return;
    const batch: Array<{ questionId: string; selected: string; isCorrect: boolean }> = [];
    for (const q of simulado.items) {
      const sel = choices[q.id];
      if (sel) {
        batch.push({
          questionId: q.id,
          selected: sel,
          isCorrect: sel === q.answer,
        });
      }
    }
    onBatchRecord(batch);
    setPhase('finished');
    setShowGrid(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const results = useMemo(() => {
    if (!simulado || phase !== 'finished') return null;
    let correct = 0;
    let wrong = 0;
    let blank = 0;
    const byDisc: Record<string, { name: string; total: number; correct: number; wrong: number; blank: number }> = {};

    for (const q of simulado.items) {
      if (!byDisc[q.disciplineId]) {
        byDisc[q.disciplineId] = { name: q.discipline, total: 0, correct: 0, wrong: 0, blank: 0 };
      }
      byDisc[q.disciplineId].total++;
      const sel = choices[q.id];
      if (!sel) {
        blank++;
        byDisc[q.disciplineId].blank++;
      } else if (sel === q.answer) {
        correct++;
        byDisc[q.disciplineId].correct++;
      } else {
        wrong++;
        byDisc[q.disciplineId].wrong++;
      }
    }

    const netScore = simulado.cebraspeRule ? correct - wrong : correct;
    return {
      total: simulado.items.length,
      correct,
      wrong,
      blank,
      netScore,
      byDisc: Object.values(byDisc).sort((a, b) => b.total - a.total),
    };
  }, [simulado, phase, choices]);

  const fontClass =
    fontSize === 'sm'
      ? 'text-[13.5px] leading-relaxed'
      : fontSize === 'lg'
        ? 'text-[17px] leading-[1.72]'
        : 'text-[15px] leading-[1.68]';

  // =================== SETUP VIEW ===================
  if (phase === 'setup') {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-5 pb-8">
        {/* PRF Photo Banner */}
        <div className="relative overflow-hidden rounded-2xl border border-neutral-800 bg-black p-5 text-white shadow-lg">
          <img
            src="/brand/prf-bg.jpg"
            alt="Policial e viatura PRF"
            className="absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-35 blur-[2px] grayscale"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/75 to-black/55" />

          <div className="relative">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/50 px-2.5 py-0.5 text-xs font-semibold text-white">
              <Trophy className="h-3.5 w-3.5" />
              Treino em Condição Real de Prova
            </div>
            <h1 className="mt-2 text-xl font-extrabold sm:text-2xl">Modo Simulado PRF</h1>
            <p className="mt-1 max-w-md text-xs text-neutral-300 sm:text-sm">
              Cronômetro regressivo, opção de deixar em branco e pontuação oficial CEBRASPE (1 errada anula 1 certa).
            </p>
          </div>
        </div>

        {/* Featured Thematic Raio-X Cebraspe Simulado (110 questões — 11 assuntos) */}
        {raioxSimuladoQuestions.length > 0 && (
          <section className="overflow-hidden rounded-2xl border-2 border-black bg-white shadow-sm dark:border-white dark:bg-neutral-950">
            <div className="border-b border-neutral-200 bg-neutral-950 px-5 py-4 text-white dark:border-neutral-800 dark:bg-white dark:text-black">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white dark:bg-black/10 dark:text-black">
                  <Radar className="h-3.5 w-3.5" />
                  Raio-X Cebraspe • Nível PRF
                </span>
                <span className="rounded-lg bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white dark:bg-black/10 dark:text-black">
                  {raioxProgress.total} q. C/E • 11 assuntos (10 cada)
                </span>
              </div>
              <h2 className="mt-2 text-lg font-extrabold tracking-tight">
                Simulado Direcionado — 11 Assuntos PRF
              </h2>
              <p className="mt-1 text-xs text-neutral-300 dark:text-neutral-700">
                Questões inéditas no estilo CEBRASPE/PRF (situações hipotéticas, jurisprudência STF/STJ, CTB atualizado pela Lei 14.599/2023 e Novo Acordo Ortográfico).
              </p>
            </div>

            <div className="space-y-4 p-5">
              {/* Progress Bar */}
              <div className="flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                  <div
                    className="h-full rounded-full bg-black transition-all dark:bg-white"
                    style={{ width: `${raioxProgress.pct}%` }}
                  />
                </div>
                <span className="shrink-0 text-xs font-bold text-neutral-600 dark:text-neutral-300">
                  {raioxProgress.answered}/{raioxProgress.total}
                  {raioxProgress.acc !== null ? ` • ${raioxProgress.acc}% acertos` : ''}
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    launchSimulado(
                      'Simulado Raio-X Cebraspe — 11 Assuntos PRF (110 q.)',
                      raioxSimuladoQuestions,
                      220 * 60,
                      true
                    )
                  }
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-black px-4 py-3 text-xs font-extrabold text-white shadow-xs transition hover:bg-neutral-800 active:scale-[0.99] sm:text-sm dark:bg-white dark:text-black dark:hover:bg-neutral-200"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Iniciar Simulado (110 q. • 3h40)
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onOpenRaioXInSolver(
                      'Simulado Raio-X Cebraspe — 11 Assuntos PRF',
                      '110 questões inéditas Certo/Errado • 10 por assunto • Comentário imediato',
                      raioxSimuladoQuestions
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-neutral-300 bg-white px-4 py-2.5 text-xs font-bold text-black transition hover:border-black active:scale-95 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:border-white"
                >
                  <ClipboardList className="h-4 w-4" />
                  Questão a Questão
                </button>

                {raioxProgress.answered > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmClearRaioX({
                        label: 'Simulado Raio-X Cebraspe (11 Assuntos PRF)',
                        questionIds: raioxSimuladoQuestions.map((q) => q.id),
                        answeredCount: raioxProgress.answered,
                      })
                    }
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-xs font-bold text-neutral-700 transition hover:border-rose-600 hover:bg-rose-50 hover:text-rose-700 active:scale-95 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-rose-500 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                    title="Limpar todas as respostas deste simulado"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Limpar
                  </button>
                )}
              </div>

              {/* Expandable Per-Topic Launchers */}
              <div className="border-t border-neutral-100 pt-3 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setShowRaioXTopics((v) => !v)}
                  className="flex w-full items-center justify-between text-xs font-bold text-neutral-700 transition hover:text-black dark:text-neutral-300 dark:hover:text-white"
                >
                  <span>Ou fazer por assunto específico (10 questões • 20 min cada)</span>
                  {showRaioXTopics ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>

                {showRaioXTopics && (
                  <div className="mt-3 space-y-3">
                    {raioxTopicsByDisc.map((grp) => (
                      <div key={grp.discipline} className="space-y-1.5">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                          {grp.discipline}
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {grp.topics.map((t) => (
                            <div
                              key={t.topic}
                              className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50/80 px-3 py-2.5 transition hover:border-black dark:border-neutral-800 dark:bg-neutral-900/60 dark:hover:border-white"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  launchSimulado(
                                    `${grp.discipline} • ${t.topic}`,
                                    t.items,
                                    20 * 60,
                                    true
                                  )
                                }
                                className="min-w-0 flex-1 text-left"
                              >
                                <p className="line-clamp-2 text-xs font-bold text-black dark:text-white">
                                  {t.topic}
                                </p>
                                <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                                  {t.items.length} q. C/E • {t.answered}/{t.items.length} feitas
                                </p>
                              </button>
                              <div className="flex shrink-0 items-center gap-1">
                                {t.answered > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmClearRaioX({
                                        label: `${grp.discipline} — ${t.topic}`,
                                        questionIds: t.items.map((q) => q.id),
                                        answeredCount: t.answered,
                                      })
                                    }
                                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-500 transition hover:border-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-400"
                                    title={`Limpar respostas de ${t.topic}`}
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    launchSimulado(
                                      `${grp.discipline} • ${t.topic}`,
                                      t.items,
                                      20 * 60,
                                      true
                                    )
                                  }
                                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-black px-2.5 text-[11px] font-bold text-white transition hover:bg-neutral-800 dark:bg-white dark:text-black"
                                >
                                  <Play className="h-3 w-3 fill-current" />
                                  Ir
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Confirm Clear Modal for Raio-X Simulado */}
        {confirmClearRaioX && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
            onClick={() => setConfirmClearRaioX(null)}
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
                      {confirmClearRaioX.answeredCount}{' '}
                      {confirmClearRaioX.answeredCount === 1 ? 'resposta' : 'respostas'}
                    </strong>{' '}
                    de <strong className="text-black dark:text-white">{confirmClearRaioX.label}</strong>{' '}
                    para você refazer do zero.
                  </p>
                </div>
              </div>
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClearRaioX(null)}
                  className="flex-1 rounded-xl border border-neutral-300 py-2.5 text-xs font-bold text-neutral-700 dark:border-neutral-700 dark:text-neutral-300"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearAnswers(confirmClearRaioX.questionIds);
                    setConfirmClearRaioX(null);
                  }}
                  className="flex-1 rounded-xl bg-rose-600 py-2.5 text-xs font-extrabold text-white transition hover:bg-rose-700"
                >
                  Limpar respostas
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Presets */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() =>
              startPreset('Simulado Oficial PRF (120 q.)', 55, 30, 35, 270, true)
            }
            className="group flex flex-col justify-between rounded-2xl border-2 border-black bg-white p-4 text-left shadow-xs transition hover:shadow-md active:scale-[0.99] dark:border-white dark:bg-neutral-950"
          >
            <div>
              <span className="inline-block rounded-lg bg-black px-2 py-0.5 text-[11px] font-extrabold text-white dark:bg-white dark:text-black">
                Padrão Edital PRF
              </span>
              <h2 className="mt-2 text-base font-extrabold text-black dark:text-white">
                Simulado Completo
              </h2>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                120 questões C/E • 55 Bloco 1, 30 Trânsito, 35 Direitos • 4h30
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-black dark:text-white">
              <Play className="h-3.5 w-3.5 fill-current" /> Iniciar agora
            </span>
          </button>

          <button
            type="button"
            onClick={() => startPreset('Mini Simulado PRF (30 q.)', 14, 8, 8, 60, true)}
            className="group flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-4 text-left shadow-xs transition hover:border-black hover:shadow-md active:scale-[0.99] dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white"
          >
            <div>
              <span className="inline-block rounded-lg bg-neutral-100 px-2 py-0.5 text-[11px] font-extrabold text-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
                Equilibrado
              </span>
              <h2 className="mt-2 text-base font-extrabold text-black dark:text-white">
                Mini Simulado
              </h2>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                30 questões C/E distribuídas nos 3 blocos • 60 min
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-neutral-800 group-hover:text-black dark:text-neutral-200 dark:group-hover:text-white">
              <Play className="h-3.5 w-3.5 fill-current" /> Iniciar agora
            </span>
          </button>

          <button
            type="button"
            onClick={() => startPreset('Sprint Rápido PRF (15 q.)', 7, 4, 4, 25, true)}
            className="group flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-4 text-left shadow-xs transition hover:border-black hover:shadow-md active:scale-[0.99] dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white"
          >
            <div>
              <span className="inline-block rounded-lg bg-neutral-100 px-2 py-0.5 text-[11px] font-extrabold text-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
                Treino Mobile
              </span>
              <h2 className="mt-2 text-base font-extrabold text-black dark:text-white">
                Sprint 15 Questões
              </h2>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                15 questões C/E para resolver em qualquer pausa • 25 min
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-neutral-800 group-hover:text-black dark:text-neutral-200 dark:group-hover:text-white">
              <Play className="h-3.5 w-3.5 fill-current" /> Iniciar agora
            </span>
          </button>
        </div>

        {/* Custom Builder */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
          <h2 className="text-base font-extrabold text-black dark:text-white">
            Montar Simulado Personalizado
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            Escolha um bloco, disciplina específica, quantidade de questões e regra de pontuação.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-neutral-600 dark:text-neutral-300">
                Bloco ou Disciplina
              </label>
              <select
                value={customScope}
                onChange={(e) => setCustomScope(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
              >
                <option value="all">Todas as Disciplinas (Geral)</option>
                <option value="Bloco I">Todo o Bloco 1 (Básicos)</option>
                <option value="Bloco II">Todo o Bloco 2 (Legislação de Trânsito)</option>
                <option value="Bloco III">Todo o Bloco 3 (Direitos)</option>
                <optgroup label="Disciplinas Individuais">
                  {disciplines.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.total} q.)
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-neutral-600 dark:text-neutral-300">
                Quantidade de Questões: <span className="font-extrabold text-black dark:text-white">{customCount}</span>
              </label>
              <input
                type="range"
                min={10}
                max={120}
                step={5}
                value={customCount}
                onChange={(e) => setCustomCount(Number(e.target.value))}
                className="mt-2 w-full accent-black dark:accent-white"
              />
              <div className="flex justify-between text-[11px] text-neutral-400">
                <span>10</span>
                <span>30</span>
                <span>60</span>
                <span>120</span>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-neutral-600 dark:text-neutral-300">
                Modalidade
              </label>
              <select
                value={customType}
                onChange={(e) =>
                  setCustomType(e.target.value as 'all' | 'certo_errado' | 'multipla_escolha')
                }
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-white"
              >
                <option value="all">Todas (C/E e Múltipla Escolha)</option>
                <option value="certo_errado">Somente Certo / Errado</option>
                <option value="multipla_escolha">Somente Múltipla Escolha</option>
              </select>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-neutral-700 dark:text-neutral-300">
              <input
                type="checkbox"
                checked={customCebraspe}
                onChange={(e) => setCustomCebraspe(e.target.checked)}
                className="h-4 w-4 rounded accent-black dark:accent-white"
              />
              <span>
                <strong>Regra CEBRASPE:</strong> 1 questão errada anula 1 questão certa (deixar em branco = 0)
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-neutral-700 dark:text-neutral-300">
              <input
                type="checkbox"
                checked={onlyUnanswered}
                onChange={(e) => setOnlyUnanswered(e.target.checked)}
                className="h-4 w-4 rounded accent-black dark:accent-white"
              />
              <span>Priorizar apenas questões ainda não resolvidas</span>
            </label>
          </div>

          {setupError && (
            <p className="mt-3 rounded-xl bg-neutral-100 px-3 py-2 text-xs font-semibold text-black dark:bg-neutral-900 dark:text-white">
              {setupError}
            </p>
          )}

          <button
            type="button"
            onClick={startCustom}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-black py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-neutral-800 active:scale-[0.99] dark:bg-white dark:text-black dark:hover:bg-neutral-200"
          >
            <Play className="h-4 w-4 fill-current" />
            Gerar e Iniciar Simulado
          </button>
        </div>
      </div>
    );
  }

  // =================== RUNNING VIEW ===================
  if (phase === 'running' && simulado) {
    const q = simulado.items[idx];
    const selected = choices[q.id] || null;
    const answeredCount = Object.keys(choices).length;

    const toggleChoice = (val: string) => {
      setChoices((prev) => {
        const next = { ...prev };
        if (next[q.id] === val) {
          delete next[q.id];
        } else {
          next[q.id] = val;
        }
        return next;
      });
    };

    return (
      <div className="mx-auto w-full max-w-3xl pb-24 md:pb-10">
        {/* Exam Top Strip */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-black px-3.5 py-2.5 text-white shadow-md dark:border dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-xs font-extrabold ${
                secondsLeft < 300
                  ? 'bg-rose-600 text-white'
                  : 'bg-white/15 text-white'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              {formatClock(secondsLeft)}
            </span>
            <span className="text-xs font-semibold text-neutral-300">
              {idx + 1}/{simulado.items.length} •{' '}
              <span className="text-white">{answeredCount} resp.</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowGrid(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/25"
            >
              <Grid className="h-3.5 w-3.5" />
              Grade
            </button>
            <button
              type="button"
              onClick={finishSimulado}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold text-black hover:bg-neutral-200"
            >
              <Flag className="h-3.5 w-3.5" />
              Entregar
            </button>
          </div>
        </div>

        {/* Question Card */}
        <article className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
          <div className="border-b border-neutral-100 bg-neutral-50 px-4 py-3 dark:border-neutral-800 dark:bg-neutral-900/60">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-lg bg-black px-2 py-0.5 text-[11px] font-extrabold text-white dark:bg-white dark:text-black">
                Item {idx + 1}
              </span>
              <span className="rounded-lg border border-neutral-300 bg-white px-2 py-0.5 text-[11px] font-bold text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100">
                {q.discipline}
              </span>
              <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                {q.topic}
              </span>
            </div>
          </div>

          <div className="space-y-4 p-4 sm:p-6">
            {(q.baseText || q.baseImages?.length) && (
              <div className="overflow-hidden rounded-xl border border-neutral-300 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900/70">
                <button
                  type="button"
                  onClick={() => setShowBaseText((v) => !v)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left"
                >
                  <span className="flex items-center gap-2 text-xs font-bold text-black dark:text-white">
                    <FileText className="h-4 w-4" /> Texto de Apoio
                  </span>
                  {showBaseText ? (
                    <ChevronUp className="h-4 w-4 text-neutral-600" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-neutral-600" />
                  )}
                </button>
                {showBaseText && (
                  <div className={`space-y-2 border-t border-neutral-200 px-3.5 py-3 text-neutral-800 dark:border-neutral-800 dark:text-neutral-200 ${fontClass}`}>
                    {q.baseImages?.map((src) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => onZoomImage(src)}
                        className="mx-auto block rounded-xl border bg-white p-2"
                      >
                        <img src={src} alt="Apoio" className="max-h-60 object-contain" />
                      </button>
                    ))}
                    {q.baseText &&
                      q.baseText.split('\n\n').map((p, i) => <p key={i}>{p}</p>)}
                  </div>
                )}
              </div>
            )}

            {q.images && q.images.length > 0 && (
              <div className="flex flex-wrap justify-center gap-3">
                {q.images.map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => onZoomImage(src)}
                    className="rounded-xl border border-neutral-200 bg-white p-2 shadow-xs"
                  >
                    <img src={src} alt="Figura" className="max-h-64 object-contain" />
                    <span className="mt-1 flex items-center justify-center gap-1 text-[11px] text-neutral-500">
                      <ZoomIn className="h-3 w-3" /> Ampliar
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className={`space-y-3 text-neutral-900 dark:text-neutral-100 ${fontClass}`}>
              {q.statement.split('\n\n').map((p, i) => (
                <p key={i} className="whitespace-pre-line">
                  {p}
                </p>
              ))}
            </div>

            <div className="pt-2">
              {q.type === 'certo_errado' ? (
                <div className="grid grid-cols-2 gap-3">
                  {(['CERTO', 'ERRADO'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleChoice(opt)}
                      className={`min-h-[54px] rounded-xl border-2 text-sm font-extrabold transition ${
                        selected === opt
                          ? 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                          : 'border-neutral-200 bg-white text-neutral-900 hover:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:border-white'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {q.options?.map((opt) => (
                    <button
                      key={opt.letter}
                      type="button"
                      onClick={() => toggleChoice(opt.letter)}
                      className={`flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left transition ${
                        selected === opt.letter
                          ? 'border-black bg-neutral-100 dark:border-white dark:bg-neutral-800'
                          : 'border-neutral-200 bg-white hover:border-black dark:border-neutral-800 dark:bg-neutral-900/70 dark:hover:border-white'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                          selected === opt.letter
                            ? 'bg-black text-white dark:bg-white dark:text-black'
                            : 'bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200'
                        }`}
                      >
                        {opt.letter}
                      </span>
                      <span className={`text-neutral-900 dark:text-neutral-100 ${fontClass}`}>
                        {opt.text}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {simulado.cebraspeRule && (
                <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  <ShieldAlert className="h-3.5 w-3.5 text-neutral-700 dark:text-neutral-300" />
                  {selected
                    ? 'Toque novamente na opção marcada para deixar em branco.'
                    : 'Em branco (0 pontos). Regra CEBRASPE ativa: 1 errada anula 1 certa.'}
                </p>
              )}
            </div>
          </div>
        </article>

        {/* Bottom Exam Nav */}
        <div className="fixed inset-x-0 bottom-[62px] z-30 border-t border-neutral-200 bg-white/95 px-3 py-2.5 backdrop-blur-md md:static md:mt-4 md:rounded-2xl md:border md:px-4 dark:border-neutral-800 dark:bg-neutral-950/95">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => {
                setIdx(idx - 1);
                setShowBaseText(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex h-11 items-center gap-1 rounded-xl border border-neutral-300 bg-white px-4 text-xs font-bold text-black disabled:opacity-35 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            >
              <ChevronLeft className="h-4 w-4" /> Anterior
            </button>

            {idx < simulado.items.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  setIdx(idx + 1);
                  setShowBaseText(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-black px-5 text-sm font-extrabold text-white dark:bg-white dark:text-black"
              >
                Próxima <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={finishSimulado}
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-black px-5 text-sm font-extrabold text-white dark:bg-white dark:text-black"
              >
                <Flag className="h-4 w-4" /> Entregar Simulado
              </button>
            )}
          </div>
        </div>

        {/* Question Grid Drawer */}
        {showGrid && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:p-4"
            onClick={() => setShowGrid(false)}
          >
            <div
              className="max-h-[82vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-neutral-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-neutral-800 dark:bg-neutral-950"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-black dark:text-white">
                  Cartão de Respostas ({answeredCount}/{simulado.items.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGrid(false)}
                  className="rounded-full p-1 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
                {simulado.items.map((item, i) => {
                  const ans = choices[item.id];
                  const isCur = i === idx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setIdx(i);
                        setShowGrid(false);
                        setShowBaseText(false);
                      }}
                      className={`flex h-10 flex-col items-center justify-center rounded-xl text-xs font-bold transition ${
                        isCur
                          ? 'ring-2 ring-black ring-offset-2 dark:ring-white dark:ring-offset-neutral-950'
                          : ''
                      } ${
                        ans
                          ? 'bg-black text-white dark:bg-white dark:text-black'
                          : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400'
                      }`}
                    >
                      <span>{i + 1}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =================== RESULTS VIEW ===================
  if (phase === 'finished' && simulado && results) {
    const reviewItems = simulado.items
      .map((q, i) => ({ q, i, sel: choices[q.id] || null }))
      .filter((row) => {
        if (reviewFilter === 'wrong') return row.sel !== null && row.sel !== row.q.answer;
        if (reviewFilter === 'blank') return row.sel === null;
        return true;
      });

    return (
      <div className="mx-auto w-full max-w-3xl space-y-5 pb-10">
        {/* Score Banner */}
        <div className="rounded-2xl border border-neutral-800 bg-black p-5 text-white shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-neutral-400">{simulado.title}</p>
              <h1 className="mt-0.5 text-2xl font-extrabold">Resultado do Simulado</h1>
            </div>
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-black hover:bg-neutral-200"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Novo Simulado
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-white/15 bg-white/10 p-3">
              <p className="text-[11px] text-neutral-300">
                {simulado.cebraspeRule ? 'Nota Líquida' : 'Pontuação'}
              </p>
              <p className="mt-0.5 text-2xl font-extrabold text-white">
                {results.netScore}
                <span className="text-xs font-normal text-neutral-400">/{results.total}</span>
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-[11px] text-neutral-300">Acertos</p>
              <p className="mt-0.5 text-2xl font-extrabold text-emerald-400">{results.correct}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-[11px] text-neutral-300">Erros</p>
              <p className="mt-0.5 text-2xl font-extrabold text-rose-400">{results.wrong}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-[11px] text-neutral-300">Em Branco / Tempo</p>
              <p className="mt-0.5 text-lg font-extrabold text-white">
                {results.blank}{' '}
                <span className="text-xs font-normal text-neutral-400">• {formatClock(elapsedSeconds)}</span>
              </p>
            </div>
          </div>
        </div>

        {/* By Discipline */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
          <h2 className="mb-3 text-sm font-extrabold text-black dark:text-white">
            Desempenho por Disciplina
          </h2>
          <div className="space-y-2.5">
            {results.byDisc.map((d) => {
              const discAcc =
                d.correct + d.wrong > 0
                  ? Math.round((d.correct / (d.correct + d.wrong)) * 100)
                  : 0;
              return (
                <div key={d.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-neutral-900 dark:text-neutral-100">{d.name}</span>
                    <span className="text-neutral-500 dark:text-neutral-400">
                      <strong className="text-emerald-600 dark:text-emerald-400">{d.correct}✓</strong>{' '}
                      <strong className="text-rose-600 dark:text-rose-400">{d.wrong}✗</strong>{' '}
                      {d.blank > 0 && <span>{d.blank}○</span>} ({discAcc}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                    <div
                      className="h-full rounded-full bg-black dark:bg-white"
                      style={{ width: `${(d.correct / d.total) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Answer Key Review */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-black dark:text-white">
              Gabarito do Simulado
            </h2>
            <div className="flex gap-1.5">
              {(
                [
                  ['all', `Todas (${results.total})`],
                  ['wrong', `Erradas (${results.wrong})`],
                  ['blank', `Branco (${results.blank})`],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setReviewFilter(k)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    reviewFilter === k
                      ? 'bg-black text-white dark:bg-white dark:text-black'
                      : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-900 dark:text-neutral-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {reviewItems.map(({ q, i, sel }) => {
              const ok = sel === q.answer;
              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-neutral-200 p-3.5 dark:border-neutral-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-extrabold text-black dark:text-white">
                        #{i + 1}
                      </span>
                      <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] font-semibold text-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
                        {q.discipline}
                      </span>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        {q.topic}
                      </span>
                    </div>
                    {sel === null ? (
                      <MinusCircle className="h-4 w-4 shrink-0 text-neutral-400" />
                    ) : ok ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                    )}
                  </div>
                  <p className="mt-2 line-clamp-3 text-xs text-neutral-700 dark:text-neutral-300">
                    {q.statement}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
                    <div className="flex flex-wrap gap-3">
                      <span className="text-black dark:text-white">
                        Gabarito: {q.answer}
                      </span>
                      <span className="text-neutral-500 dark:text-neutral-400">
                        Sua resposta: {sel || 'Em branco'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSummaryId(expandedSummaryId === q.id ? null : q.id)
                      }
                      className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-[11px] font-bold text-black transition hover:bg-black hover:text-white dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-white dark:hover:text-black"
                    >
                      {expandedSummaryId === q.id ? 'Ocultar comentário' : 'Ver comentário'}
                    </button>
                  </div>
                  {expandedSummaryId === q.id && (
                    <div className="mt-3">
                      <QuestionSummaryCard question={q} fontSize={fontSize} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
