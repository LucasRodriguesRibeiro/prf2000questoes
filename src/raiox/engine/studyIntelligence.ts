import type { AnswerRecord, Question } from '../../types';
import type {
  AssuntoRaioX,
  DisciplinaRaioX,
  Prova,
  QuestaoRaioX,
  ResolucaoRaioX,
} from '../types';
import { computeDisciplineStats, computeTopicRankings, round2 } from './statsEngine';

export interface DisciplinePerformanceIntel {
  disciplinaId: string;
  disciplinaNome: string;
  incidenciaHistoricaPct: number;
  questoesHistoricas: number;
  questoesResolvidas: number;
  acertos: number;
  erros: number;
  taxaAcertoPct: number;
  confiavel: boolean; // >= minQuestoesConfiabilidade
  statusEstrategico: 'prioridade_critica' | 'reforco' | 'manter_revisao' | 'dominado' | 'dados_insuficientes';
  recomendacao: string;
  questoesErradasIds: string[];
}

export interface TopicPerformanceIntel {
  assuntoId: string;
  assuntoNome: string;
  disciplinaNome: string;
  incidenciaHistorica: number;
  recorrenciaPct: number;
  resolvidas: number;
  acertos: number;
  taxaAcertoPct: number;
  confiavel: boolean;
  statusEstrategico: 'prioridade_critica' | 'reforco' | 'manter_revisao' | 'dominado' | 'dados_insuficientes';
  recomendacao: string;
  questoesErradasIds: string[];
}

export interface StudyIntelligenceReport {
  totalResolvidasRaioX: number;
  totalResolvidasPlataformaPrincipal: number;
  totalResolvidasCombinadas: number;
  taxaAcertoGeralPct: number;
  minQuestoesConfiabilidade: number;
  porDisciplina: DisciplinePerformanceIntel[];
  porAssunto: TopicPerformanceIntel[];
  assuntosDominados: TopicPerformanceIntel[];
  assuntosReforco: TopicPerformanceIntel[];
  evolucaoSemanal: Array<{ semana: string; resolvidas: number; acertos: number; taxaPct: number }>;
  evolucaoMensal: Array<{ mes: string; resolvidas: number; acertos: number; taxaPct: number }>;
  questoesErradasRaioXIds: string[];
}

// Mapeia IDs de disciplina da plataforma principal (questions.json) para IDs oficiais do Raio-X
function mapMainDisciplineToRaioX(mainDiscId: string, mainDiscName: string): string {
  const low = `${mainDiscId} ${mainDiscName}`.toLowerCase();
  if (low.includes('portug')) return 'lingua-portuguesa';
  if (low.includes('racioc') || low.includes('matem')) return 'raciocinio-logico-matematica';
  if (low.includes('inform')) return 'informatica';
  if (low.includes('fisic') || low.includes('físic')) return 'fisica';
  if (low.includes('etic') || low.includes('étic')) return 'etica-e-cidadania';
  if (low.includes('geopol') || low.includes('atual')) return 'geopolitica';
  if (low.includes('transito') || low.includes('trânsito') || low.includes('ctb')) return 'legislacao-de-transito';
  if (low.includes('administrat')) return 'direito-administrativo';
  if (low.includes('constituc')) return 'direito-constitucional';
  if (low.includes('processual penal')) return 'direito-processual-penal';
  if (low.includes('penal')) return 'direito-penal';
  if (low.includes('especial') || low.includes('extravag')) return 'legislacao-especial';
  if (low.includes('humanos')) return 'direitos-humanos';
  return mainDiscId;
}

function getIsoWeekKey(ts: number): string {
  const d = new Date(ts);
  const year = d.getFullYear();
  const start = new Date(year, 0, 1);
  const diffDays = Math.floor((d.getTime() - start.getTime()) / 86400000);
  const week = Math.ceil((diffDays + start.getDay() + 1) / 7);
  return `${year}-S${String(week).padStart(2, '0')}`;
}

function getMonthKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function computeStudyIntelligence(params: {
  provas: Prova[];
  questoes: QuestaoRaioX[];
  disciplinas: DisciplinaRaioX[];
  assuntos: AssuntoRaioX[];
  resolucoes: ResolucaoRaioX[];
  mainPlatformAnswers?: Record<string, AnswerRecord>;
  mainPlatformQuestions?: Question[];
  minQuestoesConfiabilidade: number;
  selectedProvaIds?: string[];
}): StudyIntelligenceReport {
  const {
    provas,
    questoes,
    disciplinas,
    assuntos,
    resolucoes,
    mainPlatformAnswers = {},
    mainPlatformQuestions = [],
    minQuestoesConfiabilidade,
    selectedProvaIds,
  } = params;

  const discStats = computeDisciplineStats({ provas, questoes, disciplinas, selectedProvaIds });
  const topicStats = computeTopicRankings({
    provas,
    questoes,
    disciplinas,
    assuntos,
    subassuntos: [],
    selectedProvaIds,
  });

  const qMap = new Map(questoes.map((q) => [q.id, q]));
  const mainQMap = new Map(mainPlatformQuestions.map((q) => [q.id, q]));

  // Agrupa resoluções por disciplina (Raio-X + Plataforma Principal integrada!)
  const discPerf = new Map<string, { total: number; acertos: number; wrongIds: string[] }>();
  const topicPerf = new Map<string, { total: number; acertos: number; wrongIds: string[] }>();

  const weeklyMap = new Map<string, { total: number; acertos: number }>();
  const monthlyMap = new Map<string, { total: number; acertos: number }>();

  const addTemporal = (ts: number, acertou: boolean) => {
    const wk = getIsoWeekKey(ts);
    const wcur = weeklyMap.get(wk) ?? { total: 0, acertos: 0 };
    wcur.total++;
    if (acertou) wcur.acertos++;
    weeklyMap.set(wk, wcur);

    const mk = getMonthKey(ts);
    const mcur = monthlyMap.get(mk) ?? { total: 0, acertos: 0 };
    mcur.total++;
    if (acertou) mcur.acertos++;
    monthlyMap.set(mk, mcur);
  };

  const wrongRaioXSet = new Set<string>();
  let totalResolvidasRaioX = 0;
  let totalAcertosCombinados = 0;

  for (const r of resolucoes) {
    const q = qMap.get(r.questaoId);
    if (!q) continue;
    totalResolvidasRaioX++;
    if (r.acertou) totalAcertosCombinados++;
    else wrongRaioXSet.add(q.id);

    addTemporal(r.timestamp, r.acertou);

    const dp = discPerf.get(q.disciplinaId) ?? { total: 0, acertos: 0, wrongIds: [] };
    dp.total++;
    if (r.acertou) dp.acertos++;
    else dp.wrongIds.push(q.id);
    discPerf.set(q.disciplinaId, dp);

    if (q.assuntoId) {
      const tp = topicPerf.get(q.assuntoId) ?? { total: 0, acertos: 0, wrongIds: [] };
      tp.total++;
      if (r.acertou) tp.acertos++;
      else tp.wrongIds.push(q.id);
      topicPerf.set(q.assuntoId, tp);
    }
  }

  let totalResolvidasMain = 0;
  for (const [qId, ans] of Object.entries(mainPlatformAnswers)) {
    const mq = mainQMap.get(qId);
    if (!mq) continue;
    totalResolvidasMain++;
    if (ans.isCorrect) totalAcertosCombinados++;
    addTemporal(ans.timestamp, ans.isCorrect);

    const rxDiscId = mapMainDisciplineToRaioX(mq.disciplineId, mq.discipline);
    const dp = discPerf.get(rxDiscId) ?? { total: 0, acertos: 0, wrongIds: [] };
    dp.total++;
    if (ans.isCorrect) dp.acertos++;
    discPerf.set(rxDiscId, dp);
  }

  const totalCombinadas = totalResolvidasRaioX + totalResolvidasMain;

  const porDisciplina: DisciplinePerformanceIntel[] = discStats.map((ds) => {
    const perf = discPerf.get(ds.disciplinaId) ?? { total: 0, acertos: 0, wrongIds: [] };
    const taxa = perf.total > 0 ? round2((perf.acertos / perf.total) * 100) : 0;
    const confiavel = perf.total >= minQuestoesConfiabilidade;

    let statusEstrategico: DisciplinePerformanceIntel['statusEstrategico'] = 'dados_insuficientes';
    let recomendacao = `Resolver pelo menos ${minQuestoesConfiabilidade} questões nesta disciplina para gerar diagnóstico confiável (atual: ${perf.total}).`;

    if (confiavel) {
      if (ds.percentualParticipacao >= 8 && taxa < 65) {
        statusEstrategico = 'prioridade_critica';
        recomendacao = `Alta incidência histórica (${ds.percentualParticipacao}%) combinada com acerto abaixo da meta (${taxa}%). Reforçar teoria, lei seca e bateria intensiva de questões erradas.`;
      } else if (taxa < 70) {
        statusEstrategico = 'reforco';
        recomendacao = `Desempenho em ${taxa}% (${perf.acertos}/${perf.total}). Revisar conceitos-chave e refazer itens errados antes de avançar para tópicos periféricos.`;
      } else if (taxa < 85) {
        statusEstrategico = 'manter_revisao';
        recomendacao = `Bom nível (${taxa}%). Manter revisões periódicas espaçadas e focar nas armadilhas específicas do Cebraspe.`;
      } else {
        statusEstrategico = 'dominado';
        recomendacao = `Desempenho sólido (${taxa}% em ${perf.total} questões). Manter revisões de manutenção e redirecionar carga horária para matérias de menor rendimento.`;
      }
    }

    return {
      disciplinaId: ds.disciplinaId,
      disciplinaNome: ds.disciplinaNome,
      incidenciaHistoricaPct: ds.percentualParticipacao,
      questoesHistoricas: ds.totalQuestoes,
      questoesResolvidas: perf.total,
      acertos: perf.acertos,
      erros: perf.total - perf.acertos,
      taxaAcertoPct: taxa,
      confiavel,
      statusEstrategico,
      recomendacao,
      questoesErradasIds: Array.from(new Set(perf.wrongIds)),
    };
  });

  const porAssunto: TopicPerformanceIntel[] = topicStats
    .filter((t) => t.totalQuestoes > 0 || (topicPerf.get(t.assuntoId)?.total ?? 0) > 0)
    .map((ts) => {
      const perf = topicPerf.get(ts.assuntoId) ?? { total: 0, acertos: 0, wrongIds: [] };
      const taxa = perf.total > 0 ? round2((perf.acertos / perf.total) * 100) : 0;
      const confiavel = perf.total >= minQuestoesConfiabilidade;

      let statusEstrategico: TopicPerformanceIntel['statusEstrategico'] = 'dados_insuficientes';
      let recomendacao = `Amostra insuficiente (${perf.total}/${minQuestoesConfiabilidade} resoluções). Não classificado como dominado.`;

      if (confiavel) {
        if (ts.recorrenciaPercentual >= 60 && taxa < 65) {
          statusEstrategico = 'prioridade_critica';
          recomendacao = `Assunto historicamente recorrente (${ts.recorrenciaPercentual}% dos concursos) com acerto de ${taxa}%. Prioridade máxima de reforço.`;
        } else if (taxa < 70) {
          statusEstrategico = 'reforco';
          recomendacao = `Reforçar teoria e refazer os erros (${perf.total - perf.acertos} erro(s) registrados).`;
        } else if (taxa < 85) {
          statusEstrategico = 'manter_revisao';
          recomendacao = `Manter revisões periódicas e praticar questões difíceis do assunto.`;
        } else {
          statusEstrategico = 'dominado';
          recomendacao = `Assunto consolidado (${taxa}% em ${perf.total} questões). Manter revisões leves.`;
        }
      }

      return {
        assuntoId: ts.assuntoId,
        assuntoNome: ts.assuntoNome,
        disciplinaNome: ts.disciplinaNome,
        incidenciaHistorica: ts.totalQuestoes,
        recorrenciaPct: ts.recorrenciaPercentual,
        resolvidas: perf.total,
        acertos: perf.acertos,
        taxaAcertoPct: taxa,
        confiavel,
        statusEstrategico,
        recomendacao,
        questoesErradasIds: Array.from(new Set(perf.wrongIds)),
      };
    });

  const evolucaoSemanal = Array.from(weeklyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-12)
    .map(([semana, v]) => ({
      semana,
      resolvidas: v.total,
      acertos: v.acertos,
      taxaPct: v.total > 0 ? round2((v.acertos / v.total) * 100) : 0,
    }));

  const evolucaoMensal = Array.from(monthlyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-12)
    .map(([mes, v]) => ({
      mes,
      resolvidas: v.total,
      acertos: v.acertos,
      taxaPct: v.total > 0 ? round2((v.acertos / v.total) * 100) : 0,
    }));

  return {
    totalResolvidasRaioX,
    totalResolvidasPlataformaPrincipal: totalResolvidasMain,
    totalResolvidasCombinadas: totalCombinadas,
    taxaAcertoGeralPct: totalCombinadas > 0 ? round2((totalAcertosCombinados / totalCombinadas) * 100) : 0,
    minQuestoesConfiabilidade,
    porDisciplina,
    porAssunto,
    assuntosDominados: porAssunto.filter((a) => a.statusEstrategico === 'dominado'),
    assuntosReforco: porAssunto.filter(
      (a) => a.statusEstrategico === 'prioridade_critica' || a.statusEstrategico === 'reforco'
    ),
    evolucaoSemanal,
    evolucaoMensal,
    questoesErradasRaioXIds: Array.from(wrongRaioXSet),
  };
}
