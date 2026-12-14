import { useState, useMemo, useEffect } from 'react';
import {
  BookMarked,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Scale,
  Search,
  Copy,
  Check,
  Printer,
  FileText,
  Layers,
  PenLine,
  ShieldAlert,
  RotateCcw,
  Lightbulb,
} from 'lucide-react';
import type { AnswerRecord, ErrorHistoryEntry, FontSize, Question } from '../types';
import {
  buildRevisionTree,
  exportTopicSummaryMarkdown,
  type RevisionSubjectGroup,
  type RevisionTopicGroup,
} from '../utils/revisionEngine';

interface RevisionsViewProps {
  allQuestions: Question[];
  answers: Record<string, AnswerRecord>;
  errorHistory: Record<string, ErrorHistoryEntry>;
  revisionReviewed: Record<string, number>;
  revisionNotes: Record<string, string>;
  fontSize: FontSize;
  onToggleReviewed: (questionId: string) => void;
  onMarkTopicReviewed: (questionIds: string[], markAsReviewed: boolean) => void;
  onSaveRevisionNote: (key: string, text: string) => void;
}

type StatusScope = 'all' | 'active' | 'mastered';
type ViewMode = 'diagnostic' | 'notebook';

const BODY_FONT: Record<FontSize, string> = {
  sm: 'text-[13px] leading-relaxed',
  md: 'text-[14.5px] leading-[1.7]',
  lg: 'text-[16px] leading-[1.75]',
};

function formatShortDate(ts?: number): string {
  if (!ts) return '';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export function RevisionsView({
  allQuestions,
  answers,
  errorHistory,
  revisionReviewed,
  revisionNotes,
  fontSize,
  onToggleReviewed,
  onMarkTopicReviewed,
  onSaveRevisionNote,
}: RevisionsViewProps) {
  const fullTree = useMemo(
    () => buildRevisionTree(allQuestions, answers, errorHistory, revisionReviewed),
    [allQuestions, answers, errorHistory, revisionReviewed]
  );

  const [search, setSearch] = useState('');
  const [statusScope, setStatusScope] = useState<StatusScope>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('diagnostic');
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});
  const [selectedTopicKey, setSelectedTopicKey] = useState<string | null>(null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [copied, setCopied] = useState(false);
  const [openPointNotes, setOpenPointNotes] = useState<Record<string, boolean>>({});

  // Filtra a árvore por busca e status
  const filteredTree: RevisionSubjectGroup[] = useMemo(() => {
    const q = search.trim().toLowerCase();
    const out: RevisionSubjectGroup[] = [];

    for (const subj of fullTree) {
      const matchedTopics: RevisionTopicGroup[] = [];

      for (const topic of subj.topics) {
        const filteredPoints = topic.points.filter((p) => {
          if (statusScope === 'active' && p.mastered) return false;
          if (statusScope === 'mastered' && !p.mastered) return false;
          if (!q) return true;
          const haystack = `${subj.subjectName} ${topic.topic} ${p.conceptTitle} ${p.whyYouMissed} ${p.coreRule} ${p.watchOut || ''} ${p.legalRefs.join(' ')}`.toLowerCase();
          return haystack.includes(q);
        });

        if (filteredPoints.length > 0) {
          const activeCount = filteredPoints.filter((p) => !p.mastered).length;
          const masteredCount = filteredPoints.length - activeCount;
          const reviewedCount = filteredPoints.filter((p) => Boolean(p.reviewedAt)).length;
          const recurrentCount = filteredPoints.filter((p) => p.wrongCount >= 2).length;
          matchedTopics.push({
            ...topic,
            points: filteredPoints,
            activeCount,
            masteredCount,
            reviewedCount,
            recurrentCount,
          });
        }
      }

      if (matchedTopics.length > 0) {
        out.push({
          ...subj,
          topics: matchedTopics,
          totalPoints: matchedTopics.reduce((s, t) => s + t.points.length, 0),
          activePoints: matchedTopics.reduce((s, t) => s + t.activeCount, 0),
          masteredPoints: matchedTopics.reduce((s, t) => s + t.masteredCount, 0),
          reviewedPoints: matchedTopics.reduce((s, t) => s + t.reviewedCount, 0),
        });
      }
    }

    return out;
  }, [fullTree, search, statusScope]);

  // Garante todas as matérias expandidas por padrão e seleciona o primeiro tópico disponível
  useEffect(() => {
    if (fullTree.length === 0) {
      setSelectedTopicKey(null);
      return;
    }

    setExpandedSubjects((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const s of fullTree) {
        if (next[s.subjectId] === undefined) {
          next[s.subjectId] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [fullTree]);

  useEffect(() => {
    const allFilteredTopics = filteredTree.flatMap((s) => s.topics);
    if (allFilteredTopics.length === 0) {
      setSelectedTopicKey(null);
      return;
    }
    if (!selectedTopicKey || !allFilteredTopics.some((t) => t.topicKey === selectedTopicKey)) {
      setSelectedTopicKey(allFilteredTopics[0].topicKey);
    }
  }, [filteredTree, selectedTopicKey]);

  const selectedTopic: RevisionTopicGroup | null = useMemo(() => {
    if (!selectedTopicKey) return null;
    for (const s of filteredTree) {
      const found = s.topics.find((t) => t.topicKey === selectedTopicKey);
      if (found) return found;
    }
    return null;
  }, [filteredTree, selectedTopicKey]);

  const totals = useMemo(() => {
    const subjects = fullTree.length;
    const topics = fullTree.reduce((s, x) => s + x.topics.length, 0);
    const totalPoints = fullTree.reduce((s, x) => s + x.totalPoints, 0);
    const activePoints = fullTree.reduce((s, x) => s + x.activePoints, 0);
    const masteredPoints = fullTree.reduce((s, x) => s + x.masteredPoints, 0);
    const reviewedPoints = fullTree.reduce((s, x) => s + x.reviewedPoints, 0);
    return { subjects, topics, totalPoints, activePoints, masteredPoints, reviewedPoints };
  }, [fullTree]);

  const toggleSubject = (subjectId: string) => {
    setExpandedSubjects((prev) => ({ ...prev, [subjectId]: !prev[subjectId] }));
  };

  const handleSelectTopic = (topicKey: string) => {
    setSelectedTopicKey(topicKey);
    setMobileShowDetail(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyMarkdown = async () => {
    if (!selectedTopic) return;
    const md = exportTopicSummaryMarkdown(selectedTopic, revisionNotes[selectedTopic.topicKey]);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // fallback silencioso
    }
  };

  const handlePrintTopic = () => {
    if (!selectedTopic) return;
    const note = revisionNotes[selectedTopic.topicKey] || '';
    const win = window.open('', '_blank', 'width=900,height=720');
    if (!win) return;

    const escapeHtml = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br/>');

    const pointsHtml = selectedTopic.points
      .map(
        (p, idx) => `
      <div class="card">
        <div class="card-head">
          <h3>${idx + 1}. ${escapeHtml(p.conceptTitle)}</h3>
          <span class="tag">${p.mastered ? 'Superado' : p.wrongCount >= 2 ? `Reincidente ${p.wrongCount}x` : 'Em reforço'}</span>
        </div>
        <div class="why"><strong>Por que houve erro:</strong> ${escapeHtml(p.whyYouMissed)}</div>
        <div class="rule"><strong>O que fixar:</strong> ${escapeHtml(p.coreRule)}</div>
        ${p.watchOut ? `<div class="warn"><strong>Não confundir:</strong> ${escapeHtml(p.watchOut)}</div>` : ''}
        ${p.legalRefs.length ? `<div class="refs">Base legal: ${p.legalRefs.map(escapeHtml).join(' · ')}</div>` : ''}
      </div>`
      )
      .join('');

    win.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8"/>
  <title>Revisão — ${escapeHtml(selectedTopic.subjectName)} · ${escapeHtml(selectedTopic.topic)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111; max-width: 780px; margin: 32px auto; padding: 0 20px; line-height: 1.6; }
    .eyebrow { font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #666; font-weight: 700; }
    h1 { font-size: 24px; margin: 4px 0 8px; }
    .meta { font-size: 12px; color: #555; margin-bottom: 20px; padding-bottom: 14px; border-bottom: 2px solid #111; }
    .card { border: 1px solid #d4d4d8; border-radius: 10px; padding: 14px 16px; margin-bottom: 14px; break-inside: avoid; }
    .card-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 8px; }
    .card-head h3 { margin: 0; font-size: 15px; }
    .tag { font-size: 10px; font-weight: 700; text-transform: uppercase; border: 1px solid #111; padding: 2px 8px; border-radius: 999px; white-space: nowrap; }
    .why { background: #f4f4f5; padding: 8px 10px; border-left: 3px solid #111; font-size: 13px; margin-bottom: 8px; }
    .rule { font-size: 13.5px; margin-bottom: 6px; }
    .warn { background: #fafafa; border: 1px dashed #52525b; padding: 8px 10px; font-size: 12.5px; margin-top: 8px; }
    .refs { font-size: 11.5px; color: #52525b; margin-top: 8px; font-weight: 600; }
    .notes { margin-top: 24px; border-top: 1px solid #d4d4d8; padding-top: 14px; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>
  <div class="eyebrow">${escapeHtml(selectedTopic.subjectName)} · ${escapeHtml(selectedTopic.bloco)}</div>
  <h1>${escapeHtml(selectedTopic.topic)}</h1>
  <div class="meta">Caderno de Revisão Direcionada pelos Erros · ${selectedTopic.points.length} pontos de síntese (${selectedTopic.activeCount} em reforço, ${selectedTopic.masteredCount} superados)</div>
  ${pointsHtml}
  ${note.trim() ? `<div class="notes"><h3>Minhas Anotações e Mnemônicos</h3><p>${escapeHtml(note)}</p></div>` : ''}
  <script>window.onload = () => window.print();</script>
</body>
</html>`);
    win.document.close();
  };

  // Estado vazio elegante — quando ainda não há erros registrados
  if (fullTree.length === 0) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
          <div className="bg-black px-6 py-7 text-white dark:bg-white dark:text-black sm:px-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider dark:border-black/15 dark:bg-black/10">
              <BookMarked className="h-3.5 w-3.5" />
              Caderno Dinâmico de Revisões
            </div>
            <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">
              Seus resumos nascem automaticamente dos seus erros
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-neutral-300 dark:text-neutral-700">
              Sem questões repetidas aqui — apenas resumos cirúrgicos, organizados por matéria geral e
              fragmentados por tópico, explicando o porquê de cada erro e exatamente o que você precisa
              fixar para voltar e acertar.
            </p>
          </div>

          <div className="p-6 sm:p-8">
            <p className="text-xs font-extrabold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Como sua árvore de revisões vai crescer automaticamente
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900/60">
                <div className="flex items-center gap-2 text-sm font-extrabold text-neutral-900 dark:text-white">
                  <Layers className="h-4 w-4" />
                  Língua Portuguesa
                </div>
                <div className="mt-3 space-y-2 border-l-2 border-neutral-300 pl-3.5 dark:border-neutral-700">
                  <div className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-neutral-800 dark:bg-neutral-950">
                    <p className="font-bold text-neutral-900 dark:text-white">Tipologias e Gêneros Textuais</p>
                    <p className="mt-0.5 text-neutral-500 dark:text-neutral-400">
                      Resumo automático gerado ao errar pontos de tipologia
                    </p>
                  </div>
                  <div className="rounded-xl border border-dashed border-neutral-300 bg-white/70 px-3 py-2 text-xs dark:border-neutral-700 dark:bg-neutral-950/60">
                    <p className="font-bold text-neutral-700 dark:text-neutral-300">+ Crase (adicionado depois)</p>
                    <p className="mt-0.5 text-neutral-500 dark:text-neutral-400">
                      Se errar crase mais tarde, entra automaticamente aqui dentro
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900/60">
                <div className="flex items-center gap-2 text-sm font-extrabold text-neutral-900 dark:text-white">
                  <Lightbulb className="h-4 w-4" />
                  O que entra em cada resumo
                </div>
                <ul className="mt-3 space-y-2.5 text-xs text-neutral-700 dark:text-neutral-300">
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-black text-[10px] font-bold text-white dark:bg-white dark:text-black">
                      1
                    </span>
                    <span>
                      <strong>Diagnóstico do erro:</strong> o que gerou a confusão conceitual na hora da resposta.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-black text-[10px] font-bold text-white dark:bg-white dark:text-black">
                      2
                    </span>
                    <span>
                      <strong>Regra de ouro:</strong> explicação teórica limpa, sem cara de questão, com base legal destacada.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-black text-[10px] font-bold text-white dark:bg-white dark:text-black">
                      3
                    </span>
                    <span>
                      <strong>Não confundir:</strong> alerta direto sobre exceções e armadilhas para você acertar na próxima tentativa.
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-neutral-200 bg-white px-4 py-3.5 text-center text-xs font-medium text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400">
              Você ainda não possui erros registrados. Assim que errar qualquer questão em{' '}
              <strong className="text-neutral-900 dark:text-white">Edital & Blocos</strong>,{' '}
              <strong className="text-neutral-900 dark:text-white">Matérias</strong> ou{' '}
              <strong className="text-neutral-900 dark:text-white">Simulados</strong>, sua revisão será criada aqui instantaneamente.
            </div>
          </div>
        </div>
      </div>
    );
  }

  const allSelectedReviewed =
    selectedTopic !== null &&
    selectedTopic.points.length > 0 &&
    selectedTopic.points.every((p) => Boolean(p.reviewedAt));

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Cabeçalho Global da Área de Revisões */}
      <header className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-neutral-950 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-black px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white dark:bg-white dark:text-black">
              <BookMarked className="h-3 w-3" />
              Caderno de Revisões
            </div>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 dark:text-white">
              Resumos Direcionados pelos seus Erros
            </h1>
            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400 sm:text-sm">
              Fragmentado automaticamente por matéria geral e tópico. Somente diagnóstico conceitual e
              síntese teórica para blindar seus pontos fracos.
            </p>
          </div>

          {/* KPIs compactos */}
          <div className="grid grid-cols-3 gap-2.5 sm:flex sm:gap-3">
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-center dark:border-neutral-800 dark:bg-neutral-900">
              <p className="text-lg font-black text-neutral-950 dark:text-white">{totals.subjects}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                {totals.subjects === 1 ? 'Matéria' : 'Matérias'}
              </p>
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-center dark:border-neutral-800 dark:bg-neutral-900">
              <p className="text-lg font-black text-neutral-950 dark:text-white">{totals.topics}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                {totals.topics === 1 ? 'Tópico' : 'Tópicos'}
              </p>
            </div>
            <div className="rounded-2xl border border-neutral-900 bg-black px-3.5 py-2.5 text-center text-white dark:border-white dark:bg-white dark:text-black">
              <p className="text-lg font-black">{totals.activePoints}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                Em reforço
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Layout Mestre-Detalhe: Árvore à esquerda + Caderno de Resumo à direita */}
      <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
        {/* COLUNA ESQUERDA: Árvore de Matérias -> Tópicos */}
        <aside
          className={`space-y-3 ${mobileShowDetail ? 'hidden lg:block' : 'block'}`}
          aria-label="Matérias e tópicos para revisão"
        >
          {/* Busca + Filtro */}
          <div className="rounded-2xl border border-neutral-200 bg-white p-3.5 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar matéria, tópico ou regra..."
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2 pl-9 pr-3 text-xs font-medium text-neutral-900 placeholder:text-neutral-400 focus:border-black focus:bg-white focus:outline-none dark:border-neutral-800 dark:bg-neutral-900 dark:text-white dark:focus:border-white"
              />
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'all', label: `Todos (${totals.totalPoints})` },
                  { id: 'active', label: `Reforço (${totals.activePoints})` },
                  { id: 'mastered', label: `Superados (${totals.masteredPoints})` },
                ] as const
              ).map((tab) => {
                const active = statusScope === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusScope(tab.id)}
                    className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? 'bg-black text-white dark:bg-white dark:text-black'
                        : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lista Hierárquica de Matérias Gerais -> Tópicos */}
          <div className="space-y-2.5">
            {filteredTree.length === 0 ? (
              <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-center text-xs text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400">
                Nenhum ponto de revisão encontrado para esse filtro.
              </div>
            ) : (
              filteredTree.map((subj) => {
                const isOpen = expandedSubjects[subj.subjectId] ?? true;
                const progressPct =
                  subj.totalPoints > 0
                    ? Math.round(
                        ((subj.masteredPoints + subj.reviewedPoints * 0.5) /
                          (subj.totalPoints * 1.5)) *
                          100
                      )
                    : 0;

                return (
                  <div
                    key={subj.subjectId}
                    className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs dark:border-neutral-800 dark:bg-neutral-950"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSubject(subj.subjectId)}
                      className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition hover:bg-neutral-50 dark:hover:bg-neutral-900/70"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {isOpen ? (
                            <ChevronDown className="h-4 w-4 shrink-0 text-neutral-500" />
                          ) : (
                            <ChevronRight className="h-4 w-4 shrink-0 text-neutral-500" />
                          )}
                          <span className="truncate text-sm font-extrabold text-neutral-950 dark:text-white">
                            {subj.subjectName}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 pl-6 text-[11px] text-neutral-500 dark:text-neutral-400">
                          <span>
                            {subj.topics.length} {subj.topics.length === 1 ? 'tópico' : 'tópicos'}
                          </span>
                          <span>·</span>
                          <span>
                            {subj.activePoints > 0
                              ? `${subj.activePoints} em reforço`
                              : 'Tudo superado'}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                          subj.activePoints > 0
                            ? 'bg-black text-white dark:bg-white dark:text-black'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        }`}
                      >
                        {subj.totalPoints}
                      </span>
                    </button>

                    {/* Barra sutil de consolidação da matéria */}
                    <div className="h-0.5 w-full bg-neutral-100 dark:bg-neutral-900">
                      <div
                        className="h-full bg-neutral-900 transition-all dark:bg-white"
                        style={{ width: `${Math.min(100, progressPct)}%` }}
                      />
                    </div>

                    {isOpen && (
                      <div className="space-y-1 border-t border-neutral-100 bg-neutral-50/70 p-2 dark:border-neutral-900 dark:bg-black/30">
                        {subj.topics.map((topic) => {
                          const isSelected = selectedTopic?.topicKey === topic.topicKey;
                          const allDone = topic.activeCount === 0;
                          return (
                            <button
                              key={topic.topicKey}
                              type="button"
                              onClick={() => handleSelectTopic(topic.topicKey)}
                              className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition ${
                                isSelected
                                  ? 'bg-black text-white shadow-xs dark:bg-white dark:text-black'
                                  : 'text-neutral-700 hover:bg-white hover:shadow-2xs dark:text-neutral-300 dark:hover:bg-neutral-900'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <p className="line-clamp-2 text-xs font-bold leading-snug">
                                  {topic.topic}
                                </p>
                                <div
                                  className={`mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold ${
                                    isSelected
                                      ? 'text-neutral-300 dark:text-neutral-600'
                                      : 'text-neutral-500 dark:text-neutral-400'
                                  }`}
                                >
                                  <span>
                                    {topic.points.length}{' '}
                                    {topic.points.length === 1 ? 'ponto' : 'pontos'}
                                  </span>
                                  {topic.recurrentCount > 0 && (
                                    <span
                                      className={`rounded px-1.5 py-0.2 ${
                                        isSelected
                                          ? 'bg-white/20 text-white dark:bg-black/15 dark:text-black'
                                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                      }`}
                                    >
                                      {topic.recurrentCount} reinc.
                                    </span>
                                  )}
                                  {allDone && (
                                    <span
                                      className={
                                        isSelected
                                          ? 'text-emerald-300 dark:text-emerald-700'
                                          : 'text-emerald-600 dark:text-emerald-400'
                                      }
                                    >
                                      · Superado ✓
                                    </span>
                                  )}
                                </div>
                              </div>
                              <ChevronRight
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  isSelected ? 'opacity-90' : 'opacity-40'
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* COLUNA DIREITA: Caderno de Resumo do Tópico Selecionado */}
        <section
          className={`min-w-0 space-y-4 ${mobileShowDetail ? 'block' : 'hidden lg:block'}`}
          aria-label="Resumo do tópico selecionado"
        >
          {selectedTopic ? (
            <>
              {/* Botão Voltar no mobile */}
              <button
                type="button"
                onClick={() => setMobileShowDetail(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-bold text-neutral-800 shadow-2xs dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-200 lg:hidden"
              >
                <ChevronLeft className="h-4 w-4" />
                Voltar às matérias
              </button>

              {/* Cabeçalho Editorial do Tópico */}
              <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
                <div className="border-b border-neutral-200 bg-neutral-950 px-5 py-5 text-white dark:border-neutral-800 dark:bg-neutral-900 sm:px-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                      <span className="text-white">{selectedTopic.subjectName}</span>
                      <span>·</span>
                      <span>{selectedTopic.bloco}</span>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                        selectedTopic.activeCount === 0
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : selectedTopic.recurrentCount > 0
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-white/15 text-white'
                      }`}
                    >
                      {selectedTopic.activeCount === 0
                        ? 'Tópico Superado'
                        : selectedTopic.recurrentCount > 0
                          ? 'Atenção Prioritária'
                          : 'Em Consolidação'}
                    </span>
                  </div>

                  <h2 className="mt-2 text-xl font-black tracking-tight sm:text-2xl">
                    {selectedTopic.topic}
                  </h2>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-300">
                    <span>
                      <strong className="text-white">{selectedTopic.points.length}</strong>{' '}
                      {selectedTopic.points.length === 1
                        ? 'ponto de revisão'
                        : 'pontos de revisão'}
                    </span>
                    <span>
                      <strong className="text-white">{selectedTopic.activeCount}</strong> em reforço
                    </span>
                    <span>
                      <strong className="text-emerald-300">{selectedTopic.masteredCount}</strong>{' '}
                      superados
                    </span>
                    <span>
                      <strong className="text-white">{selectedTopic.reviewedCount}</strong>{' '}
                      marcados como lidos
                    </span>
                  </div>
                </div>

                {/* Barra de controles do resumo */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-neutral-50 px-5 py-3 dark:bg-neutral-950 sm:px-7">
                  {/* Alternador Modo Diagnóstico vs. Caderno Contínuo */}
                  <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-1 dark:border-neutral-800 dark:bg-neutral-900">
                    <button
                      type="button"
                      onClick={() => setViewMode('diagnostic')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        viewMode === 'diagnostic'
                          ? 'bg-black text-white dark:bg-white dark:text-black'
                          : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Diagnóstico
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('notebook')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        viewMode === 'notebook'
                          ? 'bg-black text-white dark:bg-white dark:text-black'
                          : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
                      }`}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Folha de Resumo
                    </button>
                  </div>

                  {/* Ações: Revisado, Copiar, Imprimir */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onMarkTopicReviewed(
                          selectedTopic.points.map((p) => p.questionId),
                          !allSelectedReviewed
                        )
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        allSelectedReviewed
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-neutral-200 bg-white text-neutral-800 hover:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:border-white'
                      }`}
                    >
                      {allSelectedReviewed ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" />
                          Revisado ✓
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Marcar tópico lido
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyMarkdown}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-bold text-neutral-700 transition hover:border-black hover:text-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
                      title="Copiar resumo em Markdown"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copiar
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handlePrintTopic}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-bold text-neutral-700 transition hover:border-black hover:text-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
                      title="Imprimir ou salvar este resumo em PDF"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      PDF
                    </button>
                  </div>
                </div>

                {/* Base Legal Consolidada do Tópico (se houver) */}
                {selectedTopic.allLegalRefs.length > 0 && (
                  <div className="border-t border-neutral-200 px-5 py-3.5 dark:border-neutral-800 sm:px-7">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                        <Scale className="h-3.5 w-3.5" />
                        Base Legal para Memorizar:
                      </span>
                      {selectedTopic.allLegalRefs.map((ref) => (
                        <span
                          key={ref}
                          className="rounded-lg border border-neutral-300 bg-neutral-100 px-2.5 py-0.5 text-[11px] font-bold text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                        >
                          {ref}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* CONTEÚDO PRINCIPAL: MODO DIAGNÓSTICO OU FOLHA DE RESUMO */}
              {viewMode === 'diagnostic' ? (
                <div className="space-y-4">
                  {selectedTopic.points.map((point, index) => {
                    const isReviewed = Boolean(point.reviewedAt);
                    const pointNote = revisionNotes[point.questionId] || '';
                    const isNoteOpen = Boolean(openPointNotes[point.questionId] || pointNote);

                    return (
                      <article
                        key={point.questionId}
                        className={`overflow-hidden rounded-2xl border bg-white shadow-xs transition dark:bg-neutral-950 ${
                          point.mastered
                            ? 'border-emerald-200 dark:border-emerald-900/70'
                            : point.wrongCount >= 2
                              ? 'border-amber-300 dark:border-amber-800/80'
                              : 'border-neutral-200 dark:border-neutral-800'
                        }`}
                      >
                        {/* Topo do Ponto de Revisão */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3.5 dark:border-neutral-900">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-black text-xs font-black text-white dark:bg-white dark:text-black">
                              {index + 1}
                            </span>
                            <h3 className="text-sm font-extrabold text-neutral-950 dark:text-white sm:text-base">
                              {point.conceptTitle}
                            </h3>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {point.wrongCount >= 2 && !point.mastered && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                                <AlertTriangle className="h-3 w-3" />
                                Reincidente {point.wrongCount}x
                              </span>
                            )}
                            {point.mastered ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" />
                                Superado depois
                              </span>
                            ) : (
                              <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-extrabold text-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
                                Em reforço
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => onToggleReviewed(point.questionId)}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold transition ${
                                isReviewed
                                  ? 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                                  : 'border-neutral-300 text-neutral-600 hover:border-black hover:text-black dark:border-neutral-700 dark:text-neutral-400 dark:hover:border-white dark:hover:text-white'
                              }`}
                            >
                              <Check className="h-3 w-3" />
                              {isReviewed ? `Lido ${formatShortDate(point.reviewedAt)}` : 'Marcar lido'}
                            </button>
                          </div>
                        </div>

                        <div className="space-y-3.5 p-5">
                          {/* 1. Diagnóstico: Por que você errou */}
                          <div className="rounded-xl border-l-4 border-neutral-900 bg-neutral-100/90 px-4 py-3 dark:border-white dark:bg-neutral-900/90">
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                              Por que você errou este ponto
                            </p>
                            <p className={`mt-1 font-medium text-neutral-800 dark:text-neutral-200 ${BODY_FONT[fontSize]}`}>
                              {point.whyYouMissed}
                            </p>
                          </div>

                          {/* 2. Regra de Ouro / O que fixar */}
                          <div>
                            <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                              <Lightbulb className="h-3.5 w-3.5 text-neutral-900 dark:text-white" />
                              O que fixar para acertar da próxima vez
                            </p>
                            <p
                              className={`mt-1.5 whitespace-pre-line text-neutral-900 dark:text-neutral-100 ${BODY_FONT[fontSize]}`}
                            >
                              {point.coreRule}
                            </p>
                          </div>

                          {/* 3. Não confundir / Armadilha (quando detectado contraste) */}
                          {point.watchOut && (
                            <div className="rounded-xl border border-dashed border-neutral-400 bg-neutral-50 px-4 py-3 dark:border-neutral-700 dark:bg-black/40">
                              <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                                <ShieldAlert className="h-3.5 w-3.5" />
                                Ponto de Atenção — Não Confundir
                              </p>
                              <p className="mt-1 text-xs leading-relaxed text-neutral-700 dark:text-neutral-300 sm:text-sm">
                                {point.watchOut}
                              </p>
                            </div>
                          )}

                          {/* Rodapé do ponto: Referências legais + Mnemônico pessoal */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {point.legalRefs.map((ref) => (
                                <span
                                  key={ref}
                                  className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[10px] font-bold text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300"
                                >
                                  <Scale className="h-2.5 w-2.5" />
                                  {ref}
                                </span>
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setOpenPointNotes((prev) => ({
                                  ...prev,
                                  [point.questionId]: !isNoteOpen,
                                }))
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500 transition hover:text-black dark:text-neutral-400 dark:hover:text-white"
                            >
                              <PenLine className="h-3 w-3" />
                              {pointNote ? 'Editar meu macete' : 'Adicionar macete'}
                            </button>
                          </div>

                          {isNoteOpen && (
                            <div className="pt-1">
                              <textarea
                                value={pointNote}
                                onChange={(e) =>
                                  onSaveRevisionNote(point.questionId, e.target.value)
                                }
                                rows={2}
                                placeholder="Escreva aqui seu macete ou resumo com suas próprias palavras para nunca mais errar..."
                                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-black focus:bg-white focus:outline-none dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:border-white"
                              />
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                /* MODO FOLHA DE RESUMO CONTÍNUO (Estilo Apostila de Bolso) */
                <article className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs dark:border-neutral-800 dark:bg-neutral-950 sm:p-8">
                  <div className="border-b border-neutral-200 pb-4 dark:border-neutral-800">
                    <p className="text-[11px] font-extrabold uppercase tracking-widest text-neutral-500 dark:text-neutral-400">
                      Resumo Consolidado · Leitura Rápida
                    </p>
                    <h3 className="mt-1 text-lg font-black text-neutral-950 dark:text-white">
                      {selectedTopic.subjectName} — {selectedTopic.topic}
                    </h3>
                  </div>

                  {/* Checklist relâmpago (1 frase por ponto) */}
                  {selectedTopic.consolidatedTakeaways.length > 0 && (
                    <div className="mt-5 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900/60">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                        Pontos-chave para revisar em 30 segundos
                      </p>
                      <ul className="mt-2.5 space-y-2">
                        {selectedTopic.consolidatedTakeaways.map((line, i) => (
                          <li
                            key={i}
                            className={`flex items-start gap-2.5 text-neutral-800 dark:text-neutral-200 ${BODY_FONT[fontSize]}`}
                          >
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-black dark:bg-white" />
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Corpo do Resumo Corrido */}
                  <div className="mt-6 space-y-6 divide-y divide-neutral-200 dark:divide-neutral-800">
                    {selectedTopic.points.map((point, idx) => (
                      <div key={point.questionId} className={idx > 0 ? 'pt-6' : ''}>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-extrabold text-neutral-950 dark:text-white">
                            {idx + 1}. {point.conceptTitle}
                          </h4>
                          {point.mastered && (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                              Superado ✓
                            </span>
                          )}
                        </div>

                        <p
                          className={`mt-2 whitespace-pre-line text-neutral-800 dark:text-neutral-200 ${BODY_FONT[fontSize]}`}
                        >
                          {point.coreRule}
                        </p>

                        <p className="mt-2 text-xs italic text-neutral-500 dark:text-neutral-400">
                          Motivo da atenção: {point.whyYouMissed}
                        </p>

                        {revisionNotes[point.questionId] && (
                          <p className="mt-2 rounded-lg bg-neutral-100 px-3 py-2 text-xs font-medium text-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
                            <strong>Meu macete:</strong> {revisionNotes[point.questionId]}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </article>
              )}

              {/* Bloco de Anotações Pessoais / Mnemônicos do Tópico */}
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="topic-revision-note"
                    className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-neutral-700 dark:text-neutral-300"
                  >
                    <PenLine className="h-4 w-4" />
                    Resumo Pessoal & Mnemônicos de {selectedTopic.topic}
                  </label>
                  <span className="text-[11px] font-medium text-neutral-400">
                    Salvo automaticamente
                  </span>
                </div>
                <textarea
                  id="topic-revision-note"
                  value={revisionNotes[selectedTopic.topicKey] || ''}
                  onChange={(e) => onSaveRevisionNote(selectedTopic.topicKey, e.target.value)}
                  rows={3}
                  placeholder="Adicione seus próprios esquemas, palavras-chave ou macetes para este tópico..."
                  className="mt-3 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-black focus:bg-white focus:outline-none dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:border-white"
                />
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400">
              Selecione um tópico à esquerda para visualizar o resumo direcionado.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
