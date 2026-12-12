import type {
  DificuldadeNivel,
  DisciplinaRaioX,
  QuestaoRaioX,
  ResolucaoRaioX,
} from '../types';
import { filterOfficialValidatedQuestions, round2 } from './statsEngine';

export interface DifficultyDistribution {
  facil: { count: number; pct: number; questoesIds: string[] };
  media: { count: number; pct: number; questoesIds: string[] };
  dificil: { count: number; pct: number; questoesIds: string[] };
}

export interface ObservedDifficultyRow {
  disciplinaId: string;
  disciplinaNome: string;
  totalTentativas: number;
  acertos: number;
  taxaAcertoPct: number;
  dificuldadeObservada: DificuldadeNivel | 'amostra_insuficiente';
  questoesIds: string[];
}

export interface DifficultyAnalysisReport {
  totalQuestoes: number;
  // Métrica 1: DIFICULDADE ESTIMADA PELA ANÁLISE DO CONTEÚDO (separada explicitamente!)
  estimadaPeloConteudo: DifficultyDistribution;
  estimadaPorDisciplina: Array<{
    disciplinaId: string;
    disciplinaNome: string;
    facil: number;
    media: number;
    dificil: number;
    total: number;
  }>;
  revisadasManualmenteCount: number;
  // Métrica 2: DIFICULDADE OBSERVADA PELO DESEMPENHO REAL (nunca confundida com a estimada!)
  observadaPeloDesempenho: {
    totalResolucoes: number;
    questoesUnicasResolvidas: number;
    minAmostraExigida: number;
    distribuicao: DifficultyDistribution;
    porDisciplina: ObservedDifficultyRow[];
  };
}

export function getEffectiveContentDifficulty(q: QuestaoRaioX): DificuldadeNivel {
  return q.dificuldadeManual ?? q.dificuldadeEstimada;
}

export function analyzeDifficulty(params: {
  questoes: QuestaoRaioX[];
  disciplinas: DisciplinaRaioX[];
  resolucoes: ResolucaoRaioX[];
  minAmostraExigida: number;
  selectedProvaIds?: string[];
}): DifficultyAnalysisReport {
  const { questoes, disciplinas, resolucoes, minAmostraExigida, selectedProvaIds } = params;
  const validadas = filterOfficialValidatedQuestions(questoes, selectedProvaIds);
  const n = validadas.length;
  const pct = (c: number) => (n > 0 ? round2((c / n) * 100) : 0);

  const estFacil: string[] = [];
  const estMedia: string[] = [];
  const estDificil: string[] = [];
  let revisadasManualmenteCount = 0;

  for (const q of validadas) {
    if (q.dificuldadeManual) revisadasManualmenteCount++;
    const d = getEffectiveContentDifficulty(q);
    if (d === 'facil') estFacil.push(q.id);
    else if (d === 'media') estMedia.push(q.id);
    else estDificil.push(q.id);
  }

  const estimadaPorDisciplina = disciplinas
    .map((disc) => {
      const qs = validadas.filter((q) => q.disciplinaId === disc.id);
      return {
        disciplinaId: disc.id,
        disciplinaNome: disc.nome,
        facil: qs.filter((q) => getEffectiveContentDifficulty(q) === 'facil').length,
        media: qs.filter((q) => getEffectiveContentDifficulty(q) === 'media').length,
        dificil: qs.filter((q) => getEffectiveContentDifficulty(q) === 'dificil').length,
        total: qs.length,
      };
    })
    .filter((d) => d.total > 0)
    .sort((a, b) => b.dificil - a.dificil || b.total - a.total);

  // Dificuldade OBSERVADA pelo desempenho real
  const qMap = new Map(validadas.map((q) => [q.id, q]));
  const relevantRes = resolucoes.filter((r) => qMap.has(r.questaoId));

  // Agrupa resoluções por questão
  const byQuestion = new Map<string, { total: number; acertos: number }>();
  for (const r of relevantRes) {
    const cur = byQuestion.get(r.questaoId) ?? { total: 0, acertos: 0 };
    cur.total++;
    if (r.acertou) cur.acertos++;
    byQuestion.set(r.questaoId, cur);
  }

  const obsFacil: string[] = [];
  const obsMedia: string[] = [];
  const obsDificil: string[] = [];

  for (const [qId, stats] of byQuestion.entries()) {
    const rate = stats.acertos / stats.total;
    if (rate >= 0.75) obsFacil.push(qId);
    else if (rate >= 0.45) obsMedia.push(qId);
    else obsDificil.push(qId);
  }

  const obsTotal = byQuestion.size;
  const obsPct = (c: number) => (obsTotal > 0 ? round2((c / obsTotal) * 100) : 0);

  const porDisciplina: ObservedDifficultyRow[] = disciplinas
    .map((disc) => {
      const discRes = relevantRes.filter((r) => qMap.get(r.questaoId)?.disciplinaId === disc.id);
      const acertos = discRes.filter((r) => r.acertou).length;
      const taxa = discRes.length > 0 ? round2((acertos / discRes.length) * 100) : 0;
      let dif: ObservedDifficultyRow['dificuldadeObservada'] = 'amostra_insuficiente';
      if (discRes.length >= minAmostraExigida) {
        if (taxa >= 75) dif = 'facil';
        else if (taxa >= 50) dif = 'media';
        else dif = 'dificil';
      }
      return {
        disciplinaId: disc.id,
        disciplinaNome: disc.nome,
        totalTentativas: discRes.length,
        acertos,
        taxaAcertoPct: taxa,
        dificuldadeObservada: dif,
        questoesIds: Array.from(new Set(discRes.map((r) => r.questaoId))),
      };
    })
    .filter((d) => d.totalTentativas > 0)
    .sort((a, b) => a.taxaAcertoPct - b.taxaAcertoPct);

  return {
    totalQuestoes: n,
    estimadaPeloConteudo: {
      facil: { count: estFacil.length, pct: pct(estFacil.length), questoesIds: estFacil },
      media: { count: estMedia.length, pct: pct(estMedia.length), questoesIds: estMedia },
      dificil: { count: estDificil.length, pct: pct(estDificil.length), questoesIds: estDificil },
    },
    estimadaPorDisciplina,
    revisadasManualmenteCount,
    observadaPeloDesempenho: {
      totalResolucoes: relevantRes.length,
      questoesUnicasResolvidas: obsTotal,
      minAmostraExigida,
      distribuicao: {
        facil: { count: obsFacil.length, pct: obsPct(obsFacil.length), questoesIds: obsFacil },
        media: { count: obsMedia.length, pct: obsPct(obsMedia.length), questoesIds: obsMedia },
        dificil: { count: obsDificil.length, pct: obsPct(obsDificil.length), questoesIds: obsDificil },
      },
      porDisciplina,
    },
  };
}
