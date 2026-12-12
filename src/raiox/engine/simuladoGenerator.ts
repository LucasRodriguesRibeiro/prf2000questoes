import type {
  Prova,
  QuestaoRaioX,
  ResolucaoRaioX,
  SimuladoQuestao,
  SimuladoRaioX,
} from '../types';
import { getEffectiveContentDifficulty } from './difficultyAnalyzer';
import { filterOfficialValidatedQuestions } from './statsEngine';

export interface SimuladoGeneratorConfig {
  titulo: string;
  modo: SimuladoRaioX['modo'];
  quantidade: number;
  disciplinaId?: string;
  assuntoId?: string;
  provaReferenciaId?: string;
  somenteComGabarito: boolean;
  incluirIneditasIA: boolean;
  selectedProvaIds?: string[];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateStrategicSimulado(params: {
  config: SimuladoGeneratorConfig;
  provas: Prova[];
  questoes: QuestaoRaioX[];
  resolucoes: ResolucaoRaioX[];
}): { simulado: SimuladoRaioX; itens: SimuladoQuestao[]; aviso?: string } {
  const { config, provas, questoes, resolucoes } = params;

  // Base oficial validada (nunca mistura inéditas sem solicitação explícita e badge clara)
  let pool = filterOfficialValidatedQuestions(questoes, config.selectedProvaIds);
  if (config.incluirIneditasIA) {
    const ineditas = questoes.filter((q) => q.origemQuestao === 'inedita_ia');
    pool = [...pool, ...ineditas];
  }

  if (config.somenteComGabarito) {
    pool = pool.filter((q) => {
      const gab = (q.gabaritoDefinitivo || q.gabaritoPreliminar || '').toUpperCase();
      return Boolean(gab) && gab !== 'ANULADA' && q.situacao !== 'anulada' && q.situacao !== 'pendente_gabarito';
    });
  }

  let selected: QuestaoRaioX[] = [];
  let aviso: string | undefined;

  if (config.modo === 'disciplina' && config.disciplinaId) {
    selected = shuffle(pool.filter((q) => q.disciplinaId === config.disciplinaId)).slice(0, config.quantidade);
  } else if (config.modo === 'assunto' && config.assuntoId) {
    selected = shuffle(pool.filter((q) => q.assuntoId === config.assuntoId)).slice(0, config.quantidade);
  } else if (config.modo === 'dificeis') {
    const hard = pool.filter((q) => getEffectiveContentDifficulty(q) === 'dificil');
    selected = shuffle(hard).slice(0, config.quantidade);
  } else if (config.modo === 'revisao_erros') {
    const wrongIds = new Set(resolucoes.filter((r) => !r.acertou).map((r) => r.questaoId));
    selected = shuffle(pool.filter((q) => wrongIds.has(q.id))).slice(0, config.quantidade);
    if (selected.length === 0) {
      aviso = 'Nenhuma questão errada registrada até o momento no Raio-X para montar revisão de erros.';
    }
  } else if (config.modo === 'espelho_prova' && config.provaReferenciaId) {
    // Replica a distribuição proporcional por disciplina da prova selecionada
    const refProva = provas.find((p) => p.id === config.provaReferenciaId);
    const refQs = pool.filter((q) => q.provaId === config.provaReferenciaId);
    const formatoRef = refProva?.formatoQuestoes;
    const sameFormatPool =
      formatoRef && formatoRef !== 'misto'
        ? pool.filter((q) => q.formato === formatoRef)
        : pool;

    const discCounts = new Map<string, number>();
    for (const q of refQs) {
      discCounts.set(q.disciplinaId, (discCounts.get(q.disciplinaId) ?? 0) + 1);
    }

    const totalRef = Math.max(1, refQs.length);
    const picked = new Set<string>();
    const out: QuestaoRaioX[] = [];

    for (const [discId, count] of discCounts.entries()) {
      const target = Math.max(1, Math.round((count / totalRef) * config.quantidade));
      const candidates = shuffle(
        sameFormatPool.filter((q) => q.disciplinaId === discId && !picked.has(q.id))
      );
      for (const c of candidates.slice(0, target)) {
        picked.add(c.id);
        out.push(c);
      }
    }
    selected = out.slice(0, config.quantidade);
  } else if (config.modo === 'recorrentes') {
    // Prioriza assuntos presentes em mais concursos
    const assuntoProvas = new Map<string, Set<string>>();
    for (const q of pool) {
      const set = assuntoProvas.get(q.assuntoId) ?? new Set();
      set.add(q.provaId);
      assuntoProvas.set(q.assuntoId, set);
    }
    const sorted = [...pool].sort((a, b) => {
      const ra = assuntoProvas.get(a.assuntoId)?.size ?? 0;
      const rb = assuntoProvas.get(b.assuntoId)?.size ?? 0;
      if (rb !== ra) return rb - ra;
      return Math.random() - 0.5;
    });
    selected = sorted.slice(0, config.quantidade);
  } else {
    // Completo proporcional à distribuição histórica geral
    selected = shuffle(pool).slice(0, config.quantidade);
  }

  if (selected.length < config.quantidade && !aviso) {
    aviso = `Foram selecionadas ${selected.length} questões disponíveis para os filtros escolhidos (solicitadas: ${config.quantidade}).`;
  }

  const simuladoId = `sim-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const simulado: SimuladoRaioX = {
    id: simuladoId,
    titulo: config.titulo.trim() || `Simulado Estratégico (${config.modo})`,
    modo: config.modo,
    provaReferenciaId: config.provaReferenciaId,
    contemQuestoesIneditas: selected.some((q) => q.origemQuestao === 'inedita_ia'),
    totalQuestoes: selected.length,
    criadoEm: Date.now(),
  };

  const itens: SimuladoQuestao[] = selected.map((q, idx) => ({
    id: `${simuladoId}::${idx + 1}`,
    simuladoId,
    questaoId: q.id,
    ordem: idx + 1,
  }));

  return { simulado, itens, aviso };
}
