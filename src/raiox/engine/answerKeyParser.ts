export interface ParsedGabaritoEntry {
  numero: number;
  gabarito: string; // 'CERTO' | 'ERRADO' | 'A'..'E' | 'ANULADA'
}

export interface GabaritoParseResult {
  entries: ParsedGabaritoEntry[];
  avisos: string[];
}

function normalizeAnswerToken(raw: string): string | null {
  const t = raw.trim().toUpperCase();
  if (t === 'C' || t === 'CERTO') return 'CERTO';
  if (t === 'E' || t === 'ERRADO') return 'ERRADO';
  if (t === 'X' || t === '*' || t === 'ANULADA' || t === 'ANULADO' || t === 'NULA') return 'ANULADA';
  if (/^[A-E]$/.test(t)) return t;
  return null;
}

// Interpreta gabaritos oficiais do Cebraspe em diversos layouts:
// 1) Tabelas horizontais: "Item 1 2 3 4 5 ... / Gabarito C E C X E ..."
// 2) Pares diretos: "1 C", "1-C", "01: E", "12. ANULADA", "15 A"
export function parseGabaritoText(rawText: string, formatoProva?: 'certo_errado' | 'multipla_escolha' | 'misto'): GabaritoParseResult {
  const map = new Map<number, string>();
  const avisos: string[] = [];

  const text = rawText.replace(/\r/g, '\n');
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // Estratégia A: formato tabular horizontal típico do Cebraspe (linha "Item 1 2 3..." seguida de "Gabarito C E X...")
  for (let i = 0; i < lines.length - 1; i++) {
    const cur = lines[i];
    const next = lines[i + 1];
    if (/^(item|quest[ãa]o|n[º°]?)\b/i.test(cur) && /^(gabarito|resp)/i.test(next)) {
      const nums = cur
        .replace(/^(item|quest[ãa]o|n[º°]?)\s*/i, '')
        .split(/\s+/)
        .map((n) => parseInt(n, 10))
        .filter((n) => !Number.isNaN(n) && n > 0 && n <= 300);

      const answers = next
        .replace(/^(gabarito|respostas?)\s*/i, '')
        .split(/\s+/)
        .map((tok) => normalizeAnswerToken(tok))
        .filter((a): a is string => a !== null);

      const count = Math.min(nums.length, answers.length);
      for (let k = 0; k < count; k++) {
        map.set(nums[k], answers[k]);
      }
      i++; // avança linha do gabarito
    }
  }

  // Estratégia B: pares "número + separador + resposta" (ex: "1 - C", "001 E", "12: ANULADA")
  const pairRegex =
    /(?:^|[\s;,|])(\d{1,3})\s*(?:[-–:.)\t]|\s)+\s*(CERTO|ERRADO|ANULAD[AO]|NULA|[A-EX*])(?=$|[\s;,|])/gi;

  let m: RegExpExecArray | null;
  while ((m = pairRegex.exec(text)) !== null) {
    const num = parseInt(m[1], 10);
    if (num < 1 || num > 300) continue;
    let token = m[2].toUpperCase();
    // Se a prova for múltipla escolha, 'C' e 'E' são letras de alternativa, não CERTO/ERRADO!
    if (formatoProva === 'multipla_escolha' && (token === 'C' || token === 'E')) {
      if (!map.has(num)) map.set(num, token);
      continue;
    }
    const norm = normalizeAnswerToken(token);
    if (norm && !map.has(num)) {
      map.set(num, norm);
    }
  }

  // Se prova for múltipla escolha e estratégia A converteu C/E para CERTO/ERRADO, reverte para letra
  const entries: ParsedGabaritoEntry[] = Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([numero, gabarito]) => {
      if (formatoProva === 'multipla_escolha') {
        if (gabarito === 'CERTO') return { numero, gabarito: 'C' };
        if (gabarito === 'ERRADO') return { numero, gabarito: 'E' };
      }
      return { numero, gabarito };
    });

  if (entries.length === 0) {
    avisos.push(
      'Nenhum par (Questão → Gabarito) foi identificado automaticamente. Você pode colar no formato "1 C, 2 E, 3 X" ou revisar manualmente.'
    );
  }

  return { entries, avisos };
}
