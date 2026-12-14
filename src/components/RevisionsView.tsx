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
  CheckCircle2,
  ShieldAlert,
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

const READ_FONT: Record<FontSize, string> = {
  sm: 'text-[14px] leading-[1.78]',
  md: 'text-[15.5px] leading-[1.85]',
  lg: 'text-[17px] leading-[1.9]',
};

/**
 * Destaca sutilmente artigos de lei, leis, súmulas e citações entre aspas no corpo do texto.
 */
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

/**
 * Renderiza bullets no formato "Termo-chave: explicação." com o termo em destaque forte.
 */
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
  const [mobileReading, setMobileReading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showNoteBox, setShowNoteBox] = useState(false);

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return subjects;
    return subjects
      .map((s) => {
        if (s.subjectName.toLowerCase().includes(q)) return s;
        const matchingTopics = s.topics.filter((t) => {
          const hay = [
            t.topic,
            t.summary.overview,
            ...t.summary.sections.flatMap((sec) => [sec.title, sec.body, ...sec.bullets]),
            ...t.summary.keyPoints,
            ...t.summary.traps,
            ...t.summary.legalBase,
          ]
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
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

  const handleSelectTopic = (subjectId: string, topicKey: string) => {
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
    const win = window.open('', '_blank', 'width=880,height=740');
    if (!win) return;

    const esc = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br/>');

    const formatBulletHtml = (b: string) => {
      const idx = b.indexOf(':');
      if (idx > 1 && idx <= 68) {
        return `<strong>${esc(b.slice(0, idx))}:</strong> ${esc(b.slice(idx + 1).trim())}`;
      }
      return esc(b);
    };

    const chaptersHtml = visibleTopics
      .map(
        (t) => `
        <section class="chapter">
          <h2>${esc(t.topic)}</h2>
          <p class="lead">${esc(t.summary.overview)}</p>
          ${
            t.summary.legalBase.length
              ? `<div class="legal">Base legal: ${t.summary.legalBase.map(esc).join(' · ')}</div>`
              : ''
          }
          ${t.summary.sections
            .map(
              (sec, idx) => `
            <div class="sec">
              <h3>${String(idx + 1).padStart(2, '0')}. ${esc(sec.title)}</h3>
              <p>${esc(sec.body)}</p>
              <ul>${sec.bullets.map((b) => `<li>${formatBulletHtml(b)}</li>`).join('')}</ul>
            </div>`
            )
            .join('')}
          ${
            t.summary.keyPoints.length
              ? `<div class="box"><h4>Pontos-Chave para Memorizar</h4><ul>${t.summary.keyPoints.map((k) => `<li>${esc(k)}</li>`).join('')}</ul></div>`
              : ''
          }
          ${
            t.summary.traps.length
              ? `<div class="trap"><h4>Cuidado para Não Confundir</h4><ul>${t.summary.traps.map((tr) => `<li>${esc(tr)}</li>`).join('')}</ul></div>`
              : ''
          }
        </section>`
      )
      .join('');

    win.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8"/>
  <title>Resumo — ${esc(currentSubject.subjectName)}</title>
  <style>
    body { font-family: Georgia, 'Times New Roman', serif; color: #18181b; max-width: 700px; margin: 36px auto; padding: 0 24px; line-height: 1.75; }
    .eyebrow { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #71717a; font-weight: 700; }
    h1 { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 28px; margin: 6px 0 24px; letter-spacing: -0.02em; border-bottom: 2px solid #18181b; padding-bottom: 12px; }
    .chapter { margin-bottom: 36px; }
    h2 { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 20px; margin: 0 0 10px; }
    .lead { font-size: 15px; color: #3f3f46; margin: 0 0 14px; }
    .legal { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 11.5px; color: #52525b; margin-bottom: 18px; font-weight: 600; }
    .sec { margin-bottom: 22px; break-inside: avoid; }
    h3 { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 15px; margin: 0 0 8px; }
    p { margin: 0 0 10px; font-size: 14.5px; }
    ul { margin: 8px 0 12px 20px; padding: 0; font-size: 14px; }
    li { margin-bottom: 6px; }
    .box, .trap { margin-top: 16px; padding: 14px 16px; border-radius: 10px; break-inside: avoid; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    .box { background: #f4f4f5; border-left: 4px solid #18181b; }
    .trap { background: #fafafa; border: 1px dashed #71717a; }
    h4 { margin: 0 0 8px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; }
    .notes { margin-top: 28px; border-top: 1px solid #d4d4d8; padding-top: 16px; }
    @media print { body { margin: 10px auto; } }
  </style>
</head>
<body>
  <div class="eyebrow">Resumo de Revisão · ${esc(currentSubject.bloco)}</div>
  <h1>${esc(currentSubject.subjectName)}</h1>
  ${chaptersHtml}
  ${activeNote.trim() ? `<div class="notes"><h4>Minhas Anotações</h4><p>${esc(activeNote)}</p></div>` : ''}
  <script>window.onload = () => window.print();</script>
</body>
</html>`);
    win.document.close();
  };

  // Estado vazio minimalista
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
            Conforme você estudar as matérias, os assuntos que precisarem de reforço serão
            adicionados automaticamente aqui — organizados por matéria e prontos para uma leitura
            rápida e objetiva.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)] xl:grid-cols-[290px_minmax(0,1fr)]">
        {/* COLUNA ESQUERDA: Matérias e seus tópicos */}
        <aside
          className={`space-y-3 ${mobileReading ? 'hidden lg:block' : 'block'}`}
          aria-label="Matérias disponíveis para revisão"
        >
          <div className="px-1">
            <h1 className="text-xl font-black tracking-tight text-neutral-950 dark:text-white">
              Revisões
            </h1>
            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
              Clique em uma matéria para ler o resumo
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
                        {subj.topics.length === 1 ? 'tópico' : 'tópicos'} · ~{subj.readingMinutes}{' '}
                        min
                      </p>
                    </div>
                    <ChevronRight
                      className={`h-4 w-4 shrink-0 ${isSelected ? 'opacity-90' : 'opacity-40'}`}
                    />
                  </button>

                  {/* Subtópicos da matéria selecionada */}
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
                            onClick={() => handleSelectTopic(subj.subjectId, t.topicKey)}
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

        {/* COLUNA DIREITA: Resumo Teórico Editorial do Assunto */}
        <section
          className={`min-w-0 ${mobileReading ? 'block' : 'hidden lg:block'}`}
          aria-label="Resumo do assunto"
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

              <article className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
                {/* Cabeçalho Editorial da Matéria */}
                <header className="border-b border-neutral-200 px-6 py-6 dark:border-neutral-800 sm:px-10 sm:py-8">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-neutral-400 dark:text-neutral-500">
                        Resumo de Estudo · {currentSubject.bloco}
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

                  {/* Pills de tópicos quando houver 2+ na matéria */}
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

                {/* Corpo do Resumo — Leitura Fluida de Apostila */}
                <div className="px-6 py-7 sm:px-10 sm:py-10">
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
                        {/* Título do Tópico + Introdução */}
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

                        {/* Seções Temáticas */}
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

                        {/* Pontos-Chave para Memorizar */}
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

                        {/* Cuidado para Não Confundir */}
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
                </div>

                {/* Rodapé discreto para anotações próprias */}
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
                    <div className="max-w-[70ch] space-y-2">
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
