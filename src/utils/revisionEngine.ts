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
  whyYouMissed: string;
  coreRule: string;
  watchOut: string | null;
  legalRefs: string[];
  wrongCount: number;
  firstWrongAt: number;
  lastWrongAt: number;
  mastered: boolean;
  masteredAt?: number;
  reviewedAt?: number;
}

export interface RevisionTopicGroup {
  topicKey: string; // `${subjectId}::${topic}`
  subjectId: string;
  subjectName: string;
  bloco: 'Bloco I' | 'Bloco II' | 'Bloco III';
  topic: string;
  points: RevisionPoint[];
  activeCount: number; // still not mastered
  masteredCount: number;
  reviewedCount: number;
  recurrentCount: number;
  lastWrongAt: number;
  allLegalRefs: string[];
  consolidatedTakeaways: string[];
}

export interface RevisionSubjectGroup {
  subjectId: string;
  subjectName: string;
  bloco: 'Bloco I' | 'Bloco II' | 'Bloco III';
  topics: RevisionTopicGroup[];
  totalPoints: number;
  activePoints: number;
  masteredPoints: number;
  reviewedPoints: number;
  lastWrongAt: number;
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
 * Diagnostica POR QUE o usuário errou (sem mostrar o enunciado nem o formato da questão),
 * contrastando o desvio mental cometido com o conceito que precisa ser fixado.
 */
function buildWhyYouMissed(q: Question, err: ErrorHistoryEntry): string {
  const wrongSel = (err.lastWrongSelected || '').toUpperCase();
  const ans = (q.answer || '').toUpperCase();
  const isNegativeCmd = /\b(EXCETO|INCORRET[AO]|ERRAD[AO]|NÃO\s+integra|NÃO\s+é|NÃO\s+compõe|NÃO\s+possui|inadequadamente|falsa)\b/i.test(
    q.statement
  );

  let baseReason = '';

  if (q.type === 'certo_errado') {
    if (wrongSel === 'CERTO' && ans === 'ERRADO') {
      baseReason =
        'Você validou como verdadeira uma formulação que continha erro conceitual, inversão de regra ou generalização indevida. Foque exatamente no critério que invalida esse tipo de afirmação.';
    } else if (wrongSel === 'ERRADO' && ans === 'CERTO') {
      baseReason =
        'Você rejeitou uma regra correta como se fosse falsa — geralmente por desconfiar de um detalhe válido ou confundir a regra geral com uma exceção. Fixe o fundamento abaixo para reconhecê-lo com segurança.';
    } else {
      baseReason =
        'Houve insegurança no julgamento deste conceito. Revise a distinção exata abaixo para consolidar a regra.';
    }
  } else {
    const wrongOpt = q.options?.find((o) => o.letter.toUpperCase() === wrongSel);
    const correctOpt = q.options?.find((o) => o.letter.toUpperCase() === ans);

    if (wrongOpt && correctOpt) {
      const wShort = truncateClean(wrongOpt.text, 95);
      const cShort = truncateClean(correctOpt.text, 95);

      if (isNegativeCmd) {
        baseReason = `Neste ponto de exceção/exclusão, você associou a ideia de «${wShort}», mas o elemento que foge à regra (ou caracteriza a exceção cobrada) é «${cShort}».`;
      } else if (/^[VF]\s*[–-]/.test(wShort)) {
        baseReason =
          'Você inverteu o julgamento de verdadeiro/falso em pelo menos uma das proposições deste tema. Revise cada critério isoladamente abaixo para não cair na inversão.';
      } else {
        baseReason = `Você confundiu o conceito ao associar a ideia de «${wShort}», quando o entendimento correto aplicável envolve «${cShort}».`;
      }
    } else {
      baseReason =
        'Houve confusão entre conceitos próximos dentro deste assunto. Fixe a regra central e o ponto de diferenciação abaixo.';
    }
  }

  if (err.wrongCount >= 2) {
    baseReason += ` (Atenção: erro reincidente — ${err.wrongCount}x neste mesmo conceito.)`;
  }

  return baseReason;
}

/**
 * Monta toda a árvore dinâmica de Revisões (Matéria Geral -> Tópicos -> Pontos de Resumo)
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
      'Revise a fundamentação teórica e os critérios distintivos deste conceito antes de retomar a prática.';

    const legalRefs = extractLegalRefs(rawComment);
    const watchOut = extractWatchOut(cleanTheory);
    const conceptTitle = deriveConceptTitle(q, cleanTheory, legalRefs);
    const whyYouMissed = buildWhyYouMissed(q, err);

    const currentAns = answers[qId];
    const mastered = Boolean(currentAns?.isCorrect ?? err.masteredAfterError);

    const point: RevisionPoint = {
      questionId: qId,
      subjectId: subject.id,
      subjectName: subject.name,
      bloco: subject.bloco,
      topic,
      conceptTitle,
      whyYouMissed,
      coreRule: cleanTheory,
      watchOut,
      legalRefs,
      wrongCount: err.wrongCount || 1,
      firstWrongAt: err.firstWrongAt || Date.now(),
      lastWrongAt: err.lastWrongAt || Date.now(),
      mastered,
      masteredAt: err.masteredAt,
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
      // Ordena: não superados primeiro, depois reincidentes, depois mais recentes
      points.sort((a, b) => {
        if (a.mastered !== b.mastered) return a.mastered ? 1 : -1;
        if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
        return b.lastWrongAt - a.lastWrongAt;
      });

      const legalSet = new Set<string>();
      const takeaways: string[] = [];
      for (const p of points) {
        for (const ref of p.legalRefs) legalSet.add(ref);
        // Pega a primeira frase de cada regra para o resumo relâmpago do tópico
        const firstSentence = p.coreRule.split(/(?<=[.!?])\s+/)[0]?.trim();
        if (firstSentence && firstSentence.length >= 20) {
          takeaways.push(firstSentence);
        }
      }

      const activeCount = points.filter((p) => !p.mastered).length;
      const masteredCount = points.length - activeCount;
      const reviewedCount = points.filter((p) => Boolean(p.reviewedAt)).length;
      const recurrentCount = points.filter((p) => p.wrongCount >= 2).length;
      const lastWrongAt = Math.max(...points.map((p) => p.lastWrongAt));

      topics.push({
        topicKey: `${subject.id}::${topic}`,
        subjectId: subject.id,
        subjectName: subject.name,
        bloco: subject.bloco,
        topic,
        points,
        activeCount,
        masteredCount,
        reviewedCount,
        recurrentCount,
        lastWrongAt,
        allLegalRefs: Array.from(legalSet),
        consolidatedTakeaways: takeaways,
      });
    }

    // Ordena tópicos: mais erros ativos primeiro, depois mais recente
    topics.sort((a, b) => b.activeCount - a.activeCount || b.lastWrongAt - a.lastWrongAt);

    const totalPoints = topics.reduce((s, t) => s + t.points.length, 0);
    const activePoints = topics.reduce((s, t) => s + t.activeCount, 0);
    const masteredPoints = topics.reduce((s, t) => s + t.masteredCount, 0);
    const reviewedPoints = topics.reduce((s, t) => s + t.reviewedCount, 0);
    const lastWrongAt = Math.max(...topics.map((t) => t.lastWrongAt));

    result.push({
      subjectId: subject.id,
      subjectName: subject.name,
      bloco: subject.bloco,
      topics,
      totalPoints,
      activePoints,
      masteredPoints,
      reviewedPoints,
      lastWrongAt,
    });
  }

  // Ordena matérias: mais pontos ativos primeiro, depois mais recente
  result.sort((a, b) => b.activePoints - a.activePoints || b.lastWrongAt - a.lastWrongAt);

  return result;
}

/**
 * Gera uma versão em Markdown limpo do resumo do tópico (para copiar ou salvar como apostila).
 */
export function exportTopicSummaryMarkdown(
  topic: RevisionTopicGroup,
  personalNote?: string
): string {
  const lines: string[] = [
    `# Revisão Direcionada — ${topic.subjectName}`,
    `## Tópico: ${topic.topic}`,
    '',
    `- **Pontos de atenção mapeados:** ${topic.points.length} (${topic.activeCount} em reforço · ${topic.masteredCount} superados)`,
  ];

  if (topic.allLegalRefs.length > 0) {
    lines.push(`- **Base Legal / Dispositivos:** ${topic.allLegalRefs.join(' | ')}`);
  }

  lines.push('', '---', '');

  topic.points.forEach((p, idx) => {
    const status = p.mastered ? 'Superado' : p.wrongCount >= 2 ? `Reincidente (${p.wrongCount}x)` : 'Em reforço';
    lines.push(`### ${idx + 1}. ${p.conceptTitle} _[${status}]_`);
    lines.push('');
    lines.push(`**Por que houve erro:** ${p.whyYouMissed}`);
    lines.push('');
    lines.push(`**O que fixar:** ${p.coreRule}`);
    if (p.watchOut) {
      lines.push('');
      lines.push(`> **Não confundir:** ${p.watchOut}`);
    }
    if (p.legalRefs.length > 0) {
      lines.push('');
      lines.push(`_Referências:_ ${p.legalRefs.join(' · ')}`);
    }
    lines.push('');
  });

  if (personalNote && personalNote.trim()) {
    lines.push('---', '', '## Minhas Anotações e Mnemônicos', '', personalNote.trim(), '');
  }

  return lines.join('\n');
}
