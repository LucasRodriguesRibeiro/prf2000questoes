import { useState, useMemo, useEffect, Fragment } from 'react';
import {
  BookMarked,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Printer,
  Scale,
  PenLine,
  Search,
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldAlert,
  FileText,
  Lightbulb,
} from 'lucide-react';
import type { AnswerRecord, ErrorHistoryEntry, FontSize, Question } from '../types';
import {
  buildRevisionTree,
  exportRevisionMarkdown,
  type RevisionSubjectGroup,
  type RevisionTopicGroup,
} from '../utils/revisionEngine';

interface RevisionsViewProps {
  allQuestions: Question[];
  answers: Record<string, AnswerRecord>;
  errorHistory: Record<string, ErrorHistoryEntry>;
  revisionNotes: Record<string, string>;
  fontSize: FontSize;
  onSaveRevisionNote: (key: string, text: string) => void;
}

type PanelMode = 'errors' | 'summary';
type ErrorFilter = 'all' | 'active' | 'mastered';

const READ_FONT: Record<FontSize, string> = {
  sm: 'text-[13.5px] leading-[1.72]',
  md: 'text-[15px] leading-[1.78]',
  lg: 'text-[16.5px] leading-[1.82]',
};

function renderRichProse(text: string) {
  const tokenRegex =
    /(\bArts?\.?\s*\d+[º°]?(?:-[A-Z])?(?:,\s*(?:§\s*\d+[º°]?|parágrafo único|[IVXLCDM]+))?|\bLei\s+(?:Complementar\s+)?n[º°.]?\s*[\d.]+\/\d{2,4}\b|\bDecreto(?:-Lei)?\s+n[º°.]?\s*[\d.]+\/\d{2,4}\b|\bSúmula(?:\s+Vinculante)?\s+n?[º°.]?\s*\d+|“[^”]{2,70}”)/gi;

  const parts = text.split(tokenRegex);
  if (parts.length <= 1) return text;

  return parts.map((part, idx) => {
    if (!part) return null;
    const isLegal = /^(Arts?\.|Lei\s|Decreto|Súmula)/i.test(part);
    const isQuote = part.startsWith('“') && part.endsWith('”');

    if (isLegal) {
      return (
        <strong
          key={idx}
          className="rounded bg-neutral-100 px-1 py-0.5 font-semibold text-neutral-950 dark:bg-neutral-800 dark:text-white"
        >
          {part}
        </strong>
      );
    }
    if (isQuote) {
      return (
        <span key={idx} className="font-medium italic text-neutral-900 dark:text-neutral-100">
          {part}
        </span>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function renderStyledBullet(bullet: string) {
  const colonIdx = bullet.indexOf(':');
  if (colonIdx > 1 && colonIdx <= 68) {
    const label = bullet.slice(0, colonIdx).trim();
    const rest = bullet.slice(colonIdx + 1).trim();
    return (
      <>
        <strong className="font-extrabold text-neutral-950 dark:text-white">{label}:</strong>{' '}
        <span>{renderRichProse(rest)}</span>
      </>
    );
  }
  return renderRichProse(bullet);
}

export function RevisionsView({
  allQuestions,
  answers,
  errorHistory,
  revisionNotes,
  fontSize,
  onSaveRevisionNote,
}: RevisionsViewProps) {
  const subjects: RevisionSubjectGroup[] = useMemo(
    () => buildRevisionTree(allQuestions, answers, errorHistory),
    [allQuestions, answers, errorHistory]
  );

  const [search, setSearch] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedTopicKey, setSelectedTopicKey] = useState<string>('all');
  const [panelMode, setPanelMode] = useState<PanelMode>('errors');
  const [errorFilter, setErrorFilter] = useState<ErrorFilter>('all');
  const [mobileReading, setMobileReading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showNoteBox, setShowNoteBox] = useState(false);
  const [expandedBaseTexts, setExpandedBaseTexts] = useState<Record<string, boolean>>({});
  const [expandedOptions, setExpandedOptions] = useState<Record<string, boolean>>({});

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return subjects;
    return subjects
      .map((s) => {
        if (s.subjectName.toLowerCase().includes(q)) return s;
        const matchingTopics = s.topics.filter((t) => {
          if (t.topic.toLowerCase().includes(q)) return true;
          return t.errors.some(
            (e) =>
              e.question.statement.toLowerCase().includes(q) ||
              e.explanation.toLowerCase().includes(q)
          );
        });
        if (matchingTopics.length === 0) return null;
        return { ...s, topics: matchingTopics };
      })
      .filter((x): x is RevisionSubjectGroup => x !== null);
  }, [subjects, search]);

  useEffect(() => {
    if (filteredSubjects.length === 0) {
      setSelectedSubjectId(null);
      return;
    }
    if (!selectedSubjectId || !filteredSubjects.some((s) => s.subjectId === selectedSubjectId)) {
      setSelectedSubjectId(filteredSubjects[0].subjectId);
      setSelectedTopicKey('all');
    }
  }, [filteredSubjects, selectedSubjectId]);

  const currentSubject = useMemo(
    () => filteredSubjects.find((s) => s.subjectId === selectedSubjectId) || null,
    [filteredSubjects, selectedSubjectId]
  );

  const visibleTopics: RevisionTopicGroup[] = useMemo(() => {
    if (!currentSubject) return [];
    const base =
      selectedTopicKey === 'all'
        ? currentSubject.topics
        : currentSubject.topics.filter((t) => t.topicKey === selectedTopicKey);

    if (panelMode === 'summary' || errorFilter === 'all') return base;

    return base
      .map((t) => ({
        ...t,
        errors: t.errors.filter((e) => (errorFilter === 'active' ? !e.mastered : e.mastered)),
      }))
      .filter((t) => t.errors.length > 0);
  }, [currentSubject, selectedTopicKey, panelMode, errorFilter]);

  const scopeCounts = useMemo(() => {
    if (!currentSubject) return { total: 0, active: 0, mastered: 0 };
    const scope =
      selectedTopicKey === 'all'
        ? currentSubject.topics
        : currentSubject.topics.filter((t) => t.topicKey === selectedTopicKey);
    const total = scope.reduce((s, t) => s + t.errors.length, 0);
    const active = scope.reduce((s, t) => s + t.activeErrorCount, 0);
    const mastered = scope.reduce((s, t) => s + t.masteredErrorCount, 0);
    return { total, active, mastered };
  }, [currentSubject, selectedTopicKey]);

  const activeNoteKey =
    selectedTopicKey !== 'all'
      ? selectedTopicKey
      : currentSubject
        ? `subject::${currentSubject.subjectId}`
        : '';

  const activeNote = activeNoteKey ? revisionNotes[activeNoteKey] || '' : '';

  const handleSelectSubject = (subjectId: string) => {
    setSelectedSubjectId(subjectId);
    setSelectedTopicKey('all');
    setShowNoteBox(false);
    setMobileReading(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTopic = (subjectId: string, topicKey: string) => {
    setSelectedSubjectId(subjectId);
    setSelectedTopicKey(topicKey);
    setShowNoteBox(false);
    setMobileReading(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopy = async () => {
    if (!currentSubject || visibleTopics.length === 0) return;
    const md = exportRevisionMarkdown(
      currentSubject.subjectName,
      visibleTopics,
      panelMode,
      activeNote
    );
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignora erro de clipboard
    }
  };

  const handlePrint = () => {
    if (!currentSubject || visibleTopics.length === 0) return;
    const win = window.open('', '_blank', 'width=900,height=740');
    if (!win) return;

    const esc = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br/>');

    let contentHtml = '';
    if (panelMode === 'errors') {
      contentHtml = visibleTopics
        .map(
          (t) => `
        <section class="chapter">
          <h2>${esc(t.topic)} (${t.errors.length})</h2>
          ${t.errors
            .map((item, idx) => {
              const q = item.question;
              const meta = [q.banca, q.year].filter(Boolean).join(' · ');
              return `
            <div class="qcard">
              <div class="qhead"><strong>Questão ${idx + 1}</strong> ${meta ? `<span>${esc(meta)}</span>` : ''}</div>
              <p class="stmt">${esc(q.statement)}</p>
              <div class="ans-row">
                <div class="wrong"><strong>Você marcou:</strong> ${esc(item.selectedWrong)}${item.selectedWrongText ? ` — ${esc(item.selectedWrongText)}` : ''}</div>
                <div class="right"><strong>Gabarito correto:</strong> ${esc(q.answer)}${item.correctAnswerText ? ` — ${esc(item.correctAnswerText)}` : ''}</div>
              </div>
              <div class="why"><strong>Por que você errou:</strong> ${esc(item.whyYouMissed)}</div>
              <div class="exp"><strong>Explicação:</strong> ${esc(item.explanation)}</div>
            </div>`;
            })
            .join('')}
        </section>`
        )
        .join('');
    } else {
      contentHtml = visibleTopics
        .map(
          (t) => `
        <section class="chapter">
          <h2>${esc(t.topic)}</h2>
          <p>${esc(t.summary.overview)}</p>
          ${t.summary.sections
            .map(
              (sec, idx) => `
            <div class="qcard">
              <h3>${String(idx + 1).padStart(2, '0')}. ${esc(sec.title)}</h3>
              <p>${esc(sec.body)}</p>
              <ul>${sec.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
            </div>`
            )
            .join('')}
        </section>`
        )
        .join('');
    }

    win.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8"/>
  <title>Revisão — ${esc(currentSubject.subjectName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #18181b; max-width: 760px; margin: 32px auto; padding: 0 22px; line-height: 1.65; }
    h1 { font-size: 24px; border-bottom: 2px solid #18181b; padding-bottom: 10px; margin-bottom: 24px; }
    h2 { font-size: 18px; margin: 24px 0 12px; }
    .qcard { border: 1px solid #d4d4d8; border-radius: 10px; padding: 14px 16px; margin-bottom: 16px; break-inside: avoid; }
    .qhead { display: flex; justify-content: space-between; font-size: 12px; color: #52525b; margin-bottom: 8px; }
    .stmt { font-size: 14px; margin: 0 0 10px; }
    .ans-row { display: grid; gap: 6px; margin-bottom: 10px; font-size: 13px; }
    .wrong { background: #fef2f2; border-left: 3px solid #dc2626; padding: 6px 10px; }
    .right { background: #ecfdf5; border-left: 3px solid #059669; padding: 6px 10px; }
    .why { background: #f4f4f5; padding: 8px 10px; font-size: 13px; margin-bottom: 8px; border-radius: 6px; }
    .exp { font-size: 13.5px; color: #27272a; }
    @media print { body { margin: 8px auto; } }
  </style>
</head>
<body>
  <h1>${esc(currentSubject.subjectName)} — ${panelMode === 'errors' ? 'Questões Erradas & Explicações' : 'Resumo Teórico'}</h1>
  ${contentHtml}
  ${activeNote.trim() ? `<div><h2>Minhas Anotações</h2><p>${esc(activeNote)}</p></div>` : ''}
  <script>window.onload = () => window.print();</script>
</body>
</html>`);
    win.document.close();
  };

  // Estado vazio quando ainda não há erros registrados
  if (subjects.length === 0) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-center shadow-xs dark:border-neutral-800 dark:bg-neutral-950 sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-black text-white dark:bg-white dark:text-black">
            <BookMarked className="h-6 w-6" />
          </div>
          <h1 className="mt-5 text-2xl font-black tracking-tight text-neutral-950 dark:text-white">
            Revisão de Questões Erradas
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
            Toda questão que você errar será organizada automaticamente aqui por matéria e tópico,
            mostrando o que você marcou, qual era o gabarito correto e o porquê exato do erro — além
            do resumo teórico do assunto.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)] xl:grid-cols-[290px_minmax(0,1fr)]">
        {/* COLUNA ESQUERDA: Lista de Matérias -> Tópicos */}
        <aside
          className={`space-y-3 ${mobileReading ? 'hidden lg:block' : 'block'}`}
          aria-label="Matérias disponíveis para revisão"
        >
          <div className="px-1">
            <h1 className="text-xl font-black tracking-tight text-neutral-950 dark:text-white">
              Revisões
            </h1>
            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
              Escolha uma matéria para revisar seus erros
            </p>
          </div>

          {subjects.length > 3 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar matéria, assunto ou termo..."
                className="w-full rounded-xl border border-neutral-200 bg-white py-2 pl-9 pr-3 text-xs font-medium text-neutral-900 placeholder:text-neutral-400 focus:border-black focus:outline-none dark:border-neutral-800 dark:bg-neutral-950 dark:text-white dark:focus:border-white"
              />
            </div>
          )}

          <nav className="space-y-2">
            {filteredSubjects.map((subj) => {
              const isSelected = currentSubject?.subjectId === subj.subjectId;
              return (
                <div
                  key={subj.subjectId}
                  className={`overflow-hidden rounded-2xl border transition ${
                    isSelected
                      ? 'border-black bg-white shadow-sm dark:border-white dark:bg-neutral-950'
                      : 'border-neutral-200 bg-white/90 hover:border-neutral-400 dark:border-neutral-800 dark:bg-neutral-950/90 dark:hover:border-neutral-600'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectSubject(subj.subjectId)}
                    className={`flex w-full items-center justify-between gap-2 px-4 py-3.5 text-left transition ${
                      isSelected
                        ? 'bg-black text-white dark:bg-white dark:text-black'
                        : 'text-neutral-900 dark:text-neutral-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold">{subj.subjectName}</p>
                      <p
                        className={`mt-0.5 text-[11px] font-medium ${
                          isSelected
                            ? 'text-neutral-300 dark:text-neutral-600'
                            : 'text-neutral-500 dark:text-neutral-400'
                        }`}
                      >
                        {subj.totalErrors} {subj.totalErrors === 1 ? 'erro' : 'erros'} ·{' '}
                        {subj.topics.length} {subj.topics.length === 1 ? 'tópico' : 'tópicos'}
                      </p>
                    </div>
                    <ChevronRight
                      className={`h-4 w-4 shrink-0 ${isSelected ? 'opacity-90' : 'opacity-40'}`}
                    />
                  </button>

                  {isSelected && subj.topics.length > 1 && (
                    <div className="space-y-0.5 border-t border-neutral-100 p-2 dark:border-neutral-900">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTopicKey('all');
                          setMobileReading(true);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition ${
                          selectedTopicKey === 'all'
                            ? 'bg-neutral-100 text-black dark:bg-neutral-900 dark:text-white'
                            : 'text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-900/60 dark:hover:text-white'
                        }`}
                      >
                        <span>Todos os tópicos</span>
                        <span className="text-[10px] opacity-70">{subj.totalErrors}</span>
                      </button>
                      {subj.topics.map((t) => {
                        const topicActive = selectedTopicKey === t.topicKey;
                        return (
                          <button
                            key={t.topicKey}
                            type="button"
                            onClick={() => handleSelectTopic(subj.subjectId, t.topicKey)}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                              topicActive
                                ? 'bg-neutral-100 font-bold text-black dark:bg-neutral-900 dark:text-white'
                                : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-900/60 dark:hover:text-white'
                            }`}
                          >
                            <span className="line-clamp-2">{t.topic}</span>
                            <span className="shrink-0 text-[10px] opacity-70">{t.errors.length}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </aside>

        {/* COLUNA DIREITA: Questões Erradas & Por que você errou (+ aba opcional Resumo Teórico) */}
        <section
          className={`min-w-0 ${mobileReading ? 'block' : 'hidden lg:block'}`}
          aria-label="Conteúdo da revisão"
        >
          {currentSubject ? (
            <div className="space-y-4">
              {/* Botão Voltar no mobile */}
              <button
                type="button"
                onClick={() => setMobileReading(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-bold text-neutral-800 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-200 lg:hidden"
              >
                <ChevronLeft className="h-4 w-4" />
                Todas as matérias
              </button>

              {/* Cabeçalho da Matéria */}
              <header className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
                <div className="px-6 py-5 sm:px-8 sm:py-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-neutral-400 dark:text-neutral-500">
                        Revisão · {currentSubject.bloco}
                      </p>
                      <h2 className="mt-1 text-2xl font-black tracking-tight text-neutral-950 dark:text-white sm:text-3xl">
                        {currentSubject.subjectName}
                      </h2>
                      <p className="mt-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                        {scopeCounts.total}{' '}
                        {scopeCounts.total === 1 ? 'questão errada' : 'questões erradas'}
                        {scopeCounts.active > 0 && ` · ${scopeCounts.active} pendente${scopeCounts.active === 1 ? '' : 's'}`}
                        {scopeCounts.mastered > 0 && ` · ${scopeCounts.mastered} superada${scopeCounts.mastered === 1 ? '' : 's'}`}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-bold text-neutral-700 transition hover:border-black hover:bg-white hover:text-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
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
                        onClick={handlePrint}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-bold text-neutral-700 transition hover:border-black hover:bg-white hover:text-black dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        PDF
                      </button>
                    </div>
                  </div>

                  {/* Pills de tópicos (quando houver 2+ na matéria) */}
                  {currentSubject.topics.length > 1 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedTopicKey('all')}
                        className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                          selectedTopicKey === 'all'
                            ? 'bg-black text-white dark:bg-white dark:text-black'
                            : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800'
                        }`}
                      >
                        Todos ({currentSubject.topics.length})
                      </button>
                      {currentSubject.topics.map((t) => {
                        const active = selectedTopicKey === t.topicKey;
                        return (
                          <button
                            key={t.topicKey}
                            type="button"
                            onClick={() => setSelectedTopicKey(t.topicKey)}
                            className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                              active
                                ? 'bg-black text-white dark:bg-white dark:text-black'
                                : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800'
                            }`}
                          >
                            {t.topic} ({t.errors.length})
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Barra de Modo (Questões Erradas | Resumo Teórico) + Filtro de status */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 bg-neutral-50/80 px-6 py-3 dark:border-neutral-900 dark:bg-black/30 sm:px-8">
                  <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-1 dark:border-neutral-800 dark:bg-neutral-950">
                    <button
                      type="button"
                      onClick={() => setPanelMode('errors')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        panelMode === 'errors'
                          ? 'bg-black text-white dark:bg-white dark:text-black'
                          : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
                      }`}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Questões Erradas ({scopeCounts.total})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPanelMode('summary')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        panelMode === 'summary'
                          ? 'bg-black text-white dark:bg-white dark:text-black'
                          : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
                      }`}
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Resumo Teórico
                    </button>
                  </div>

                  {panelMode === 'errors' && scopeCounts.mastered > 0 && (
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'all', label: `Todas (${scopeCounts.total})` },
                          { id: 'active', label: `Pendentes (${scopeCounts.active})` },
                          { id: 'mastered', label: `Superadas (${scopeCounts.mastered})` },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setErrorFilter(f.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            errorFilter === f.id
                              ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                              : 'text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </header>

              {/* MODO 1: QUESTÕES ERRADAS + POR QUE VOCÊ ERROU */}
              {panelMode === 'errors' ? (
                visibleTopics.length === 0 ? (
                  <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400">
                    Nenhuma questão neste filtro.
                  </div>
                ) : (
                  <div className="space-y-6">
                    {visibleTopics.map((topic) => (
                      <div key={topic.topicKey} className="space-y-4">
                        {/* Título do Tópico */}
                        <div className="flex items-center justify-between gap-2 px-1">
                          <h3 className="text-base font-black tracking-tight text-neutral-950 dark:text-white sm:text-lg">
                            {topic.topic}
                          </h3>
                          <span className="rounded-full bg-neutral-200/80 px-2.5 py-0.5 text-[11px] font-bold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                            {topic.errors.length}{' '}
                            {topic.errors.length === 1 ? 'questão' : 'questões'}
                          </span>
                        </div>

                        {/* Lista de Questões Erradas */}
                        {topic.errors.map((item, idx) => {
                          const q = item.question;
                          const hasBaseText = Boolean(q.baseText && q.baseText.trim());
                          const baseOpen = Boolean(expandedBaseTexts[q.id]);
                          const allOptsOpen = Boolean(expandedOptions[q.id]);

                          return (
                            <article
                              key={q.id}
                              className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-xs dark:border-neutral-800 dark:bg-neutral-950"
                            >
                              {/* Topo do card da questão */}
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 bg-neutral-50/70 px-5 py-3 dark:border-neutral-900 dark:bg-neutral-900/40 sm:px-6">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="flex h-6 min-w-6 items-center justify-center rounded-lg bg-black px-1.5 text-xs font-black text-white dark:bg-white dark:text-black">
                                    {idx + 1}
                                  </span>
                                  {q.banca && (
                                    <span className="rounded-md border border-neutral-200 bg-white px-2 py-0.5 text-[11px] font-bold text-neutral-700 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300">
                                      {q.banca}
                                    </span>
                                  )}
                                  {q.year && (
                                    <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
                                      {q.year}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5">
                                  {item.wrongCount >= 2 && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                                      <AlertTriangle className="h-3 w-3" />
                                      Errou {item.wrongCount}x
                                    </span>
                                  )}
                                  {item.mastered ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                      <CheckCircle2 className="h-3 w-3" />
                                      Acertou depois
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                                      <XCircle className="h-3 w-3" />
                                      Errada
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="space-y-4 p-5 sm:p-6">
                                {/* Texto de apoio (recolhível para não poluir a leitura) */}
                                {hasBaseText && (
                                  <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 dark:border-neutral-800 dark:bg-neutral-900/50">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedBaseTexts((prev) => ({
                                          ...prev,
                                          [q.id]: !baseOpen,
                                        }))
                                      }
                                      className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-bold text-neutral-700 transition hover:text-black dark:text-neutral-300 dark:hover:text-white"
                                    >
                                      <span className="inline-flex items-center gap-1.5">
                                        <FileText className="h-3.5 w-3.5" />
                                        Texto de apoio da questão
                                      </span>
                                      {baseOpen ? (
                                        <ChevronUp className="h-4 w-4" />
                                      ) : (
                                        <ChevronDown className="h-4 w-4" />
                                      )}
                                    </button>
                                    {baseOpen && (
                                      <div className="border-t border-neutral-200 px-4 py-3 text-xs leading-relaxed text-neutral-700 whitespace-pre-line dark:border-neutral-800 dark:text-neutral-300 sm:text-sm">
                                        {q.baseText}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Enunciado da questão */}
                                <p
                                  className={`whitespace-pre-line font-medium text-neutral-950 dark:text-neutral-100 ${READ_FONT[fontSize]}`}
                                >
                                  {q.statement}
                                </p>

                                {/* Comparação: O que você marcou ❌ vs. Gabarito correto ✅ */}
                                <div className="grid gap-2.5 sm:grid-cols-2">
                                  <div className="rounded-2xl border border-rose-200 bg-rose-50/80 px-4 py-3 dark:border-rose-900/70 dark:bg-rose-950/30">
                                    <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-rose-700 dark:text-rose-400">
                                      <XCircle className="h-3.5 w-3.5" />
                                      Você marcou: {item.selectedWrong}
                                    </p>
                                    {item.selectedWrongText && (
                                      <p className="mt-1 text-xs leading-relaxed text-rose-950 dark:text-rose-200 sm:text-[13.5px]">
                                        {item.selectedWrongText}
                                      </p>
                                    )}
                                  </div>

                                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 dark:border-emerald-900/70 dark:bg-emerald-950/30">
                                    <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      Gabarito correto: {q.answer}
                                    </p>
                                    {item.correctAnswerText && (
                                      <p className="mt-1 text-xs leading-relaxed text-emerald-950 dark:text-emerald-200 sm:text-[13.5px]">
                                        {item.correctAnswerText}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {/* Opção discreta de expandir todas as alternativas (para múltipla escolha) */}
                                {q.type === 'multipla_escolha' && q.options && q.options.length > 0 && (
                                  <div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedOptions((prev) => ({
                                          ...prev,
                                          [q.id]: !allOptsOpen,
                                        }))
                                      }
                                      className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500 transition hover:text-black dark:text-neutral-400 dark:hover:text-white"
                                    >
                                      {allOptsOpen ? (
                                        <>
                                          <ChevronUp className="h-3.5 w-3.5" />
                                          Ocultar demais alternativas
                                        </>
                                      ) : (
                                        <>
                                          <ChevronDown className="h-3.5 w-3.5" />
                                          Ver todas as {q.options.length} alternativas
                                        </>
                                      )}
                                    </button>

                                    {allOptsOpen && (
                                      <ul className="mt-2 space-y-1.5 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-3 text-xs dark:border-neutral-800 dark:bg-neutral-900/40 sm:text-[13px]">
                                        {q.options.map((opt) => {
                                          const isRight =
                                            opt.letter.toUpperCase() === q.answer.toUpperCase();
                                          const isWrong =
                                            opt.letter.toUpperCase() === item.selectedWrong;
                                          return (
                                            <li
                                              key={opt.letter}
                                              className={`rounded-xl px-3 py-2 ${
                                                isRight
                                                  ? 'bg-emerald-100/80 font-semibold text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-200'
                                                  : isWrong
                                                    ? 'bg-rose-100/80 text-rose-950 dark:bg-rose-950/50 dark:text-rose-200'
                                                    : 'text-neutral-700 dark:text-neutral-300'
                                              }`}
                                            >
                                              <strong className="mr-1.5">{opt.letter})</strong>
                                              {opt.text}
                                            </li>
                                          );
                                        })}
                                      </ul>
                                    )}
                                  </div>
                                )}

                                {/* Por que você errou + Explicação detalhada */}
                                <div className="rounded-2xl border-l-4 border-black bg-neutral-100/85 px-4 py-4 dark:border-white dark:bg-neutral-900/90 sm:px-5">
                                  <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-neutral-950 dark:text-white">
                                    <Lightbulb className="h-3.5 w-3.5" />
                                    Por que você errou
                                  </p>
                                  <p className="mt-1.5 text-xs font-semibold leading-relaxed text-neutral-700 dark:text-neutral-300 sm:text-sm">
                                    {item.whyYouMissed}
                                  </p>
                                  <div className="mt-3 border-t border-neutral-200/90 pt-3 dark:border-neutral-800">
                                    <p
                                      className={`whitespace-pre-line text-neutral-900 dark:text-neutral-100 ${READ_FONT[fontSize]}`}
                                    >
                                      {renderRichProse(item.explanation)}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )
              ) : (
                /* MODO 2: RESUMO TEÓRICO DO ASSUNTO */
                <article className="overflow-hidden rounded-3xl border border-neutral-200 bg-white px-6 py-7 shadow-xs dark:border-neutral-800 dark:bg-neutral-950 sm:px-10 sm:py-9">
                  <div className="max-w-[70ch] space-y-12">
                    {visibleTopics.map((topic, tIdx) => (
                      <section
                        key={topic.topicKey}
                        className={
                          tIdx > 0
                            ? 'border-t-2 border-neutral-200 pt-10 dark:border-neutral-800'
                            : ''
                        }
                      >
                        <div className="space-y-3">
                          <h3 className="text-xl font-black tracking-tight text-neutral-950 dark:text-white sm:text-2xl">
                            {topic.topic}
                          </h3>
                          <p
                            className={`font-medium text-neutral-600 dark:text-neutral-300 ${READ_FONT[fontSize]}`}
                          >
                            {renderRichProse(topic.summary.overview)}
                          </p>
                          {topic.summary.legalBase.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              {topic.summary.legalBase.map((ref) => (
                                <span
                                  key={ref}
                                  className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-[11px] font-bold text-neutral-800 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200"
                                >
                                  <Scale className="h-3 w-3 opacity-60" />
                                  {ref}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="mt-8 space-y-8">
                          {topic.summary.sections.map((sec, sIdx) => (
                            <div key={sIdx} className="space-y-3">
                              <div className="flex items-baseline gap-2.5">
                                <span className="font-mono text-xs font-extrabold text-neutral-400 dark:text-neutral-500">
                                  {String(sIdx + 1).padStart(2, '0')}
                                </span>
                                <h4 className="text-base font-extrabold tracking-tight text-neutral-950 dark:text-white sm:text-lg">
                                  {sec.title}
                                </h4>
                              </div>
                              <p
                                className={`text-neutral-700 dark:text-neutral-300 ${READ_FONT[fontSize]}`}
                              >
                                {renderRichProse(sec.body)}
                              </p>
                              {sec.bullets.length > 0 && (
                                <ul
                                  className={`space-y-2.5 rounded-2xl border border-neutral-100 bg-neutral-50/85 px-5 py-4 text-neutral-700 dark:border-neutral-800/80 dark:bg-neutral-900/60 dark:text-neutral-300 ${READ_FONT[fontSize]}`}
                                >
                                  {sec.bullets.map((bullet, bIdx) => (
                                    <li key={bIdx} className="flex items-start gap-2.5">
                                      <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-black dark:bg-white" />
                                      <span>{renderStyledBullet(bullet)}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ))}
                        </div>

                        {topic.summary.keyPoints.length > 0 && (
                          <div className="mt-8 rounded-2xl border-l-4 border-black bg-neutral-100/85 px-5 py-5 dark:border-white dark:bg-neutral-900/90">
                            <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-neutral-950 dark:text-white">
                              <Sparkles className="h-3.5 w-3.5" />
                              Pontos-Chave para Memorizar
                            </p>
                            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                              {topic.summary.keyPoints.map((kp, i) => (
                                <li key={i} className="flex items-start gap-2">
                                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-neutral-900 dark:text-white" />
                                  <span>{renderRichProse(kp)}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {topic.summary.traps.length > 0 && (
                          <div className="mt-5 rounded-2xl border border-dashed border-neutral-300 bg-white px-5 py-4 dark:border-neutral-700 dark:bg-black/40">
                            <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Cuidado para Não Confundir
                            </p>
                            <ul className="mt-2.5 space-y-2 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                              {topic.summary.traps.map((trap, i) => (
                                <li key={i} className="flex items-start gap-2">
                                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-neutral-500" />
                                  <span>{renderRichProse(trap)}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </section>
                    ))}
                  </div>
                </article>
              )}

              {/* Anotações pessoais */}
              <div className="rounded-3xl border border-neutral-200 bg-white px-6 py-4 shadow-xs dark:border-neutral-800 dark:bg-neutral-950 sm:px-8">
                {!showNoteBox && !activeNote ? (
                  <button
                    type="button"
                    onClick={() => setShowNoteBox(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-500 transition hover:text-black dark:text-neutral-400 dark:hover:text-white"
                  >
                    <PenLine className="h-3.5 w-3.5" />
                    Adicionar anotação pessoal nesta revisão
                  </button>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                        <PenLine className="h-3.5 w-3.5" />
                        Minhas Anotações
                      </span>
                      <span className="text-[11px] text-neutral-400">Salvo automaticamente</span>
                    </div>
                    <textarea
                      value={activeNote}
                      onChange={(e) => onSaveRevisionNote(activeNoteKey, e.target.value)}
                      rows={3}
                      placeholder="Escreva seus macetes ou observações sobre esses erros..."
                      className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-black focus:bg-white focus:outline-none dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:border-white"
                    />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400">
              Selecione uma matéria à esquerda para revisar suas questões erradas.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
