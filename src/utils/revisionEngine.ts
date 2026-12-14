import rawComments from '../data/comments.json';
import type { AnswerRecord, ErrorHistoryEntry, Question } from '../types';

const commentsMap = rawComments as Record<string, string>;

export interface RevisionPoint {
  questionId: string;
  subjectId: string;
  subjectName: string;
  bloco: 'Bloco I' | 'Bloco II' | 'Bloco III';
  topic: string;
  conceptTitle: string;
  paragraphs: string[];
  bulletItems: string[];
  highlightNote: string | null;
  coreRule: string;
  legalRefs: string[];
  lastWrongAt: number;
  reviewedAt?: number;
}

export interface RevisionTopicGroup {
  topicKey: string; // `${subjectId}::${topic}`
  subjectId: string;
  subjectName: string;
  bloco: 'Bloco I' | 'Bloco II' | 'Bloco III';
  topic: string;
  points: RevisionPoint[];
  lastWrongAt: number;
  allLegalRefs: string[];
  readingMinutes: number;
}

export interface RevisionSubjectGroup {
  subjectId: string;
  subjectName: string;
  bloco: 'Bloco I' | 'Bloco II' | 'Bloco III';
  topics: RevisionTopicGroup[];
  totalPoints: number;
  lastWrongAt: number;
  readingMinutes: number;
}

interface GeneralSubject {
  id: string;
  name: string;
  bloco: 'Bloco I' | 'Bloco II' | 'Bloco III';
}

/**
 * Unifica disciplinas específicas e cadernos avulsos em sua Matéria Geral.
 * Ex.: "Interpretação de Texto" -> "Língua Portuguesa";
 *      "Código de Trânsito Brasileiro" / "Legislação 1" -> "Legislação de Trânsito (CTB)".
 */
export function normalizeGeneralSubject(q: Question): GeneralSubject {
  const raw = `${q.discipline || ''} ${q.disciplineId || ''}`.toLowerCase();

  if (
    raw.includes('portugu') ||
    raw.includes('interpreta') ||
    raw.includes('redaç') ||
    raw.includes('gramát') ||
    raw.includes('tipologia')
  ) {
    return { id: 'lingua-portuguesa', name: 'Língua Portuguesa', bloco: 'Bloco I' };
  }
  if (raw.includes('trânsito') || raw.includes('transito') || raw.includes('ctb') || raw.includes('legislação 1') || raw.includes('legislacao-1')) {
    return { id: 'legislacao-de-transito', name: 'Legislação de Trânsito (CTB)', bloco: 'Bloco II' };
  }
  if (raw.includes('administrativ')) {
    return { id: 'direito-administrativo', name: 'Direito Administrativo', bloco: 'Bloco III' };
  }
  if (raw.includes('constituc') || raw.includes('constituinte')) {
    return { id: 'direito-constitucional', name: 'Direito Constitucional', bloco: 'Bloco III' };
  }
  if (raw.includes('processual penal') || raw.includes('dpp')) {
    return { id: 'direito-processual-penal', name: 'Direito Processual Penal', bloco: 'Bloco III' };
  }
  if (raw.includes('penal')) {
    return { id: 'direito-penal', name: 'Direito Penal', bloco: 'Bloco III' };
  }
  if (raw.includes('especial') || raw.includes('extravagante')) {
    return { id: 'legislacao-especial', name: 'Legislação Especial', bloco: 'Bloco III' };
  }
  if (raw.includes('direitos humanos')) {
    return { id: 'direitos-humanos', name: 'Direitos Humanos', bloco: 'Bloco III' };
  }
  if (raw.includes('raciocínio') || raw.includes('raciocinio')) {
    return { id: 'raciocinio-logico', name: 'Raciocínio Lógico', bloco: 'Bloco I' };
  }
  if (raw.includes('matemát') || raw.includes('matemat')) {
    return { id: 'matematica', name: 'Matemática', bloco: 'Bloco I' };
  }
  if (raw.includes('informát') || raw.includes('informat')) {
    return { id: 'informatica', name: 'Informática', bloco: 'Bloco I' };
  }
  if (raw.includes('física') || raw.includes('fisica')) {
    return { id: 'fisica', name: 'Física', bloco: 'Bloco I' };
  }
  if (raw.includes('ética') || raw.includes('etica')) {
    return { id: 'etica-e-cidadania', name: 'Ética e Cidadania', bloco: 'Bloco I' };
  }
  if (raw.includes('geopol')) {
    return { id: 'geopolitica', name: 'Geopolítica Brasileira', bloco: 'Bloco I' };
  }
  if (raw.includes('estrangeira') || raw.includes('inglês') || raw.includes('espanhol')) {
    return { id: 'lingua-estrangeira', name: 'Língua Estrangeira', bloco: 'Bloco I' };
  }

  return {
    id: q.disciplineId || q.discipline.toLowerCase().replace(/\s+/g, '-'),
    name: q.discipline || 'Outras Matérias',
    bloco: q.bloco || 'Bloco I',
  };
}

function truncateClean(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim().replace(/[.;:,]+$/, '');
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[.;:,]+$/, '') + '…';
}

function capitalizeFirst(text: string): string {
  const t = text.trim();
  if (!t) return '';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/**
 * Extrai referências legais (artigos, leis, súmulas, decretos, CF/88, CTB, CP, CPP).
 */
function extractLegalRefs(text: string): string[] {
  const found = new Set<string>();
  const patterns = [
    /\bArts?\.?\s*\d+[º°]?(?:-[A-Z])?(?:,\s*(?:§\s*\d+[º°]?|parágrafo único|[IVXLCDM]+|alínea\s+[a-z]))*(?:\s+(?:do|da)\s+(?:CTB|CF\/88|CF|CP|CPP|ADCT|ECA|CC|Código\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+))?/gi,
    /\bLei\s+(?:Complementar\s+)?n[º°.]?\s*[\d.]+\/\d{2,4}\b/gi,
    /\bDecreto(?:-Lei)?\s+n[º°.]?\s*[\d.]+\/\d{2,4}\b/gi,
    /\bSúmula(?:\s+Vinculante)?\s+n?[º°.]?\s*\d+(?:\s+do\s+(?:STF|STJ))?/gi,
    /\bResolução\s+(?:CONTRAN\s+)?n?[º°.]?\s*\d+\/\d{2,4}\b/gi,
  ];

  for (const pat of patterns) {
    let m: RegExpExecArray | null;
    while ((m = pat.exec(text)) !== null) {
      const ref = m[0].replace(/\s+/g, ' ').trim().replace(/[.,;]+$/, '');
      if (ref.length >= 4 && ref.length <= 65) {
        found.add(ref);
      }
    }
  }
  return Array.from(found).slice(0, 5);
}

/**
 * Transforma o comentário bruto de questão em prosa limpa de resumo teórico,
 * removendo referências a "Gabarito", "Letra X", "Alternativa correta" e frases de eliminação.
 */
function cleanCommentToTheory(rawComment: string): string {
  if (!rawComment) return '';
  let text = rawComment.trim();

  // Remove prefixos típicos de gabarito/alternativa
  const leadingPatterns = [
    /^Gabarito(?:\s+do\s+material)?:\s*(?:Letra\s+[A-E]|CERTO|ERRADO)\.\s*/i,
    /^(?:ERRADO|CERTO|CORRETO|INCORRETO)\.\s*/i,
    /^(?:A\s+)?(?:alternativa|opção|letra)\s+(?:correta|certa|adequada)\s+(?:é|está\s+na)\s+(?:a\s+)?(?:\(?[A-E]\)?|letra\s+[A-E])[.,:]?\s*(?:pois|porque|uma\s+vez\s+que|visto\s+que|já\s+que)?\s*/i,
    /^(?:A\s+)?grafia\s+correta\s+está\s+na\s+alternativa\s+[A-E]\s*/i,
    /^A\s+questão\s+(?:pode\s+ser\s+melhor\s+resolvida\s+por\s+eliminação|trata|aborda|cobra|exige|pede)\.\s*/i,
    /^Observe\s+que\s+o\s+comando\s+da\s+questão\s+solicita[^.]+\.\s*/i,
    /^Vamos\s+analisar\s+cada\s+uma\s+das\s+afirmativas:\s*/i,
  ];

  for (let pass = 0; pass < 2; pass++) {
    for (const pat of leadingPatterns) {
      text = text.replace(pat, '');
    }
  }

  // Remove frases finais puramente de eliminação de alternativas
  const trailingPatterns = [
    /\s*Com\s+isso,\s+todas\s+as\s+outras\s+alternativas\s+(?:são\s+invalidadas|estão\s+incorretas|ficam\s+descartadas)\.?$/i,
    /\s*Isso\s+exclui\s+todas\s+as\s+outras\s+alternativas\.?$/i,
    /\s*(?:Por\s+exclusão|Logo|Portanto|Assim),\s*(?:o\s+gabarito\s+é\s+(?:a\s+)?letra\s+[A-E]|devem?-se\s+desconsiderar\s+todas\s+as\s+outras\s+alternativas[^.]*)\.?$/i,
    /\s*As\s+(?:demais|outras)\s+(?:alternativas|opções)\s+(?:estão\s+incorretas|não\s+se\s+aplicam[^.]*|são\s+inadequadas)\.?$/i,
    /\s*A\s+sequência\s+correta,\s*então,\s*é\s*[^.]+\.?$/i,
    /\s*(?:Gabarito|Resposta):?\s*(?:Letra\s+)?[A-E]\.?$/i,
  ];

  for (let pass = 0; pass < 2; pass++) {
    for (const pat of trailingPatterns) {
      text = text.replace(pat, '');
    }
  }

  // Limpa referências parentéticas a letras soltas como "(D)" ou "pela alternativa d)"
  text = text
    .replace(/,?\s*como\s+corretamente\s+afirmado\s+pela\s+alternativa\s+[a-e]\)/gi, '')
    .replace(/\s*\([A-E]\)/g, '')
    .replace(/\bEm\s+\([A-E]\),?\s*/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return capitalizeFirst(text);
}

/**
 * Identifica uma frase de contraste / pegadinha ("Não confundir") dentro do comentário limpo.
 */
function extractWatchOut(cleanTheory: string): string | null {
  const sentences = cleanTheory
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 28 && s.length <= 280);

  const contrastMatchers = [
    /\bnão\s+se\s+trata\s+de\b/i,
    /\bnão\s+(?:confundir|se\s+confunde|se\s+restringe|integra|possui|compete|cabe|é\s+cabível)\b/i,
    /\b(?:muita\s+)?atenção[!:,]/i,
    /\bcuidado\b/i,
    /\bdiferentemente\s+de\b/i,
    /\bao\s+contrário\s+de\b/i,
    /\bjá\s+(?:o|a|os|as|em|no|na)\b/i,
    /\bno\s+entanto\b/i,
    /\btodavia\b/i,
    /\bentretanto\b/i,
    /\bporém\b/i,
    /\bexceto\b/i,
    /\bvedad[oa]s?\b/i,
    /\bsalvo\b/i,
    /\bfalácia\b/i,
  ];

  for (const pat of contrastMatchers) {
    const match = sentences.find((s) => pat.test(s));
    if (match && match !== cleanTheory) {
      return match;
    }
  }
  return null;
}

/**
 * Gera um título conceitual curto (sem menção à questão) para o bloco de resumo.
 */
function deriveConceptTitle(q: Question, cleanTheory: string, legalRefs: string[]): string {
  // 1. Termo definido em caixa alta com dois-pontos (ex.: "ACOSTAMENTO: ...")
  const capsDef = cleanTheory.match(/^([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ\s-]{2,42}):/);
  if (capsDef) {
    return capitalizeFirst(capsDef[1].toLowerCase());
  }

  // 2. Se for múltipla escolha com opção correta bem curta e conceitual (ex.: "dissertativo-expositivo", "fuga do assunto", "CONTRAN")
  if (q.type === 'multipla_escolha' && q.options?.length) {
    const correctOpt = q.options.find((o) => o.letter.toUpperCase() === q.answer.toUpperCase());
    if (correctOpt) {
      const optClean = correctOpt.text.replace(/[.;:]+$/, '').trim();
      const isNegativeCmd = /\b(EXCETO|INCORRET[AO]|ERRAD[AO]|NÃO\s+integra|NÃO\s+é|NÃO\s+se|falsa)\b/i.test(
        q.statement
      );
      if (optClean.length >= 4 && optClean.length <= 52 && !/^[VF]\s*[–-]/.test(optClean)) {
        return isNegativeCmd
          ? `Exceção à regra: ${capitalizeFirst(optClean)}`
          : capitalizeFirst(optClean);
      }
    }
  }

  // 3. Se houver referência legal clara logo no início
  if (legalRefs.length > 0) {
    const firstSentence = cleanTheory.split(/[.!?\n]/)[0] || '';
    const snippet = truncateClean(firstSentence.replace(/^CTB\s*[—–-]\s*/i, ''), 64);
    if (snippet.length >= 16) return snippet;
    return `Regra da ${legalRefs[0]}`;
  }

  // 4. Primeira cláusula conceitual do resumo
  const firstClause = cleanTheory.split(/[.!?\n]/)[0] || q.topic;
  return truncateClean(firstClause, 66);
}

/**
 * Quebra um bloco de teoria em parágrafos curtos e escaneáveis (e lista de incisos/itens se houver)
 * para tornar a leitura leve, fluida e atrativa.
 */
function formatReadableBlocks(
  cleanTheory: string,
  highlightNote: string | null
): { paragraphs: string[]; bulletItems: string[] } {
  const rawParas = cleanTheory
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const paragraphs: string[] = [];
  const bulletItems: string[] = [];

  for (const para of rawParas) {
    // Detecta enumeração legal de incisos (ex.: "I – ...; II – ...; III – ...")
    const incisoMatches = para.match(/(?:^|;\s*)[IVXLCDM]{1,4}\s*[–—-]\s+/g);
    if (incisoMatches && incisoMatches.length >= 2) {
      const firstIdx = para.search(/[IVXLCDM]{1,4}\s*[–—-]\s+/);
      if (firstIdx > 0) {
        const intro = para.slice(0, firstIdx).trim();
        if (intro) paragraphs.push(intro);
      }
      const rest = para.slice(Math.max(0, firstIdx));
      const parts = rest
        .split(/(?=(?:^|;\s*)[IVXLCDM]{1,4}\s*[–—-]\s+)/)
        .map((s) => s.replace(/^;\s*/, '').trim())
        .filter(Boolean);
      bulletItems.push(...parts);
      continue;
    }

    // Se o parágrafo for longo (> 260 chars), divide suavemente em blocos de 2 frases para leitura respirada
    if (para.length > 260) {
      const sentences = para
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);

      if (sentences.length >= 3) {
        let chunk = '';
        for (const s of sentences) {
          // Evita repetir a frase que já irá para o destaque lateral
          if (highlightNote && s === highlightNote && sentences.length >= 3) {
            if (chunk) {
              paragraphs.push(chunk.trim());
              chunk = '';
            }
            continue;
          }
          if (chunk && (chunk.length + s.length > 240)) {
            paragraphs.push(chunk.trim());
            chunk = s;
          } else {
            chunk = chunk ? `${chunk} ${s}` : s;
          }
        }
        if (chunk.trim()) paragraphs.push(chunk.trim());
        continue;
      }
    }

    paragraphs.push(para);
  }

  return {
    paragraphs: paragraphs.length > 0 ? paragraphs : [cleanTheory],
    bulletItems,
  };
}

function estimateReadingMinutes(wordCount: number): number {
  return Math.max(1, Math.ceil(wordCount / 180));
}

/**
 * Monta toda a árvore dinâmica de Revisões (Matéria Geral -> Tópicos -> Resumos limpos)
 * exclusivamente a partir das questões que o usuário errou (atuais ou históricas).
 */
export function buildRevisionTree(
  allQuestions: Question[],
  answers: Record<string, AnswerRecord>,
  errorHistory: Record<string, ErrorHistoryEntry>,
  revisionReviewed: Record<string, number>
): RevisionSubjectGroup[] {
  const questionById = new Map<string, Question>();
  for (const q of allQuestions) {
    questionById.set(q.id, q);
  }

  // Reúne todos os IDs que já foram errados (do errorHistory + qualquer resposta atual errada)
  const effectiveErrors = new Map<string, ErrorHistoryEntry>();
  for (const [qId, entry] of Object.entries(errorHistory)) {
    effectiveErrors.set(qId, entry);
  }
  for (const [qId, rec] of Object.entries(answers)) {
    if (rec && !rec.isCorrect && !effectiveErrors.has(qId)) {
      effectiveErrors.set(qId, {
        firstWrongAt: rec.timestamp || Date.now(),
        lastWrongAt: rec.timestamp || Date.now(),
        wrongCount: 1,
        lastWrongSelected: rec.selected,
        wrongSelections: rec.selected ? [rec.selected] : [],
        masteredAfterError: false,
      });
    }
  }

  const subjectsMap = new Map<
    string,
    {
      subject: GeneralSubject;
      topicsMap: Map<string, RevisionPoint[]>;
    }
  >();

  for (const [qId, err] of effectiveErrors.entries()) {
    const q = questionById.get(qId);
    if (!q) continue;

    const subject = normalizeGeneralSubject(q);
    const topic = (q.topic || 'Conceitos Gerais').trim();
    const rawComment = q.comment || commentsMap[q.id] || '';
    const cleanTheory =
      cleanCommentToTheory(rawComment) ||
      'Revise a fundamentação teórica e os critérios distintivos deste conceito.';

    const legalRefs = extractLegalRefs(rawComment);
    const highlightNote = extractWatchOut(cleanTheory);
    const conceptTitle = deriveConceptTitle(q, cleanTheory, legalRefs);
    const { paragraphs, bulletItems } = formatReadableBlocks(cleanTheory, highlightNote);

    const point: RevisionPoint = {
      questionId: qId,
      subjectId: subject.id,
      subjectName: subject.name,
      bloco: subject.bloco,
      topic,
      conceptTitle,
      paragraphs,
      bulletItems,
      highlightNote,
      coreRule: cleanTheory,
      legalRefs,
      lastWrongAt: err.lastWrongAt || Date.now(),
      reviewedAt: revisionReviewed[qId],
    };

    let subjEntry = subjectsMap.get(subject.id);
    if (!subjEntry) {
      subjEntry = { subject, topicsMap: new Map() };
      subjectsMap.set(subject.id, subjEntry);
    }
    const list = subjEntry.topicsMap.get(topic) || [];
    list.push(point);
    subjEntry.topicsMap.set(topic, list);
  }

  const result: RevisionSubjectGroup[] = [];

  for (const { subject, topicsMap } of subjectsMap.values()) {
    const topics: RevisionTopicGroup[] = [];

    for (const [topic, points] of topicsMap.entries()) {
      points.sort((a, b) => b.lastWrongAt - a.lastWrongAt);

      const legalSet = new Set<string>();
      let words = 0;
      for (const p of points) {
        for (const ref of p.legalRefs) legalSet.add(ref);
        words += p.coreRule.split(/\s+/).length;
      }

      const lastWrongAt = Math.max(...points.map((p) => p.lastWrongAt));

      topics.push({
        topicKey: `${subject.id}::${topic}`,
        subjectId: subject.id,
        subjectName: subject.name,
        bloco: subject.bloco,
        topic,
        points,
        lastWrongAt,
        allLegalRefs: Array.from(legalSet),
        readingMinutes: estimateReadingMinutes(words),
      });
    }

    topics.sort((a, b) => b.lastWrongAt - a.lastWrongAt);

    const totalPoints = topics.reduce((s, t) => s + t.points.length, 0);
    const lastWrongAt = Math.max(...topics.map((t) => t.lastWrongAt));
    const totalWords = topics.reduce(
      (s, t) => s + t.points.reduce((ps, p) => ps + p.coreRule.split(/\s+/).length, 0),
      0
    );

    result.push({
      subjectId: subject.id,
      subjectName: subject.name,
      bloco: subject.bloco,
      topics,
      totalPoints,
      lastWrongAt,
      readingMinutes: estimateReadingMinutes(totalWords),
    });
  }

  result.sort((a, b) => b.lastWrongAt - a.lastWrongAt);

  return result;
}

/**
 * Gera uma versão em Markdown limpo do resumo da matéria/tópico (somente texto teórico).
 */
export function exportRevisionMarkdown(
  subjectName: string,
  topics: RevisionTopicGroup[],
  personalNote?: string
): string {
  const lines: string[] = [`# Resumo de Revisão — ${subjectName}`, ''];

  for (const topic of topics) {
    lines.push(`## ${topic.topic}`, '');
    topic.points.forEach((p, idx) => {
      lines.push(`### ${idx + 1}. ${p.conceptTitle}`, '');
      for (const para of p.paragraphs) {
        lines.push(para, '');
      }
      if (p.bulletItems.length > 0) {
        for (const item of p.bulletItems) {
          lines.push(`- ${item}`);
        }
        lines.push('');
      }
      if (p.highlightNote) {
        lines.push(`> **Ponto de atenção:** ${p.highlightNote}`, '');
      }
      if (p.legalRefs.length > 0) {
        lines.push(`_Base legal: ${p.legalRefs.join(' · ')}_`, '');
      }
    });
  }

  if (personalNote && personalNote.trim()) {
    lines.push('---', '', '## Minhas Anotações', '', personalNote.trim(), '');
  }

  return lines.join('\n');
}
