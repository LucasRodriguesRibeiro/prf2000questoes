import rawComments from '../data/comments.json';
import rawTopicSummaries from '../data/topicSummaries.json';
import type { AnswerRecord, ErrorHistoryEntry, Question } from '../types';

export interface TopicSummarySection {
  title: string;
  body: string;
  bullets: string[];
}

export interface TopicSummaryContent {
  overview: string;
  sections: TopicSummarySection[];
  keyPoints: string[];
  traps: string[];
  legalBase: string[];
}

const commentsMap = rawComments as Record<string, string>;
const topicSummaries = rawTopicSummaries as Record<string, TopicSummaryContent>;

export interface RevisionErrorItem {
  question: Question;
  selectedWrong: string;
  selectedWrongText: string | null;
  correctAnswerText: string | null;
  whyYouMissed: string;
  explanation: string;
  wrongCount: number;
  lastWrongAt: number;
  mastered: boolean;
}

export interface RevisionTopicGroup {
  topicKey: string; // `${subjectId}::${canonicalTopic}`
  subjectId: string;
  subjectName: string;
  bloco: 'Bloco I' | 'Bloco II' | 'Bloco III';
  topic: string;
  errors: RevisionErrorItem[];
  activeErrorCount: number;
  masteredErrorCount: number;
  summary: TopicSummaryContent;
  lastWrongAt: number;
  readingMinutes: number;
}

export interface RevisionSubjectGroup {
  subjectId: string;
  subjectName: string;
  bloco: 'Bloco I' | 'Bloco II' | 'Bloco III';
  topics: RevisionTopicGroup[];
  totalErrors: number;
  activeErrors: number;
  masteredErrors: number;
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
  if (
    raw.includes('trânsito') ||
    raw.includes('transito') ||
    raw.includes('ctb') ||
    raw.includes('legislação 1') ||
    raw.includes('legislacao-1')
  ) {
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

/**
 * Unifica nomes de tópicos equivalentes entre o banco geral e os cadernos de Matérias.
 */
export function normalizeCanonicalTopic(topic: string): string {
  const s = (topic || 'Conceitos Gerais').trim();
  if (s === 'Tipologia Textual e Gêneros') return 'Tipologias e Gêneros Textuais';
  if (s === 'Organização da Administração Pública') return 'Organização Administrativa';
  if (s === 'Disposições Preliminares e Sistema Nacional de Trânsito') {
    return 'Disposições Preliminares e Sistema Nacional de Trânsito (SNT)';
  }
  if (s === 'Princípios Fundamentais') {
    return 'Princípios Fundamentais e Teoria da Constituição';
  }
  if (s === 'Lei Penal no Tempo e Espaço') {
    return 'Princípios Penais e Aplicação da Lei Penal';
  }
  if (s === 'Rito Sumaríssimo: Juizados Especiais Criminais') {
    return 'Juizados Especiais Criminais (Lei nº 9.099/1995)';
  }
  if (
    s === 'Organização Administrativa – Estudo dos Órgãos' ||
    s === 'Organização Administrativa – Estudo da Adm. Indireta – Autarquias e Fundações'
  ) {
    return 'Organização Administrativa';
  }
  if (
    s === '1 – Direitos e Garantias Fundamentais I' ||
    s === '2 – Direitos e Garantias Fundamentais II' ||
    s === 'Teoria Geral dos Direitos e Garantias Fundamentais'
  ) {
    return 'Direitos e Garantias Fundamentais';
  }
  if (
    s === '3 – Princípios do Direito Penal – Legalidade' ||
    s === '4 – Princípios do Direito Penal II'
  ) {
    return 'Princípios Penais e Aplicação da Lei Penal';
  }
  if (s === '3 – Ação Penal III') {
    return 'Ação Penal';
  }
  if (s === '3 – CTB – Art. 5º ao 9º' || s === '4 – CTB – Art. 10 ao 12') {
    return 'Disposições Preliminares e Sistema Nacional de Trânsito (SNT)';
  }
  if (s === '3 – Ortografia – Acentuação' || s === '4 – Ortografia – Hífen') {
    return 'Ortografia Oficial e Acentuação Gráfica';
  }
  if (s === 'Agentes Públicos') {
    return 'Agentes Públicos e Regime Jurídico (Lei nº 8.112/1990)';
  }
  return s;
}

function countSummaryWords(summary: TopicSummaryContent): number {
  const parts: string[] = [
    summary.overview,
    ...summary.sections.flatMap((s) => [s.title, s.body, ...s.bullets]),
    ...summary.keyPoints,
    ...summary.traps,
  ];
  return parts.join(' ').trim().split(/\s+/).filter(Boolean).length;
}

function estimateReadingMinutes(wordCount: number): number {
  return Math.max(1, Math.ceil(wordCount / 190));
}

function getSummaryForTopic(
  topicKey: string,
  subjectName: string,
  topic: string
): TopicSummaryContent {
  const exact = topicSummaries[topicKey];
  if (exact) return exact;

  return {
    overview: `Resumo de estudo sobre ${topic} dentro de ${subjectName}. Utilize este espaço para revisar os fundamentos centrais e consolidar seus conceitos-chave.`,
    sections: [
      {
        title: `Fundamentos de ${topic}`,
        body: `Concentre sua leitura nos conceitos estruturantes, nas classificações doutrinárias e nas regras gerais aplicáveis a ${topic}.`,
        bullets: [
          'Conceito central: identifique a definição exata do instituto e sua finalidade principal.',
          'Regra e exceções: separe sempre a regra geral das hipóteses excepcionais.',
        ],
      },
    ],
    keyPoints: ['Revise periodicamente os conceitos-chave e os dispositivos normativos aplicáveis.'],
    traps: ['Evite generalizações absolutas sem confirmar se há exceções expressas na regra.'],
    legalBase: [],
  };
}

function buildWhyYouMissed(q: Question, selectedWrong: string, wrongCount: number): string {
  const sel = (selectedWrong || '').toUpperCase();
  const ans = (q.answer || '').toUpperCase();
  const isNegativeCmd =
    /\b(EXCETO|INCORRET[AO]|ERRAD[AO]|NÃO\s+integra|NÃO\s+é|NÃO\s+compõe|NÃO\s+possui|inadequadamente|falsa)\b/i.test(
      q.statement
    );

  let msg = '';
  if (q.type === 'certo_errado') {
    if (sel === 'CERTO' && ans === 'ERRADO') {
      msg =
        'Você julgou o item como CERTO, mas ele é ERRADO. A afirmação traz um erro conceitual, exceção omitida ou inversão da regra.';
    } else if (sel === 'ERRADO' && ans === 'CERTO') {
      msg =
        'Você julgou o item como ERRADO, mas ele é CERTO. A afirmação reproduz corretamente a regra/entendimento cobrado pela banca.';
    } else {
      msg = `Você marcou ${sel || 'uma resposta incorreta'}, mas o gabarito oficial é ${ans}.`;
    }
  } else {
    if (isNegativeCmd) {
      msg = `Atenção ao comando negativo/de exceção da questão: você marcou a alternativa ${sel}, mas a resposta correta é a alternativa ${ans}.`;
    } else {
      msg = `Você marcou a alternativa ${sel}, mas o gabarito correto é a alternativa ${ans}. Veja abaixo o motivo exato do erro e o fundamento da resposta certa.`;
    }
  }

  if (wrongCount >= 2) {
    msg += ` (Você já errou esta questão ${wrongCount} vezes.)`;
  }

  return msg;
}

/**
 * Constrói a árvore dinâmica de Revisões (Matéria Geral -> Tópicos),
 * contendo todas as questões erradas com diagnóstico do porquê do erro + resumo teórico do assunto.
 */
export function buildRevisionTree(
  allQuestions: Question[],
  answers: Record<string, AnswerRecord>,
  errorHistory: Record<string, ErrorHistoryEntry>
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
      topicsMap: Map<string, RevisionErrorItem[]>;
    }
  >();

  for (const [qId, err] of effectiveErrors.entries()) {
    const q = questionById.get(qId);
    if (!q) continue;

    const subject = normalizeGeneralSubject(q);
    const topic = normalizeCanonicalTopic(q.topic);
    const currentAns = answers[qId];
    const mastered = Boolean(currentAns?.isCorrect ?? err.masteredAfterError);

    const selectedWrong = (
      (!currentAns?.isCorrect && currentAns?.selected) ||
      err.lastWrongSelected ||
      ''
    ).toUpperCase();

    const selectedWrongOpt =
      q.type === 'multipla_escolha'
        ? q.options?.find((o) => o.letter.toUpperCase() === selectedWrong)
        : undefined;
    const correctOpt =
      q.type === 'multipla_escolha'
        ? q.options?.find((o) => o.letter.toUpperCase() === q.answer.toUpperCase())
        : undefined;

    const rawComment = (q.comment || commentsMap[q.id] || '').trim();
    const explanation =
      rawComment ||
      'Consulte o resumo teórico deste tópico na aba ao lado para reforçar o fundamento desta questão.';

    const item: RevisionErrorItem = {
      question: q,
      selectedWrong,
      selectedWrongText: selectedWrongOpt?.text || null,
      correctAnswerText: correctOpt?.text || null,
      whyYouMissed: buildWhyYouMissed(q, selectedWrong, err.wrongCount || 1),
      explanation,
      wrongCount: err.wrongCount || 1,
      lastWrongAt: err.lastWrongAt || Date.now(),
      mastered,
    };

    let subjEntry = subjectsMap.get(subject.id);
    if (!subjEntry) {
      subjEntry = { subject, topicsMap: new Map() };
      subjectsMap.set(subject.id, subjEntry);
    }

    const list = subjEntry.topicsMap.get(topic) || [];
    list.push(item);
    subjEntry.topicsMap.set(topic, list);
  }

  const result: RevisionSubjectGroup[] = [];

  for (const { subject, topicsMap } of subjectsMap.values()) {
    const topics: RevisionTopicGroup[] = [];

    for (const [topic, errors] of topicsMap.entries()) {
      // Ordena: ainda erradas primeiro, depois reincidentes, depois mais recentes
      errors.sort((a, b) => {
        if (a.mastered !== b.mastered) return a.mastered ? 1 : -1;
        if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
        return b.lastWrongAt - a.lastWrongAt;
      });

      const topicKey = `${subject.id}::${topic}`;
      const summary = getSummaryForTopic(topicKey, subject.name, topic);
      const readingMinutes = estimateReadingMinutes(countSummaryWords(summary));
      const activeErrorCount = errors.filter((e) => !e.mastered).length;
      const masteredErrorCount = errors.length - activeErrorCount;
      const lastWrongAt = Math.max(...errors.map((e) => e.lastWrongAt));

      topics.push({
        topicKey,
        subjectId: subject.id,
        subjectName: subject.name,
        bloco: subject.bloco,
        topic,
        errors,
        activeErrorCount,
        masteredErrorCount,
        summary,
        lastWrongAt,
        readingMinutes,
      });
    }

    topics.sort((a, b) => b.activeErrorCount - a.activeErrorCount || b.lastWrongAt - a.lastWrongAt);

    const totalErrors = topics.reduce((s, t) => s + t.errors.length, 0);
    const activeErrors = topics.reduce((s, t) => s + t.activeErrorCount, 0);
    const masteredErrors = topics.reduce((s, t) => s + t.masteredErrorCount, 0);
    const lastWrongAt = Math.max(...topics.map((t) => t.lastWrongAt));
    const readingMinutes = topics.reduce((sum, t) => sum + t.readingMinutes, 0);

    result.push({
      subjectId: subject.id,
      subjectName: subject.name,
      bloco: subject.bloco,
      topics,
      totalErrors,
      activeErrors,
      masteredErrors,
      lastWrongAt,
      readingMinutes,
    });
  }

  result.sort((a, b) => b.activeErrors - a.activeErrors || b.lastWrongAt - a.lastWrongAt);
  return result;
}

/**
 * Exporta as questões erradas + explicações (ou o resumo teórico) em Markdown limpo.
 */
export function exportRevisionMarkdown(
  subjectName: string,
  topics: RevisionTopicGroup[],
  mode: 'errors' | 'summary',
  personalNote?: string
): string {
  const lines: string[] = [
    mode === 'errors'
      ? `# Caderno de Erros e Explicações — ${subjectName}`
      : `# Resumo Teórico — ${subjectName}`,
    '',
  ];

  for (const t of topics) {
    lines.push(`## ${t.topic}`, '');

    if (mode === 'errors') {
      t.errors.forEach((item, idx) => {
        const q = item.question;
        const meta = [q.banca, q.year].filter(Boolean).join(' / ');
        lines.push(`### Questão ${idx + 1}${meta ? ` (${meta})` : ''}`, '');
        lines.push(q.statement, '');
        if (q.type === 'multipla_escolha') {
          lines.push(
            `- **Você marcou:** ${item.selectedWrong}${item.selectedWrongText ? ` — ${item.selectedWrongText}` : ''}`
          );
          lines.push(
            `- **Gabarito correto:** ${q.answer}${item.correctAnswerText ? ` — ${item.correctAnswerText}` : ''}`
          );
        } else {
          lines.push(`- **Você marcou:** ${item.selectedWrong} | **Gabarito correto:** ${q.answer}`);
        }
        lines.push('', `**Por que você errou:** ${item.whyYouMissed}`, '');
        lines.push(`**Explicação:** ${item.explanation}`, '');
      });
    } else {
      lines.push(t.summary.overview, '');
      if (t.summary.legalBase.length > 0) {
        lines.push(`**Base Legal:** ${t.summary.legalBase.join(' · ')}`, '');
      }
      t.summary.sections.forEach((sec, idx) => {
        lines.push(`### ${idx + 1}. ${sec.title}`, '', sec.body, '');
        for (const b of sec.bullets) lines.push(`- ${b}`);
        lines.push('');
      });
      if (t.summary.keyPoints.length > 0) {
        lines.push('#### Pontos-Chave para Memorizar', '');
        for (const kp of t.summary.keyPoints) lines.push(`- ${kp}`);
        lines.push('');
      }
      if (t.summary.traps.length > 0) {
        lines.push('#### Cuidado para Não Confundir', '');
        for (const trap of t.summary.traps) lines.push(`> ${trap}`);
        lines.push('');
      }
    }
  }

  if (personalNote && personalNote.trim()) {
    lines.push('---', '', '## Minhas Anotações', '', personalNote.trim(), '');
  }

  return lines.join('\n');
}
