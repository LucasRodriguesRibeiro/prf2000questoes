import type { ArmadilhaRegistro, DisciplinaRaioX, QuestaoRaioX } from '../types';
import { filterOfficialValidatedQuestions, round2 } from './statsEngine';

export interface ExpressionStat {
  expressao: string;
  ocorrencias: number;
  percentualAmostra: number;
  comGabarito: number;
  certas: number;
  erradas: number;
  percentualCerto?: number;
  percentualErrado?: number;
  questoesIds: string[];
}

export interface StatementProfile {
  totalQuestoesAnalisadas: number;
  totalComGabaritoCE: number;
  comprimentoMedioCaracteres: number;
  comprimentoMedioPalavras: number;
  comTextoBase: { count: number; pct: number; questoesIds: string[] };
  situacoesHipoteticas: { count: number; pct: number; questoesIds: string[] };
  casosPraticos: { count: number; pct: number; questoesIds: string[] };
  comandosNegativos: { count: number; pct: number; questoesIds: string[] };
  expressoesAbsolutas: { count: number; pct: number; questoesIds: string[] };
  usoExcecoes: { count: number; pct: number; questoesIds: string[] };
  usoCondicionantes: { count: number; pct: number; questoesIds: string[] };
  termosTecnicosJuridicos: { count: number; pct: number; questoesIds: string[] };
  expressoesRecorrentes: ExpressionStat[];
}

const RECURRING_EXPRESSIONS: Array<{ label: string; regex: RegExp }> = [
  { label: 'sempre', regex: /\bsempre\b/i },
  { label: 'nunca', regex: /\bnunca\b/i },
  { label: 'apenas', regex: /\bapenas\b/i },
  { label: 'exclusivamente', regex: /\bexclusivamente\b/i },
  { label: 'obrigatoriamente', regex: /\bobrigatoriamente\b/i },
  { label: 'necessariamente', regex: /\bnecessariamente\b/i },
  { label: 'salvo', regex: /\bsalvo\b/i },
  { label: 'exceto', regex: /\bexceto\b/i },
  { label: 'em qualquer hipótese', regex: /\bem\s+qualquer\s+hip[óo]tese\b/i },
  { label: 'é vedado', regex: /\b[ée]\s+vedad[oa]\b/i },
  { label: 'é permitido', regex: /\b[ée]\s+permitid[oa]\b/i },
  { label: 'somente', regex: /\bsomente\b/i },
  { label: 'independentemente', regex: /\bindependentemente\b/i },
  { label: 'ainda que', regex: /\bainda\s+que\b/i },
];

export function analyzeBankBehavior(params: {
  questoes: QuestaoRaioX[];
  selectedProvaIds?: string[];
}): StatementProfile {
  const validadas = filterOfficialValidatedQuestions(params.questoes, params.selectedProvaIds);
  const n = validadas.length;

  let totalChars = 0;
  let totalWords = 0;
  let totalComGabaritoCE = 0;

  const comTextoBase: string[] = [];
  const situacoesHipoteticas: string[] = [];
  const casosPraticos: string[] = [];
  const comandosNegativos: string[] = [];
  const expressoesAbsolutas: string[] = [];
  const usoExcecoes: string[] = [];
  const usoCondicionantes: string[] = [];
  const termosTecnicosJuridicos: string[] = [];

  for (const q of validadas) {
    const stmt = q.enunciadoOriginal;
    totalChars += stmt.length;
    totalWords += stmt.split(/\s+/).filter(Boolean).length;

    const gab = (q.gabaritoDefinitivo || q.gabaritoPreliminar || '').toUpperCase();
    if (gab === 'CERTO' || gab === 'ERRADO') totalComGabaritoCE++;

    if (q.textoBase && q.textoBase.trim().length > 20) comTextoBase.push(q.id);
    if (q.profundidade.includes('situacao_hipotetica')) situacoesHipoteticas.push(q.id);
    if (q.profundidade.includes('aplicacao_pratica')) casosPraticos.push(q.id);

    if (/\b(n[ãa]o\s+(pode|deve|cabe|incide|configura|caracteriza|admite|h[áa]|ser[áa]|[ée])|incorret[oa]|vedad[oa]|proibid[oa]|imposs[íi]vel|inaplic[áa]vel)\b/i.test(stmt)) {
      comandosNegativos.push(q.id);
    }
    if (/\b(sempre|nunca|jamais|apenas|somente|exclusivamente|obrigatoriamente|necessariamente|em\s+qualquer\s+hip[óo]tese|em\s+nenhuma\s+hip[óo]tese|todo\s+e\s+qualquer)\b/i.test(stmt)) {
      expressoesAbsolutas.push(q.id);
    }
    if (/\b(salvo|exceto|ressalvad[oa]|com\s+exce[çc][ãa]o|a\s+n[ãa]o\s+ser|fora\s+das\s+hip[óo]teses)\b/i.test(stmt)) {
      usoExcecoes.push(q.id);
    }
    if (/\b(caso\s+|se\s+|desde\s+que|contanto\s+que|na\s+hip[óo]tese\s+de|ainda\s+que|mesmo\s+que|embora)\b/i.test(stmt)) {
      usoCondicionantes.push(q.id);
    }
    if (/\b(tipicidade|ilicitude|culpabilidade|compet[êe]ncia|improbidade|prescri[çc][ãa]o|decad[êe]ncia|flagrante|inqu[ée]rito|jurisdi[çc][ãa]o|constitucionalidade|san[çc][ãa]o|administrativ|infração|alcoolemia|culpos|dolos)\b/i.test(stmt)) {
      termosTecnicosJuridicos.push(q.id);
    }
  }

  const pct = (c: number) => (n > 0 ? round2((c / n) * 100) : 0);

  const expressoesRecorrentes: ExpressionStat[] = RECURRING_EXPRESSIONS.map(({ label, regex }) => {
    const matched = validadas.filter((q) => regex.test(q.enunciadoOriginal));
    let certas = 0;
    let erradas = 0;
    for (const q of matched) {
      const gab = (q.gabaritoDefinitivo || q.gabaritoPreliminar || '').toUpperCase();
      if (gab === 'CERTO') certas++;
      else if (gab === 'ERRADO') erradas++;
    }
    const comGabarito = certas + erradas;
    return {
      expressao: label,
      ocorrencias: matched.length,
      percentualAmostra: pct(matched.length),
      comGabarito,
      certas,
      erradas,
      percentualCerto: comGabarito > 0 ? round2((certas / comGabarito) * 100) : undefined,
      percentualErrado: comGabarito > 0 ? round2((erradas / comGabarito) * 100) : undefined,
      questoesIds: matched.map((q) => q.id),
    };
  }).sort((a, b) => b.ocorrencias - a.ocorrencias);

  return {
    totalQuestoesAnalisadas: n,
    totalComGabaritoCE,
    comprimentoMedioCaracteres: n > 0 ? Math.round(totalChars / n) : 0,
    comprimentoMedioPalavras: n > 0 ? Math.round(totalWords / n) : 0,
    comTextoBase: { count: comTextoBase.length, pct: pct(comTextoBase.length), questoesIds: comTextoBase },
    situacoesHipoteticas: {
      count: situacoesHipoteticas.length,
      pct: pct(situacoesHipoteticas.length),
      questoesIds: situacoesHipoteticas,
    },
    casosPraticos: { count: casosPraticos.length, pct: pct(casosPraticos.length), questoesIds: casosPraticos },
    comandosNegativos: {
      count: comandosNegativos.length,
      pct: pct(comandosNegativos.length),
      questoesIds: comandosNegativos,
    },
    expressoesAbsolutas: {
      count: expressoesAbsolutas.length,
      pct: pct(expressoesAbsolutas.length),
      questoesIds: expressoesAbsolutas,
    },
    usoExcecoes: { count: usoExcecoes.length, pct: pct(usoExcecoes.length), questoesIds: usoExcecoes },
    usoCondicionantes: {
      count: usoCondicionantes.length,
      pct: pct(usoCondicionantes.length),
      questoesIds: usoCondicionantes,
    },
    termosTecnicosJuridicos: {
      count: termosTecnicosJuridicos.length,
      pct: pct(termosTecnicosJuridicos.length),
      questoesIds: termosTecnicosJuridicos,
    },
    expressoesRecorrentes,
  };
}

// Seção 7.4 — Catálogo auditável de padrões de armadilhas detectados nas questões reais
interface TrapDetectorSpec {
  id: string;
  nome: string;
  descricao: string;
  test: (q: QuestaoRaioX) => boolean;
  explain: (q: QuestaoRaioX) => string;
}

const TRAP_DETECTORS: TrapDetectorSpec[] = [
  {
    id: 'trap-generalizacao-restricao',
    nome: 'Generalização ou Restrição Absoluta',
    descricao:
      'Afirmações que empregam termos absolutos (sempre, nunca, apenas, exclusivamente, em qualquer hipótese) para testar se o candidato conhece as exceções da regra.',
    test: (q) =>
      /\b(sempre|nunca|jamais|exclusivamente|obrigatoriamente|em\s+qualquer\s+hip[óo]tese|em\s+nenhuma\s+hip[óo]tese|apenas|somente)\b/i.test(
        q.enunciadoOriginal
      ),
    explain: (q) =>
      `O item contém termo restritivo/absoluto no enunciado (${q.gabaritoDefinitivo ? `gabarito definitivo: ${q.gabaritoDefinitivo}` : 'gabarito pendente'}). Conferir se a lei prevê exceção ou se a restrição reproduz literalmente o texto legal.`,
  },
  {
    id: 'trap-excecao-regra',
    nome: 'Exceção Apresentada com Ressalva ou Condição',
    descricao:
      'Construções com "salvo", "exceto", "ressalvado", "ainda que" ou "independentemente", onde a banca inverte a regra geral pela exceção ou omite requisito.',
    test: (q) =>
      /\b(salvo|exceto|ressalvad[oa]|ainda\s+que|independentemente|mesmo\s+que|a\s+n[ãa]o\s+ser)\b/i.test(
        q.enunciadoOriginal
      ),
    explain: (q) =>
      `A afirmação articula regra e exceção/condicionante (${q.gabaritoDefinitivo ? `gabarito: ${q.gabaritoDefinitivo}` : 'verificar gabarito'}). O Cebraspe frequentemente troca a consequência jurídica da exceção.`,
  },
  {
    id: 'trap-competencia-atribuicao',
    nome: 'Troca ou Delimitação de Competência / Órgão',
    descricao:
      'Questões que atribuem competência de um órgão do SNT, Poder ou ente federativo a outro (ex.: CONTRAN vs DENATRAN vs PRF vs DNIT; União vs Estados).',
    test: (q) =>
      /\b(compete|compet[êe]ncia|atribui[çc][ãa]o|privativ[oa]|concorrente|exclusiv[oa])\b/i.test(
        q.enunciadoOriginal
      ) &&
      /\b(contran|denatran|dnit|prf|uni[ãa]o|estados|munic[íi]pios|stf|stj|juiz|delegado|minist[ée]rio\s+p[úu]blico|congresso|presidente)\b/i.test(
        q.enunciadoOriginal
      ),
    explain: () =>
      'Verifica com rigor a titularidade da competência constitucional, administrativa ou de trânsito — padrão recorrente de troca entre órgãos próximos.',
  },
  {
    id: 'trap-prazos-limites-numericos',
    nome: 'Alteração de Prazos, Velocidades, Pontuação ou Requisitos Numéricos',
    descricao:
      'Itens que exploram parâmetros objetivos (prazos em dias/meses/anos, limites de km/h, percentuais, pontuação, penas ou limites de idade/peso).',
    test: (q) =>
      /\b(\d+\s*(dias|meses|anos|horas|pontos|km\/h|%|metros|quilos|sal[áa]rios|vezes)|trinta\s+dias|sessenta\s+dias|cento\s+e\s+oitenta|vinte\s+pontos|quarenta\s+pontos)\b/i.test(
        q.enunciadoOriginal
      ),
    explain: () =>
      'Envolve parâmetro numérico objetivo (prazo, limite, velocidade ou penalidade). A banca costuma alterar um único número ou unidade mantendo o restante da frase fiel à lei.',
  },
  {
    id: 'trap-infracao-penalidade-medida',
    nome: 'Confusão entre Penalidade, Medida Administrativa e Natureza da Infração',
    descricao:
      'Clássico da PRF no CTB: troca entre retenção, remoção e recolhimento, ou troca de gravidade (leve/média/grave/gravíssima) e incidência de crime vs infração.',
    test: (q) =>
      q.disciplinaId === 'legislacao-de-transito' &&
      /\b(grav[íi]ssima|grave|m[ée]dia|leve|reten[çc][ãa]o|remo[çc][ãa]o|recolhimento|apreens[ãa]o|suspens[ãa]o|cassa[çc][ãa]o|multa)\b/i.test(
        q.enunciadoOriginal
      ),
    explain: () =>
      'Explora a distinção precisa entre penalidades (Art. 256 CTB), medidas administrativas (Art. 269 CTB) e enquadramento da gravidade da infração.',
  },
  {
    id: 'trap-reescrita-semantica-gramatica',
    nome: 'Reescritura com Manutenção de Sentido vs. Correção Gramatical',
    descricao:
      'Armadilha clássica de Língua Portuguesa no Cebraspe: a frase reescrita fica gramaticalmente correta, mas altera o sentido original (ou vice-versa).',
    test: (q) =>
      q.disciplinaId === 'lingua-portuguesa' &&
      /\b(reescrit|corre[çc][ãa]o\s+gramatical|sem\s+preju[íi]zo|sentidos?\s+(originais|do\s+texto)|substitui[çc][ãa]o|vírgulas?)\b/i.test(
        q.enunciadoOriginal
      ),
    explain: () =>
      'Avalia simultaneamente duas condições ("correção gramatical" E "sentido original"): basta falhar uma delas para o item tornar-se ERRADO.',
  },
  {
    id: 'trap-conceito-juridico-proximo',
    nome: 'Confusão entre Institutos Jurídicos Próximos',
    descricao:
      'Troca sutil entre institutos afins: anulação vs revogação, dolo eventual vs culpa consciente, furto vs roubo vs apropriação, permissão vs autorização, responsabilidade objetiva vs subjetiva.',
    test: (q) =>
      /\b(revoga|anula|objetiva|subjetiva|dolo|culpa|peculato|concuss[ãa]o|corrup[çc][ãa]o|descaminho|contrabando|flagrante|preventiva|tempor[áa]ria|prescri[çc][ãa]o|decad[êe]ncia|readapta|reintegra|recondu|revers[ãa]o)\b/i.test(
        q.enunciadoOriginal
      ),
    explain: () =>
      'Cobra diferenciação conceitual fina entre institutos jurídicos correlatos — padrão frequente nas questões do Bloco III da PRF.',
  },
];

export function buildAuditableTrapsCatalog(params: {
  questoes: QuestaoRaioX[];
  disciplinas: DisciplinaRaioX[];
  selectedProvaIds?: string[];
  manualTraps?: ArmadilhaRegistro[];
}): ArmadilhaRegistro[] {
  const validadas = filterOfficialValidatedQuestions(params.questoes, params.selectedProvaIds);
  if (validadas.length === 0) return [];

  const catalog: ArmadilhaRegistro[] = [];

  for (const spec of TRAP_DETECTORS) {
    const matched = validadas.filter((q) => spec.test(q));
    if (matched.length === 0) continue;

    // Disciplina mais frequente nessa armadilha
    const discCounts = new Map<string, number>();
    for (const q of matched) {
      discCounts.set(q.disciplinaId, (discCounts.get(q.disciplinaId) ?? 0) + 1);
    }
    const topDiscId = Array.from(discCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'geral';
    const concursosIds = Array.from(new Set(matched.map((q) => q.concursoId)));

    catalog.push({
      id: spec.id,
      nome: spec.nome,
      descricao: spec.descricao,
      disciplinaId: topDiscId,
      questoesIds: matched.map((q) => q.id),
      exemplos: matched.slice(0, 8).map((q) => ({
        questaoId: q.id,
        provaNome: q.nomeConcurso,
        ano: q.ano,
        numero: q.numero,
        trechoOriginal: q.enunciadoOriginal.slice(0, 260) + (q.enunciadoOriginal.length > 260 ? '...' : ''),
        gabarito: q.gabaritoDefinitivo || q.gabaritoPreliminar || 'Pendente',
        explicacao: spec.explain(q),
      })),
      ocorrencias: matched.length,
      concursosIds,
      origem: 'heuristica',
      updatedAt: Date.now(),
    });
  }

  // Mescla armadilhas cadastradas manualmente pelo usuário
  if (params.manualTraps && params.manualTraps.length > 0) {
    for (const mt of params.manualTraps) {
      if (!catalog.some((c) => c.id === mt.id)) {
        catalog.push(mt);
      }
    }
  }

  return catalog.sort((a, b) => b.ocorrencias - a.ocorrencias);
}
