import type {
  AssuntoRaioX,
  DificuldadeNivel,
  DisciplinaRaioX,
  ProfundidadeTipo,
  QuestaoClassificacao,
  QuestaoRaioX,
  SubassuntoRaioX,
} from '../types';

export interface ClassificationOutput {
  disciplinaId: string;
  disciplinasSecundarias: string[];
  assuntoId: string;
  subassuntoId: string;
  conteudoEspecifico: string;
  profundidade: ProfundidadeTipo[];
  dificuldadeEstimada: DificuldadeNivel;
  dispositivosLegais: string[];
  alertaDesatualizacao?: {
    potencialmenteDesatualizada: boolean;
    motivo: string;
  };
  confianca: number;
  justificativa: string;
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

// Extrai apenas referências reais explícitas no texto (nunca inventa artigos!)
export function extractRealLegalReferences(text: string): string[] {
  const refs = new Set<string>();

  // Artigos com menção de diploma próximo
  const artMatches = text.matchAll(
    /\b(?:arts?\.?|artigos?)\s*(\d{1,3}(?:[.-]?\s?[A-Z])?(?:\s*º|°)?(?:\s*,\s*(?:§\s*\d+º?|inciso\s+[IVX]+|par[áa]grafo\s+[úu]nico|al[íi]nea\s+[a-z]))?)/gi
  );
  for (const m of artMatches) {
    refs.add(`Art. ${m[1].replace(/\s+/g, ' ').trim()}`);
  }

  // Leis, Decretos, LC, Emendas
  const leiMatches = text.matchAll(
    /\b(Lei\s+(?:Complementar\s+)?n\.?[º°]?\s*[\d.]+\/\d{2,4}|Decreto(?:-Lei)?\s+n\.?[º°]?\s*[\d.]+\/\d{2,4}|Resolu[çc][ãa]o\s+(?:CONTRAN\s+)?n\.?[º°]?\s*[\d.]+\/\d{2,4}|S[úu]mula\s+(?:Vinculante\s+)?n\.?[º°]?\s*\d+(?:\s+do\s+(?:STF|STJ))?)/gi
  );
  for (const m of leiMatches) {
    refs.add(m[1].replace(/\s+/g, ' ').trim());
  }

  // Diplomas nominados explicitamente
  const namedDiplomas: Array<[RegExp, string]> = [
    [/\b(c[óo]digo\s+de\s+tr[âa]nsito\s+brasileiro|\bctb\b)/i, 'CTB (Lei nº 9.503/1997)'],
    [/\bconstitui[çc][ãa]o\s+federal|\bcf\/?88\b/i, 'Constituição Federal de 1988'],
    [/\bc[óo]digo\s+penal\b/i, 'Código Penal (DL nº 2.848/1940)'],
    [/\bc[óo]digo\s+de\s+processo\s+penal\b|\bcpp\b/i, 'Código de Processo Penal (DL nº 3.689/1941)'],
    [/\bestatuto\s+do\s+desarmamento\b/i, 'Estatuto do Desarmamento (Lei nº 10.826/2003)'],
    [/\blei\s+de\s+drogas\b/i, 'Lei de Drogas (Lei nº 11.343/2006)'],
    [/\bestatuto\s+da\s+crian[çc]a\s+e\s+do\s+adolescente\b|\beca\b/i, 'ECA (Lei nº 8.069/1990)'],
    [/\blei\s+maria\s+da\s+penha\b/i, 'Lei Maria da Penha (Lei nº 11.340/2006)'],
    [/\bc[óo]digo\s+de\s+[ée]tica\b/i, 'Código de Ética (Decreto nº 1.171/1994)'],
    [/\bconven[çc][ãa]o\s+americana\b|\bpacto\s+de\s+s[ãa]o\s+jos[ée]/i, 'Convenção Americana de Direitos Humanos'],
  ];

  for (const [rx, label] of namedDiplomas) {
    if (rx.test(text)) refs.add(label);
  }

  return Array.from(refs);
}

// Detecta risco de desatualização legislativa em provas antigas (Seção 9)
export function checkLegislativeOutdatedRisk(
  text: string,
  ano: number,
  disciplinaId: string
): { potencialmenteDesatualizada: boolean; motivo: string } | undefined {
  const low = normalizeForMatch(text);

  if (disciplinaId === 'legislacao-de-transito' && ano <= 2020) {
    if (/(pontuacao|20 pontos|suspensao|validade da cnh|exame toxicologico|cadeirinha|crianca|banco dianteiro|apreensao|farol baixo|acostamento|contran|resolucao|denatran)/.test(low)) {
      return {
        potencialmenteDesatualizada: true,
        motivo: `Questão de ${ano} envolve tema do CTB/CONTRAN alterado posteriormente (ex.: Lei 14.071/2020, Lei 14.440/2022, Lei 14.599/2023 ou revogação de resoluções antigas). Verificar redação vigente.`,
      };
    }
  }

  if (/\b(8\.?666|improbidade|abuso de autoridade|4\.?898|pacote anticrime|lei 13\.?869)\b/.test(low) && ano <= 2021) {
    return {
      potencialmenteDesatualizada: true,
      motivo: `Questão de ${ano} refere-se a legislação alterada ou substituída (ex.: Lei 14.133/2021, Lei 14.230/2021, Lei 13.869/2019 ou Lei 13.964/2019). Validar contra texto atual.`,
    };
  }

  if (disciplinaId === 'informatica' && ano <= 2013) {
    if (/(internet explorer|broffice|windows xp|windows vista|windows 98|pentium|dial-up|outlook express|office 2003|office 2007)/.test(low)) {
      return {
        potencialmenteDesatualizada: true,
        motivo: `Questão de ${ano} trata de software/hardware legado fora do escopo tecnológico atual.`,
      };
    }
  }

  if (disciplinaId === 'direito-penal' || disciplinaId === 'direito-processual-penal') {
    if (ano <= 2019 && /(arquivamento|juiz das garantias|prisao preventiva|acordo de nao persecucao|estelionato|representacao|flagrante|audiencia de custodia)/.test(low)) {
      return {
        potencialmenteDesatualizada: true,
        motivo: `Questão de ${ano} trata de instituto penal/processual impactado pelo Pacote Anticrime (Lei 13.964/2019). Conferir vigência atual.`,
      };
    }
  }

  return undefined;
}

// Classificação de profundidade (9 dimensões — Seção 6.4)
export function detectDepthTypes(text: string, disciplinaId: string, disciplinasSecundarias: string[]): ProfundidadeTipo[] {
  const low = normalizeForMatch(text);
  const depths = new Set<ProfundidadeTipo>();

  if (/(considere que|suponha que|joao|maria|jose|carlos|pedro|antonio|paulo|ana |determinado motorista|um condutor|certo servidor|um policial|na situacao hipotetica|nessa situacao)/.test(low)) {
    depths.add('situacao_hipotetica');
    depths.add('aplicacao_pratica');
  }

  if (/(stf|stj|sumula|jurisprudencia|entendimento consolidado|tribunal superior|supremo tribunal|corte interamericana)/.test(low)) {
    depths.add('jurisprudencia');
  }

  if (/(teoria|doutrina|principio|conceito|classificacao|natureza juridica|caracteriza-se|define-se)/.test(low)) {
    depths.add('conhecimento_conceitual');
  }

  if (/(doutrina|teoria monista|risco administrativo|geracao de direitos|eficacia limitada|poder de policia)/.test(low)) {
    depths.add('doutrina');
  }

  if (/(art\.|artigo|lei n|decreto|resolucao|codigo|constituicao|paragrafo|inciso|prazo de \d+|dias|meses|anos|multa|gravissima|grave|media|leve)/.test(low)) {
    depths.add('memorizacao_legislacao');
    if (/(salvo|exceto|ressalvado|desde que|ainda que|nao impede|independ)/.test(low)) {
      depths.add('interpretacao_texto_legal');
    }
  }

  if (
    disciplinaId === 'raciocinio-logico-matematica' ||
    disciplinaId === 'fisica' ||
    /(\d+\s*(km\/h|m\/s|%|hz|joule|kg|segundos|minutos|metros|litros)|equacao|probabilidade|media aritmetica|velocidade|aceleracao|forca)/.test(low)
  ) {
    depths.add('calculo_raciocinio');
  }

  if (disciplinasSecundarias.length > 0) {
    depths.add('interdisciplinar');
  }

  if (depths.size === 0) {
    if (disciplinaId === 'lingua-portuguesa') {
      depths.add('conhecimento_conceitual');
      depths.add('aplicacao_pratica');
    } else {
      depths.add('conhecimento_conceitual');
    }
  }

  return Array.from(depths);
}

// Estimativa multifatorial de dificuldade baseada no conteúdo (Seção 8 — NÃO apenas tamanho!)
export function estimateContentDifficulty(
  text: string,
  depths: ProfundidadeTipo[],
  legalRefs: string[],
  disciplinasSecundarias: string[]
): DificuldadeNivel {
  const low = normalizeForMatch(text);
  let complexityScore = 0;

  // 1. Profundidade exigida
  if (depths.includes('jurisprudencia')) complexityScore += 2.2;
  if (depths.includes('doutrina')) complexityScore += 1.6;
  if (depths.includes('interdisciplinar')) complexityScore += 2.0;
  if (depths.includes('situacao_hipotetica')) complexityScore += 1.3;
  if (depths.includes('interpretacao_texto_legal')) complexityScore += 1.5;
  if (depths.includes('calculo_raciocinio')) complexityScore += 1.5;

  // 2. Exceções, condicionantes e múltiplas proposições
  const exceptionMatches = (low.match(/\b(salvo|exceto|ressalvado|todavia|entretanto|desde que|ainda que|nao obstante|embora)\b/g) || []).length;
  complexityScore += Math.min(2.5, exceptionMatches * 0.9);

  // 3. Dependência normativa específica (artigos/resoluções/súmulas)
  if (legalRefs.length >= 2) complexityScore += 1.4;
  else if (legalRefs.length === 1) complexityScore += 0.6;

  // 4. Combinação de disciplinas
  if (disciplinasSecundarias.length > 0) complexityScore += 1.2;

  // 5. Quantidade de cláusulas/orações compostas (como fator secundário de interpretação)
  const clauses = (text.match(/[;,]/g) || []).length;
  if (clauses >= 4) complexityScore += 1.0;

  if (complexityScore >= 4.5) return 'dificil';
  if (complexityScore >= 2.2) return 'media';
  return 'facil';
}

function hintSectionToDisciplineId(sectionHint: string | undefined, disciplinas: DisciplinaRaioX[]): string | null {
  if (!sectionHint) return null;
  const h = normalizeForMatch(sectionHint);
  if (h.includes('portuguesa') || h.includes('redacao oficial')) return 'lingua-portuguesa';
  if (h.includes('matematica') || h.includes('raciocinio logico')) return 'raciocinio-logico-matematica';
  if (h.includes('informatica')) return 'informatica';
  if (h.includes('fisica')) return 'fisica';
  if (h.includes('etica')) return 'etica-e-cidadania';
  if (h.includes('geopolitica') || h.includes('atualidades')) return 'geopolitica';
  if (h.includes('transito') || h.includes('ctb')) return 'legislacao-de-transito';
  if (h.includes('administrativo')) return 'direito-administrativo';
  if (h.includes('constitucional')) return 'direito-constitucional';
  if (h.includes('processual penal')) return 'direito-processual-penal';
  if (h.includes('penal')) return 'direito-penal';
  if (h.includes('legislacao especial')) return 'legislacao-especial';
  if (h.includes('direitos humanos')) return 'direitos-humanos';

  for (const d of disciplinas) {
    if (h.includes(normalizeForMatch(d.nome))) return d.id;
  }
  return null;
}

export function classifyQuestionHierarchical(params: {
  enunciado: string;
  textoBase?: string;
  comando?: string;
  secaoDetectada?: string;
  ano: number;
  disciplinas: DisciplinaRaioX[];
  assuntos: AssuntoRaioX[];
  subassuntos: SubassuntoRaioX[];
}): ClassificationOutput {
  const { enunciado, textoBase, comando, secaoDetectada, ano, disciplinas, assuntos, subassuntos } = params;
  const combinedText = [comando || '', enunciado, textoBase ? textoBase.slice(0, 600) : ''].join(' ');
  const normMain = normalizeForMatch([comando || '', enunciado].join(' '));
  const normFull = normalizeForMatch(combinedText);

  const hintDiscId = hintSectionToDisciplineId(secaoDetectada, disciplinas);

  // Pontua cada assunto/disciplina considerando peso maior no enunciado/comando do que no texto-base
  const discScores = new Map<string, number>();
  const assuntoScores = new Map<string, { score: number; matched: string[] }>();

  for (const a of assuntos) {
    let score = 0;
    const matched: string[] = [];
    for (const kw of a.palavrasChave) {
      const nkw = normalizeForMatch(kw);
      if (!nkw) continue;
      if (normMain.includes(nkw)) {
        score += nkw.length >= 8 ? 3.5 : 2.2;
        matched.push(kw);
      } else if (normFull.includes(nkw)) {
        score += nkw.length >= 8 ? 1.5 : 0.9;
        matched.push(kw);
      }
    }
    if (hintDiscId && a.disciplinaId === hintDiscId) {
      score += 4.0;
    }
    assuntoScores.set(a.id, { score, matched });
    discScores.set(a.disciplinaId, (discScores.get(a.disciplinaId) ?? 0) + score);
  }

  // Heurísticas estruturais de reforço para evitar falsos positivos
  if (/\b(linha\s+\d+|l\.\s*\d+|par[áa]grafo|reescrit|crase|v[íi]rgula|pronome|sujeito da forma verbal|infere-se do texto|depreende-se do texto)\b/i.test(combinedText)) {
    discScores.set('lingua-portuguesa', (discScores.get('lingua-portuguesa') ?? 0) + 9);
  }
  if (/\b(ctb|c[óo]digo de tr[âa]nsito|contran|cnh|via urbana|rodovia federal|auto de infra[çc][ãa]o|etil[ôo]metro|sinaliza[çc][ãa]o|habilita[çc][ãa]o|ve[íi]culo automotor)\b/i.test(combinedText)) {
    discScores.set('legislacao-de-transito', (discScores.get('legislacao-de-transito') ?? 0) + 7);
  }
  if (/\b(m\/s|m\/s2|joule|energia cin[ée]tica|acelera[çc][ãa]o|for[çc]a centr[íi]peta|efeito doppler|colis[ãa]o|atrito)\b/i.test(combinedText)) {
    discScores.set('fisica', (discScores.get('fisica') ?? 0) + 9);
  }

  const rankedDiscs = Array.from(discScores.entries()).sort((a, b) => b[1] - a[1]);
  const topDisc = rankedDiscs[0];
  const disciplinaId =
    topDisc && topDisc[1] > 0
      ? topDisc[0]
      : hintDiscId || disciplinas[0]?.id || 'lingua-portuguesa';

  // Interdisciplinaridade: apenas quando a 2ª disciplina tiver pontuação expressiva (>= 55% da principal e >= 5)
  const disciplinasSecundarias: string[] = [];
  if (topDisc && topDisc[1] >= 5) {
    for (const [dId, sc] of rankedDiscs.slice(1, 3)) {
      if (sc >= 5 && sc >= topDisc[1] * 0.55) {
        disciplinasSecundarias.push(dId);
      }
    }
  }

  // Melhor assunto dentro da disciplina principal
  const discAssuntos = assuntos.filter((a) => a.disciplinaId === disciplinaId);
  let bestAssunto = discAssuntos[0];
  let bestAssuntoScore = -1;
  let bestMatchedKw: string[] = [];

  for (const a of discAssuntos) {
    const info = assuntoScores.get(a.id) ?? { score: 0, matched: [] };
    if (info.score > bestAssuntoScore) {
      bestAssuntoScore = info.score;
      bestAssunto = a;
      bestMatchedKw = info.matched;
    }
  }

  // Melhor subassunto dentro do assunto escolhido
  const candSubs = subassuntos.filter((s) => s.assuntoId === bestAssunto?.id);
  let bestSub = candSubs[0];
  let bestSubScore = -1;
  for (const s of candSubs) {
    let sc = 0;
    for (const kw of s.palavrasChave) {
      const nkw = normalizeForMatch(kw);
      if (normMain.includes(nkw)) sc += 3;
      else if (normFull.includes(nkw)) sc += 1.2;
    }
    if (sc > bestSubScore) {
      bestSubScore = sc;
      bestSub = s;
    }
  }

  const dispositivosLegais = extractRealLegalReferences(combinedText);
  const profundidade = detectDepthTypes(combinedText, disciplinaId, disciplinasSecundarias);
  const dificuldadeEstimada = estimateContentDifficulty(
    enunciado,
    profundidade,
    dispositivosLegais,
    disciplinasSecundarias
  );
  const alertaDesatualizacao = checkLegislativeOutdatedRisk(combinedText, ano, disciplinaId);

  // Confiança transparente (nunca inflada artificialmente!)
  const rawScore = (topDisc?.[1] ?? 0) + Math.max(0, bestSubScore);
  const confianca = Math.min(96, Math.max(35, Math.round(35 + rawScore * 4.5)));

  const discNome = disciplinas.find((d) => d.id === disciplinaId)?.nome ?? disciplinaId;
  const uniqueKw = Array.from(new Set(bestMatchedKw)).slice(0, 5);
  const justificativa =
    uniqueKw.length > 0
      ? `Classificada em ${discNome} > ${bestAssunto?.nome ?? 'Geral'} pelos indicadores semânticos: ${uniqueKw.join(', ')}.${hintDiscId === disciplinaId ? ' Confirmada pela seção original da prova.' : ''}`
      : hintDiscId === disciplinaId
        ? `Classificada em ${discNome} pela seção original identificada na prova; recomenda-se revisão manual do assunto específico.`
        : `Classificação preliminar por aproximação lexical (${confianca}% de confiança); recomenda-se revisão humana na tela Revisão de Questões.`;

  return {
    disciplinaId,
    disciplinasSecundarias,
    assuntoId: bestAssunto?.id ?? '',
    subassuntoId: bestSub?.id ?? '',
    conteudoEspecifico: bestSub?.nome ?? bestAssunto?.nome ?? 'Geral',
    profundidade,
    dificuldadeEstimada,
    dispositivosLegais,
    alertaDesatualizacao,
    confianca,
    justificativa,
  };
}

// Reclassifica preservando rigorosamente alterações manuais (Seção 4.5)
export function applyClassificationPreservingManual(
  questao: QuestaoRaioX,
  existingClassificacao: QuestaoClassificacao | undefined,
  taxonomy: {
    disciplinas: DisciplinaRaioX[];
    assuntos: AssuntoRaioX[];
    subassuntos: SubassuntoRaioX[];
  },
  secaoDetectada?: string
): { questao: QuestaoRaioX; classificacao: QuestaoClassificacao } {
  const out = classifyQuestionHierarchical({
    enunciado: questao.enunciadoOriginal,
    textoBase: questao.textoBase,
    comando: questao.comando,
    secaoDetectada,
    ano: questao.ano,
    ...taxonomy,
  });

  if (questao.revisadaManualmente || existingClassificacao?.origem === 'manual') {
    return {
      questao: {
        ...questao,
        dispositivosLegais:
          questao.dispositivosLegais.length > 0 ? questao.dispositivosLegais : out.dispositivosLegais,
        alertaDesatualizacao: questao.alertaDesatualizacao ?? out.alertaDesatualizacao,
        updatedAt: Date.now(),
      },
      classificacao: existingClassificacao ?? {
        id: questao.id,
        questaoId: questao.id,
        disciplinaId: questao.disciplinaId,
        assuntoId: questao.assuntoId,
        subassuntoId: questao.subassuntoId,
        origem: 'manual',
        confianca: 100,
        justificativa: 'Classificação revisada manualmente pelo estudante.',
        updatedAt: Date.now(),
      },
    };
  }

  return {
    questao: {
      ...questao,
      disciplinaId: out.disciplinaId,
      disciplinasSecundarias: out.disciplinasSecundarias,
      assuntoId: out.assuntoId,
      subassuntoId: out.subassuntoId,
      conteudoEspecifico: out.conteudoEspecifico,
      profundidade: out.profundidade,
      dificuldadeEstimada: out.dificuldadeEstimada,
      dispositivosLegais: out.dispositivosLegais,
      alertaDesatualizacao: out.alertaDesatualizacao,
      updatedAt: Date.now(),
    },
    classificacao: {
      id: questao.id,
      questaoId: questao.id,
      disciplinaId: out.disciplinaId,
      assuntoId: out.assuntoId,
      subassuntoId: out.subassuntoId,
      origem: 'heuristica',
      confianca: out.confianca,
      justificativa: out.justificativa,
      updatedAt: Date.now(),
    },
  };
}
