import type { AlternativaRaioX } from '../types';
import type { ExtractedPage } from './documentExtractor';

export interface ParsedQuestionDraft {
  numero: number;
  numeroLabel: string;
  formato: 'certo_errado' | 'multipla_escolha';
  textoBase?: string;
  comando?: string;
  enunciadoOriginal: string;
  alternativas?: AlternativaRaioX[];
  paginaOrigem: number;
  secaoDetectada?: string;
  incompleta: boolean;
  motivoIncompleta?: string;
}

export interface QuestionParseResult {
  formatoDetectado: 'certo_errado' | 'multipla_escolha' | 'misto';
  questoes: ParsedQuestionDraft[];
  avisos: string[];
}

// Filtra cabeçalhos/rodapés recorrentes das provas Cebraspe/CESPE
const NOISE_LINE_PATTERNS = [
  /^pcimarkpci\b/i,
  /^\|\|.*\|\|$/,
  /^cargo\s*:/i,
  /^concurso\s+p[úu]blico/i,
  /^pol[íi]cia\s+rodovi[áa]ria\s+federal/i,
  /^cespe\s*[|/]\s*(unb|cebraspe)/i,
  /^unb\s*[|/]\s*cespe/i,
  /^cebraspe\s*[—–-]/i,
  /^prova\s+objetiva/i,
  /^espa[çc]o\s+livre$/i,
  /^rascunho$/i,
  /^–\s*\d+\s*–$/,
  /^-\s*\d+\s*-$/,
  /^p[áa]gina\s+\d+/i,
  /^caderno\s+/i,
  /^n[ãa]o\s+escreva\s+neste/i,
];

function isNoiseLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (trimmed.length <= 2 && /^[^\dA-E]$/.test(trimmed)) return true;
  return NOISE_LINE_PATTERNS.some((rx) => rx.test(trimmed));
}

function isDiscursivaHeader(line: string): boolean {
  return /^(prova\s+discursiva|reda[çc][ãa]o|folha\s+de\s+texto\s+definitivo|proposta\s+de\s+reda)/i.test(
    line.trim()
  );
}

// Detecta cabeçalhos de disciplina/bloco presentes na prova
function detectSectionHint(line: string): string | undefined {
  const t = line.trim();
  if (/^bloco\s+(i{1,3}|[123])\b/i.test(t)) return t;
  if (
    /^(l[íi]ngua\s+portuguesa|matem[áa]tica|racioc[íi]nio\s+l[óo]gico|inform[áa]tica|f[íi]sica|[ée]tica|geopol[íi]tica|legisla[çc][ãa]o\s+de\s+tr[âa]nsito|tr[âa]nsito|direito\s+administrativo|direito\s+constitucional|direito\s+penal|direito\s+processual\s+penal|legisla[çc][ãa]o\s+especial|direitos\s+humanos|no[çc][õo]es\s+de\s+direito|atualidades)/i.test(
      t
    ) &&
    t.length < 90
  ) {
    return t;
  }
  return undefined;
}

function validateCompleteness(
  enunciado: string,
  formato: 'certo_errado' | 'multipla_escolha',
  alternativas?: AlternativaRaioX[]
): { incompleta: boolean; motivo?: string } {
  const clean = enunciado.trim();
  if (clean.length < 18) {
    return { incompleta: true, motivo: 'Enunciado muito curto (< 18 caracteres), possível truncamento.' };
  }
  if (formato === 'multipla_escolha') {
    if (!alternativas || alternativas.length < 4) {
      return {
        incompleta: true,
        motivo: `Questão de múltipla escolha com apenas ${alternativas?.length ?? 0} alternativas extraídas.`,
      };
    }
  }
  // Detecta corte abrupto sem pontuação final (exceto equações/números)
  if (!/[.!?:;"”»)\d]$/.test(clean) && clean.length < 45) {
    return { incompleta: true, motivo: 'Possível quebra de extração no final do enunciado.' };
  }
  return { incompleta: false };
}

// Parser 1: Questões de Múltipla Escolha (QUESTÃO 1 ... A) B) C) D) E))
function parseMultiplaEscolha(pages: ExtractedPage[]): ParsedQuestionDraft[] {
  const results: ParsedQuestionDraft[] = [];
  const lineEntries: Array<{ text: string; page: number }> = [];

  for (const p of pages) {
    for (const rawLine of p.texto.split('\n')) {
      const line = rawLine.trim();
      if (isDiscursivaHeader(line)) break;
      if (isNoiseLine(line)) continue;
      lineEntries.push({ text: line, page: p.pagina });
    }
  }

  let currentSection: string | undefined;
  let currentBaseText: string[] = [];
  let collectingBase = false;
  let cur: {
    numero: number;
    page: number;
    lines: string[];
    section?: string;
    baseText?: string;
  } | null = null;

  const flush = () => {
    if (!cur) return;
    const full = cur.lines.join('\n').trim();
    // Extrair alternativas A..E
    const altRegex = /(?:^|\n)\s*([A-E])\s*[).\-–]\s+([\s\S]*?)(?=(?:\n\s*[A-E]\s*[).\-–]\s+)|$)/g;
    const alts: AlternativaRaioX[] = [];
    let firstAltIndex = full.length;
    let m: RegExpExecArray | null;
    while ((m = altRegex.exec(full)) !== null) {
      if (alts.length === 0) firstAltIndex = m.index;
      alts.push({
        letra: m[1].toUpperCase(),
        texto: m[2].replace(/\s+/g, ' ').trim(),
      });
    }

    const statement = full.slice(0, firstAltIndex).replace(/\s+/g, ' ').trim();
    const formato: 'certo_errado' | 'multipla_escolha' =
      alts.length >= 2 ? 'multipla_escolha' : 'certo_errado';
    const check = validateCompleteness(statement, formato, alts);

    results.push({
      numero: cur.numero,
      numeroLabel: String(cur.numero),
      formato,
      textoBase: cur.baseText,
      enunciadoOriginal: statement || full,
      alternativas: alts.length > 0 ? alts : undefined,
      paginaOrigem: cur.page,
      secaoDetectada: cur.section,
      incompleta: check.incompleta,
      motivoIncompleta: check.motivo,
    });
    cur = null;
  };

  for (const entry of lineEntries) {
    const sec = detectSectionHint(entry.text);
    if (sec) {
      currentSection = sec;
      continue;
    }

    if (/^(texto\s+[iIvVxX\d]+|com\s+base\s+no\s+texto|leia\s+o\s+texto)/i.test(entry.text)) {
      flush();
      collectingBase = true;
      currentBaseText = [entry.text];
      continue;
    }

    const qMatch = entry.text.match(/^QUEST[ÃA]O\s+(\d{1,3})\b[:.\-–]?\s*(.*)$/i);
    if (qMatch) {
      flush();
      collectingBase = false;
      const num = parseInt(qMatch[1], 10);
      cur = {
        numero: num,
        page: entry.page,
        lines: qMatch[2] ? [qMatch[2]] : [],
        section: currentSection,
        baseText: currentBaseText.length > 0 ? currentBaseText.join(' ') : undefined,
      };
      continue;
    }

    if (collectingBase) {
      currentBaseText.push(entry.text);
    } else if (cur) {
      cur.lines.push(entry.text);
    }
  }
  flush();

  return results;
}

// Parser 2: Padrão clássico CEBRASPE Certo/Errado (itens numerados 1..120 / 1..175)
function parseCertoErradoSequencial(
  pages: ExtractedPage[],
  expectedCount?: number
): ParsedQuestionDraft[] {
  const results: ParsedQuestionDraft[] = [];
  const lineEntries: Array<{ text: string; page: number }> = [];

  let stopDiscursiva = false;
  for (const p of pages) {
    if (stopDiscursiva) break;
    for (const rawLine of p.texto.split('\n')) {
      const line = rawLine.trim();
      if (isDiscursivaHeader(line)) {
        stopDiscursiva = true;
        break;
      }
      if (isNoiseLine(line)) continue;
      lineEntries.push({ text: line, page: p.pagina });
    }
  }

  let currentSection: string | undefined;
  let currentComando: string | undefined;
  let currentBaseBuffer: string[] = [];
  let inBaseOrComando = false;
  let lastNum = 0;

  let cur: {
    numero: number;
    page: number;
    lines: string[];
    section?: string;
    comando?: string;
    baseText?: string;
  } | null = null;

  const maxAllowed = expectedCount ? Math.max(expectedCount + 20, 220) : 220;

  const flush = () => {
    if (!cur) return;
    const enunciado = cur.lines.join(' ').replace(/\s+/g, ' ').trim();
    const check = validateCompleteness(enunciado, 'certo_errado');
    results.push({
      numero: cur.numero,
      numeroLabel: String(cur.numero),
      formato: 'certo_errado',
      textoBase: cur.baseText,
      comando: cur.comando,
      enunciadoOriginal: enunciado,
      paginaOrigem: cur.page,
      secaoDetectada: cur.section,
      incompleta: check.incompleta,
      motivoIncompleta: check.motivo,
    });
    cur = null;
  };

  for (const entry of lineEntries) {
    const line = entry.text;
    const sec = detectSectionHint(line);
    if (sec) {
      currentSection = sec;
      continue;
    }

    // Detecta comandos típicos do Cebraspe ("Julgue os itens a seguir...", "Com relação a..., julgue os próximos itens.")
    if (
      /\b(julgue\s+os\s+(pr[óo]ximos\s+)?itens|julgue\s+o\s+(pr[óo]ximo\s+)?item|a\s+respeito\s+d|no\s+que\s+se\s+refere|acerca\s+d|com\s+rela[çc][ãa]o\s+a|considerando\s+o\s+texto|com\s+base\s+no\s+texto)\b/i.test(
        line
      ) &&
      !/^\d{1,3}\s+[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ]/.test(line)
    ) {
      flush();
      currentComando = line;
      inBaseOrComando = true;
      currentBaseBuffer = [];
      continue;
    }

    // Detecta início de texto-base explícito
    if (/^(texto\s+[iIvVxX\d]+|texto\s+para\s+os\s+itens)/i.test(line)) {
      flush();
      inBaseOrComando = true;
      currentBaseBuffer = [line];
      continue;
    }

    // Detecta início de item numerado (ex: "12 Em relação...", "12. O servidor...", "12 - ...")
    const itemMatch = line.match(/^(\d{1,3})(?:\s*[.\-–)]\s*|\s+)(\S.*)$/);
    if (itemMatch) {
      const candidateNum = parseInt(itemMatch[1], 10);
      const rest = itemMatch[2].trim();
      const looksLikeYearOrLaw = candidateNum >= 1900 || /^(de|do|da|em|e|ou|a)\s+\d/i.test(rest);
      const sequentialPlausible =
        candidateNum >= 1 &&
        candidateNum <= maxAllowed &&
        !looksLikeYearOrLaw &&
        (lastNum === 0
          ? candidateNum <= 5
          : candidateNum > lastNum && candidateNum <= lastNum + 15);

      if (sequentialPlausible) {
        flush();
        inBaseOrComando = false;
        lastNum = candidateNum;
        cur = {
          numero: candidateNum,
          page: entry.page,
          lines: [rest],
          section: currentSection,
          comando: currentComando,
          baseText: currentBaseBuffer.length > 0 ? currentBaseBuffer.join(' ') : undefined,
        };
        continue;
      }
    }

    if (inBaseOrComando && !cur) {
      if (currentComando && currentComando.length < 320 && currentBaseBuffer.length === 0) {
        currentComando = `${currentComando} ${line}`;
      } else {
        currentBaseBuffer.push(line);
      }
    } else if (cur) {
      cur.lines.push(line);
    }
  }

  flush();
  return results;
}

export function parseQuestionsFromPages(
  pages: ExtractedPage[],
  options?: {
    formatoHint?: 'certo_errado' | 'multipla_escolha' | 'misto';
    expectedCount?: number;
  }
): QuestionParseResult {
  const avisos: string[] = [];
  const allText = pages.map((p) => p.texto).join('\n');

  const questaoHeaderCount = (allText.match(/(?:^|\n)\s*QUEST[ÃA]O\s+\d+/gi) || []).length;
  const alternativaMatches = (allText.match(/(?:^|\n)\s*[A-E]\s*[).\-–]\s+/g) || []).length;

  let questoes: ParsedQuestionDraft[] = [];
  let formatoDetectado: 'certo_errado' | 'multipla_escolha' | 'misto' = 'certo_errado';

  if (
    options?.formatoHint === 'multipla_escolha' ||
    (questaoHeaderCount >= 10 && alternativaMatches >= 30)
  ) {
    questoes = parseMultiplaEscolha(pages);
    formatoDetectado = 'multipla_escolha';
  } else {
    questoes = parseCertoErradoSequencial(pages, options?.expectedCount);
    if (questoes.length < 5 && questaoHeaderCount >= 5) {
      const mc = parseMultiplaEscolha(pages);
      if (mc.length > questoes.length) {
        questoes = mc;
        formatoDetectado = mc.some((q) => q.formato === 'multipla_escolha')
          ? 'multipla_escolha'
          : 'certo_errado';
      }
    }
  }

  if (questoes.length === 0) {
    avisos.push(
      'Nenhuma questão numerada pôde ser segmentada automaticamente. Verifique se o PDF está digitalizado ou se o layout exige revisão manual.'
    );
  }

  return {
    formatoDetectado,
    questoes,
    avisos,
  };
}
