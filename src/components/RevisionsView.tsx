import { useState, useMemo, useEffect, Fragment } from 'react';
import {
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Check,
  Printer,
  Scale,
  PenLine,
  Search,
  Sparkles,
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
  revisionReviewed: Record<string, number>;
  revisionNotes: Record<string, string>;
  fontSize: FontSize;
  onSaveRevisionNote: (key: string, text: string) => void;
}

const READ_FONT: Record<FontSize, string> = {
  sm: 'text-[14px] leading-[1.8]',
  md: 'text-[15.5px] leading-[1.85]',
  lg: 'text-[17px] leading-[1.9]',
};

/**
 * Destaca sutilmente artigos de lei, leis e expressões entre aspas dentro do texto corrido
 * para tornar a leitura mais escaneável e agradável aos olhos.
 */
function renderStyledText(text: string) {
  const tokenRegex =
    /(\bArts?\.?\s*\d+[º°]?(?:-[A-Z])?(?:,\s*(?:§\s*\d+[º°]?|parágrafo único|[IVXLCDM]+))?|\bLei\s+(?:Complementar\s+)?n[º°.]?\s*[\d.]+\/\d{2,4}\b|\bSúmula(?:\s+Vinculante)?\s+n?[º°.]?\s*\d+|“[^”]{2,70}”)/gi;

  const parts = text.split(tokenRegex);
  if (parts.length <= 1) return text;

  return parts.map((part, idx) => {
    if (!part) return null;
    const isLegal = /^(Arts?\.|Lei\s|Súmula)/i.test(part);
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

export function RevisionsView({
  allQuestions,
  answers,
  errorHistory,
  revisionReviewed,
  revisionNotes,
  fontSize,
  onSaveRevisionNote,
}: RevisionsViewProps) {
  const subjects: RevisionSubjectGroup[] = useMemo(
    () => buildRevisionTree(allQuestions, answers, errorHistory, revisionReviewed),
    [allQuestions, answers, errorHistory, revisionReviewed]
  );

  const [search, setSearch] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedTopicKey, setSelectedTopicKey] = useState<string>('all'); // 'all' ou topicKey específico
  const [mobileReading, setMobileReading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showNoteBox, setShowNoteBox] = useState(false);

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return subjects;
    return subjects
      .map((s) => {
        const subjectMatch = s.subjectName.toLowerCase().includes(q);
        if (subjectMatch) return s;
        const matchingTopics = s.topics.filter(
          (t) =>
            t.topic.toLowerCase().includes(q) ||
            t.points.some(
              (p) =>
                p.conceptTitle.toLowerCase().includes(q) ||
                p.coreRule.toLowerCase().includes(q)
            )
        );
        if (matchingTopics.length === 0) return null;
        return { ...s, topics: matchingTopics };
      })
      .filter((x): x is RevisionSubjectGroup => x !== null);
  }, [subjects, search]);

  // Seleciona automaticamente a primeira matéria disponível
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

  // Tópicos visíveis na folha de leitura (todos da matéria ou apenas o tópico selecionado)
  const visibleTopics: RevisionTopicGroup[] = useMemo(() => {
    if (!currentSubject) return [];
    if (selectedTopicKey === 'all') return currentSubject.topics;
    const found = currentSubject.topics.find((t) => t.topicKey === selectedTopicKey);
    return found ? [found] : currentSubject.topics;
  }, [currentSubject, selectedTopicKey]);

  const activeNoteKey =
    selectedTopicKey !== 'all'
      ? selectedTopicKey
      : currentSubject
        ? `subject::${currentSubject.subjectId}`
        : '';

  const activeNote = activeNoteKey ? revisionNotes[activeNoteKey] || '' : '';

  const totalReadingMinutes = useMemo(
    () => Math.max(1, visibleTopics.reduce((s, t) => s + t.readingMinutes, 0)),
    [visibleTopics]
  );

  const handleSelectSubject = (subjectId: string) => {
    setSelectedSubjectId(subjectId);
    setSelectedTopicKey('all');
    setShowNoteBox(false);
    setMobileReading(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTopicFromSidebar = (subjectId: string, topicKey: string) => {
    setSelectedSubjectId(subjectId);
    setSelectedTopicKey(topicKey);
    setShowNoteBox(false);
    setMobileReading(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopy = async () => {
    if (!currentSubject || visibleTopics.length === 0) return;
    const md = exportRevisionMarkdown(currentSubject.subjectName, visibleTopics, activeNote);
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
    const win = window.open('', '_blank', 'width=860,height=720');
    if (!win) return;

    const esc = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br/>');

    const bodyHtml = visibleTopics
      .map(
        (t) => `
        <section class="chapter">
          <h2>${esc(t.topic)}</h2>
          ${t.points
            .map(
              (p, i) => `
            <article class="block">
              <h3>${String(i + 1).padStart(2, '0')}. ${esc(p.conceptTitle)}</h3>
              ${p.paragraphs.map((para) => `<p>${esc(para)}</p>`).join('')}
              ${
                p.bulletItems.length
                  ? `<ul>${p.bulletItems.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`
                  : ''
              }
              ${
                p.highlightNote
                  ? `<blockquote><strong>Atenção:</strong> ${esc(p.highlightNote)}</blockquote>`
                  : ''
              }
              ${
                p.legalRefs.length
                  ? `<div class="refs">Base legal: ${p.legalRefs.map(esc).join(' · ')}</div>`
                  : ''
              }
            </article>`
            )
            .join('')}
        </section>`
      )
      .join('');

    win.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8"/>
  <title>Resumo — ${esc(currentSubject.subjectName)}</title>
  <style>
    body { font-family: Georgia, 'Times New Roman', serif; color: #18181b; max-width: 680px; margin: 40px auto; padding: 0 24px; line-height: 1.75; }
    .eyebrow { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #71717a; font-weight: 700; }
    h1 { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 28px; margin: 6px 0 24px; letter-spacing: -0.02em; border-bottom: 2px solid #18181b; padding-bottom: 14px; }
    .chapter { margin-bottom: 34px; }
    h2 { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 18px; color: #18181b; margin: 0 0 18px; }
    .block { margin-bottom: 24px; break-inside: avoid; }
    h3 { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 14.5px; margin: 0 0 8px; color: #09090b; }
    p { margin: 0 0 10px; font-size: 14.5px; }
    ul { margin: 8px 0 12px 20px; padding: 0; font-size: 14px; }
    li { margin-bottom: 6px; }
    blockquote { margin: 12px 0; padding: 10px 14px; border-left: 3px solid #18181b; background: #f4f4f5; font-size: 13.5px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    .refs { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 11.5px; color: #52525b; margin-top: 8px; }
    .notes { margin-top: 32px; border-top: 1px solid #d4d4d8; padding-top: 16px; }
    @media print { body { margin: 12px auto; } }
  </style>
</head>
<body>
  <div class="eyebrow">Caderno de Revisão · ${esc(currentSubject.bloco)}</div>
  <h1>${esc(currentSubject.subjectName)}</h1>
  ${bodyHtml}
  ${activeNote.trim() ? `<div class="notes"><h2>Minhas Anotações</h2><p>${esc(activeNote)}</p></div>` : ''}
  <script>window.onload = () => window.print();</script>
</body>
</html>`);
    win.document.close();
  };

  // Estado vazio minimalista e elegante
  if (subjects.length === 0) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-center shadow-xs dark:border-neutral-800 dark:bg-neutral-950 sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-black text-white dark:bg-white dark:text-black">
            <BookMarked className="h-6 w-6" />
          </div>
          <h1 className="mt-5 text-2xl font-black tracking-tight text-neutral-950 dark:text-white">
            Seus resumos de revisão
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
            Conforme você estudar e errar algum ponto, o resumo daquele assunto aparecerá aqui
            automaticamente — organizado por matéria e tópico, em texto limpo pronto para leitura.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)] xl:grid-cols-[290px_minmax(0,1fr)]">
        {/* COLUNA ESQUERDA: Lista limpa de Matérias */}
        <aside
          className={`space-y-3 ${mobileReading ? 'hidden lg:block' : 'block'}`}
          aria-label="Matérias disponíveis para revisão"
        >
          <div className="px-1">
            <h1 className="text-xl font-black tracking-tight text-neutral-950 dark:text-white">
              Revisões
            </h1>
            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
              Escolha uma matéria para ler o resumo
            </p>
          </div>

          {subjects.length > 3 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar matéria ou assunto..."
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
                        {subj.topics.length}{' '}
                        {subj.topics.length === 1 ? 'assunto' : 'assuntos'} · ~{subj.readingMinutes}{' '}
                        min
                      </p>
                    </div>
                    <ChevronRight
                      className={`h-4 w-4 shrink-0 ${isSelected ? 'opacity-90' : 'opacity-40'}`}
                    />
                  </button>

                  {/* Subtópicos da matéria selecionada (quando houver 2+) */}
                  {isSelected && subj.topics.length > 1 && (
                    <div className="space-y-0.5 border-t border-neutral-100 p-2 dark:border-neutral-900">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTopicKey('all');
                          setMobileReading(true);
                        }}
                        className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition ${
                          selectedTopicKey === 'all'
                            ? 'bg-neutral-100 text-black dark:bg-neutral-900 dark:text-white'
                            : 'text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-900/60 dark:hover:text-white'
                        }`}
                      >
                        Resumo completo
                      </button>
                      {subj.topics.map((t) => {
                        const topicActive = selectedTopicKey === t.topicKey;
                        return (
                          <button
                            key={t.topicKey}
                            type="button"
                            onClick={() => handleSelectTopicFromSidebar(subj.subjectId, t.topicKey)}
                            className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                              topicActive
                                ? 'bg-neutral-100 font-bold text-black dark:bg-neutral-900 dark:text-white'
                                : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-900/60 dark:hover:text-white'
                            }`}
                          >
                            <span className="line-clamp-2">{t.topic}</span>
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

        {/* COLUNA DIREITA: Folha Editorial de Leitura */}
        <section
          className={`min-w-0 ${mobileReading ? 'block' : 'hidden lg:block'}`}
          aria-label="Leitura do resumo"
        >
          {currentSubject ? (
            <div className="space-y-4">
              {/* Voltar no mobile */}
              <button
                type="button"
                onClick={() => setMobileReading(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-bold text-neutral-800 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-200 lg:hidden"
              >
                <ChevronLeft className="h-4 w-4" />
                Todas as matérias
              </button>

              {/* Página de Leitura — Design Editorial Limpo */}
              <article className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
                {/* Topo Editorial */}
                <header className="border-b border-neutral-200 px-6 py-6 dark:border-neutral-800 sm:px-10 sm:py-8">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-neutral-400 dark:text-neutral-500">
                        Resumo de Revisão · {currentSubject.bloco}
                      </p>
                      <h2 className="mt-1.5 text-2xl font-black tracking-tight text-neutral-950 dark:text-white sm:text-3xl">
                        {currentSubject.subjectName}
                      </h2>
                      <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />~{totalReadingMinutes} min de leitura
                        </span>
                        <span>·</span>
                        <span>
                          {visibleTopics.length}{' '}
                          {visibleTopics.length === 1 ? 'tópico' : 'tópicos'}
                        </span>
                      </div>
                    </div>

                    {/* Ações discretas */}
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

                  {/* Pills de tópicos (quando houver mais de 1 tópico na matéria) */}
                  {currentSubject.topics.length > 1 && (
                    <div className="mt-5 flex flex-wrap gap-1.5">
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
                            {t.topic}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </header>

                {/* Corpo do Texto — Tipografia Confortável e Atrativa */}
                <div className="px-6 py-7 sm:px-10 sm:py-9">
                  <div className="max-w-[68ch] space-y-10">
                    {visibleTopics.map((topic, tIdx) => (
                      <section
                        key={topic.topicKey}
                        className={
                          tIdx > 0
                            ? 'border-t border-neutral-200 pt-9 dark:border-neutral-800'
                            : ''
                        }
                      >
                        {/* Cabeçalho do Tópico */}
                        <div className="mb-6">
                          <h3 className="text-lg font-black tracking-tight text-neutral-950 dark:text-white sm:text-xl">
                            {topic.topic}
                          </h3>
                          {topic.allLegalRefs.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                              {topic.allLegalRefs.map((ref) => (
                                <span
                                  key={ref}
                                  className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] font-semibold text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300"
                                >
                                  <Scale className="h-3 w-3 opacity-60" />
                                  {ref}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Blocos de leitura do tópico */}
                        <div className="space-y-8">
                          {topic.points.map((point, pIdx) => (
                            <div
                              key={point.questionId}
                              className="group relative pl-0 sm:pl-5 sm:before:absolute sm:before:bottom-1 sm:before:left-0 sm:before:top-1 sm:before:w-[2px] sm:before:rounded-full sm:before:bg-neutral-200 dark:sm:before:bg-neutral-800"
                            >
                              <h4 className="flex items-baseline gap-2 text-[15px] font-extrabold tracking-tight text-neutral-950 dark:text-white sm:text-base">
                                <span className="font-mono text-xs font-bold text-neutral-400 dark:text-neutral-500">
                                  {String(pIdx + 1).padStart(2, '0')}
                                </span>
                                <span>{point.conceptTitle}</span>
                              </h4>

                              <div
                                className={`mt-2.5 space-y-3 text-neutral-700 dark:text-neutral-300 ${READ_FONT[fontSize]}`}
                              >
                                {point.paragraphs.map((para, i) => (
                                  <p key={i}>{renderStyledText(para)}</p>
                                ))}

                                {point.bulletItems.length > 0 && (
                                  <ul className="space-y-2 rounded-2xl bg-neutral-50 px-5 py-4 dark:bg-neutral-900/70">
                                    {point.bulletItems.map((item, bi) => (
                                      <li key={bi} className="flex items-start gap-2.5">
                                        <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-neutral-900 dark:bg-white" />
                                        <span>{renderStyledText(item)}</span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>

                              {/* Destaque sutil de ponto de atenção (pull-quote editorial) */}
                              {point.highlightNote && (
                                <blockquote className="mt-4 rounded-r-2xl border-l-[3px] border-black bg-neutral-50/90 px-4 py-3 text-xs leading-relaxed text-neutral-800 dark:border-white dark:bg-neutral-900/70 dark:text-neutral-200 sm:text-[13.5px]">
                                  <span className="mr-1.5 inline-flex items-center gap-1 font-extrabold uppercase tracking-wider text-neutral-950 dark:text-white">
                                    <Sparkles className="h-3 w-3" />
                                    Destaque:
                                  </span>
                                  {renderStyledText(point.highlightNote)}
                                </blockquote>
                              )}
                            </div>
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                </div>

                {/* Rodapé opcional para anotações pessoais */}
                <footer className="border-t border-neutral-100 bg-neutral-50/60 px-6 py-4 dark:border-neutral-900 dark:bg-black/30 sm:px-10">
                  {!showNoteBox && !activeNote ? (
                    <button
                      type="button"
                      onClick={() => setShowNoteBox(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-500 transition hover:text-black dark:text-neutral-400 dark:hover:text-white"
                    >
                      <PenLine className="h-3.5 w-3.5" />
                      Adicionar anotação pessoal neste resumo
                    </button>
                  ) : (
                    <div className="max-w-[68ch] space-y-2">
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
                        placeholder="Escreva seus macetes ou complementos aqui..."
                        className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-black focus:outline-none dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-100 dark:focus:border-white"
                      />
                    </div>
                  )}
                </footer>
              </article>
            </div>
          ) : (
            <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400">
              Selecione uma matéria à esquerda para ler o resumo.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
