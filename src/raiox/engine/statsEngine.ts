import {
  PROFUNDIDADE_LABELS,
  type AssuntoRaioX,
  type DisciplinaRaioX,
  type EditalConteudo,
  type ProfundidadeTipo,
  type Prova,
  type QuestaoRaioX,
  type SubassuntoRaioX,
} from '../types';

export interface OverviewMetrics {
  totalConcursos: number;
  totalProvas: number;
  totalQuestoesExtraidas: number;
  totalQuestoesValidadas: number;
  totalQuestoesExcluidasIncompletas: number;
  percentualValidadas: number;
  totalQuestoesClassificadas: number;
  totalQuestoesComGabarito: number;
  totalDisciplinasIdentificadas: number;
  totalAssuntosMapeados: number;
  coberturaEditalPct: number;
  distribuicaoGabarito: {
    certo: number;
    errado: number;
    multiplaEscolha: number;
    anulada: number;
    pendente: number;
  };
}

export interface DisciplineStatRow {
  disciplinaId: string;
  disciplinaNome: string;
  bloco: 'Bloco I' | 'Bloco II' | 'Bloco III';
  totalQuestoes: number;
  percentualParticipacao: number; // totalQuestoes / totalValidas * 100
  concursosPresentes: number;
  totalConcursosAnalisados: number;
  recorrenciaPercentual: number; // concursosPresentes / totalConcursosAnalisados * 100
  mediaPorConcurso: number; // totalQuestoes / totalConcursosAnalisados
  maiorEmUmaProva: number;
  menorEmUmaProva: number;
  porAno: Array<{ ano: number; provaId: string; nomeConcurso: string; quantidade: number; percentualProva: number }>;
  questoesIds: string[];
  associacoesInterdisciplinares: number; // quantas vezes apareceu como secundária (sem somar no total!)
}

export interface TopicStatRow {
  assuntoId: string;
  assuntoNome: string;
  disciplinaId: string;
  disciplinaNome: string;
  totalQuestoes: number;
  percentualNaDisciplina: number;
  percentualGeral: number;
  concursosPresentes: number;
  totalConcursosAnalisados: number;
  recorrenciaPercentual: number;
  mediaPorConcurso: number;
  anosPresentes: number[];
  classificacaoRecorrencia:
    | 'Alta recorrência observada'
    | 'Recorrência moderada'
    | 'Ocorrência pontual'
    | 'Evidência insuficiente';
  questoesIds: string[];
  subassuntos: Array<{
    subassuntoId: string;
    subassuntoNome: string;
    totalQuestoes: number;
    percentualNoAssunto: number;
    concursosPresentes: number;
    questoesIds: string[];
  }>;
}

export interface ExamComparisonResult {
  provasOrdenadas: Prova[];
  linhasPorDisciplina: Array<{
    disciplinaId: string;
    disciplinaNome: string;
    contagens: Record<string, { quantidade: number; percentual: number }>; // provaId -> ...
    variacaoPercentualPontos: number; // última - primeira prova
    tendenciaRotulo: string;
  }>;
  ganharamEspaco: string[];
  perderamEspaco: string[];
  assuntosRecorrentesTodas: Array<{ assuntoNome: string; disciplinaNome: string; questoesIds: string[] }>;
  assuntosPontuais: Array<{ assuntoNome: string; disciplinaNome: string; ano: number; questoesIds: string[] }>;
}

export interface DisciplineXRayReport {
  disciplina: DisciplinaRaioX;
  totalQuestoes: number;
  percentualGeral: number;
  totalConcursosAnalisados: number;
  concursosPresentes: number;
  mediaPorConcurso: number;
  rankingAssuntos: TopicStatRow[];
  evolucaoAnual: Array<{ ano: number; nomeConcurso: string; quantidade: number; percentualProva: number }>;
  profundidadeDistribuicao: Array<{
    tipo: ProfundidadeTipo;
    label: string;
    quantidade: number;
    percentual: number;
    questoesIds: string[];
  }>;
  recorrenciaHistorica: {
    presentesQuaseTodas: TopicStatRow[];
    esporadicos: TopicStatRow[];
    surgiramRecentes: TopicStatRow[];
    deixaramDeAparecer: TopicStatRow[];
  };
  relatorioTextual: {
    fatosEstatisticos: string[];
    padroesObservados: string[];
    mudancasHistoricas: string[];
    conteudosMenosExplorados: string[];
    recomendacoesEstudo: string[];
  };
  questoesIds: string[];
}

export interface StrategicInsight {
  id: string;
  categoria: 'fato_estatistico' | 'padrao_observado' | 'alerta' | 'recomendacao';
  titulo: string;
  descricao: string;
  denominador: string;
  questoesIds: string[];
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function filterOfficialValidatedQuestions(
  questoes: QuestaoRaioX[],
  selectedProvaIds?: string[]
): QuestaoRaioX[] {
  const allowed = selectedProvaIds && selectedProvaIds.length > 0 ? new Set(selectedProvaIds) : null;
  return questoes.filter(
    (q) =>
      q.origemQuestao === 'oficial' &&
      q.validadaParaEstatisticas &&
      q.situacao !== 'incompleta' &&
      (!allowed || allowed.has(q.provaId))
  );
}

export function computeOverviewMetrics(params: {
  provas: Prova[];
  questoes: QuestaoRaioX[];
  editalConteudos: EditalConteudo[];
  selectedProvaIds?: string[];
}): OverviewMetrics {
  const { provas, questoes, editalConteudos, selectedProvaIds } = params;
  const allowed = selectedProvaIds && selectedProvaIds.length > 0 ? new Set(selectedProvaIds) : null;

  const activeProvas = provas.filter((p) => !allowed || allowed.has(p.id));
  const activeQuestoes = questoes.filter(
    (q) => q.origemQuestao === 'oficial' && (!allowed || allowed.has(q.provaId))
  );
  const validadas = activeQuestoes.filter((q) => q.validadaParaEstatisticas && q.situacao !== 'incompleta');
  const excluidas = activeQuestoes.length - validadas.length;

  const concursosUnicos = new Set(activeProvas.map((p) => p.concursoId));
  const discSet = new Set(validadas.map((q) => q.disciplinaId).filter(Boolean));
  const assuntoSet = new Set(validadas.map((q) => q.assuntoId).filter(Boolean));
  const classificadas = validadas.filter((q) => Boolean(q.disciplinaId && q.assuntoId)).length;

  let certo = 0;
  let errado = 0;
  let multiplaEscolha = 0;
  let anulada = 0;
  let pendente = 0;

  for (const q of validadas) {
    const gab = (q.gabaritoDefinitivo || q.gabaritoPreliminar || '').toUpperCase();
    if (q.situacao === 'anulada' || gab === 'ANULADA') {
      anulada++;
    } else if (!gab || q.situacao === 'pendente_gabarito') {
      pendente++;
    } else if (gab === 'CERTO' || gab === 'C') {
      certo++;
    } else if (gab === 'ERRADO' || gab === 'E') {
      errado++;
    } else {
      multiplaEscolha++;
    }
  }

  const editalCoberto = editalConteudos.filter((c) => c.questoesHistoricasIds.length > 0).length;
  const coberturaEditalPct =
    editalConteudos.length > 0 ? round2((editalCoberto / editalConteudos.length) * 100) : 0;

  return {
    totalConcursos: concursosUnicos.size,
    totalProvas: activeProvas.length,
    totalQuestoesExtraidas: activeQuestoes.length,
    totalQuestoesValidadas: validadas.length,
    totalQuestoesExcluidasIncompletas: excluidas,
    percentualValidadas:
      activeQuestoes.length > 0 ? round2((validadas.length / activeQuestoes.length) * 100) : 0,
    totalQuestoesClassificadas: classificadas,
    totalQuestoesComGabarito: certo + errado + multiplaEscolha,
    totalDisciplinasIdentificadas: discSet.size,
    totalAssuntosMapeados: assuntoSet.size,
    coberturaEditalPct,
    distribuicaoGabarito: { certo, errado, multiplaEscolha, anulada, pendente },
  };
}

export function computeDisciplineStats(params: {
  provas: Prova[];
  questoes: QuestaoRaioX[];
  disciplinas: DisciplinaRaioX[];
  selectedProvaIds?: string[];
}): DisciplineStatRow[] {
  const { provas, questoes, disciplinas, selectedProvaIds } = params;
  const allowed = selectedProvaIds && selectedProvaIds.length > 0 ? new Set(selectedProvaIds) : null;
  const activeProvas = [...provas]
    .filter((p) => !allowed || allowed.has(p.id))
    .sort((a, b) => a.ano - b.ano);

  const validadas = filterOfficialValidatedQuestions(questoes, selectedProvaIds);
  const totalGeral = validadas.length;
  const totalConcursos = Math.max(activeProvas.length, 0);

  // Totais por prova para calcular % da prova
  const totalPorProva = new Map<string, number>();
  for (const q of validadas) {
    totalPorProva.set(q.provaId, (totalPorProva.get(q.provaId) ?? 0) + 1);
  }

  const rows: DisciplineStatRow[] = disciplinas.map((disc) => {
    // Contagem estrita pela disciplina principal (nunca duplica interdisciplinares!)
    const qs = validadas.filter((q) => q.disciplinaId === disc.id);
    const interdiscCount = validadas.filter(
      (q) => q.disciplinaId !== disc.id && q.disciplinasSecundarias.includes(disc.id)
    ).length;

    const porAno = activeProvas.map((p) => {
      const count = qs.filter((q) => q.provaId === p.id).length;
      const denomProva = totalPorProva.get(p.id) ?? 0;
      return {
        ano: p.ano,
        provaId: p.id,
        nomeConcurso: p.nomeConcurso,
        quantidade: count,
        percentualProva: denomProva > 0 ? round2((count / denomProva) * 100) : 0,
      };
    });

    const counts = porAno.map((x) => x.quantidade);
    const concursosPresentes = counts.filter((c) => c > 0).length;

    return {
      disciplinaId: disc.id,
      disciplinaNome: disc.nome,
      bloco: disc.bloco,
      totalQuestoes: qs.length,
      percentualParticipacao: totalGeral > 0 ? round2((qs.length / totalGeral) * 100) : 0,
      concursosPresentes,
      totalConcursosAnalisados: totalConcursos,
      recorrenciaPercentual:
        totalConcursos > 0 ? round2((concursosPresentes / totalConcursos) * 100) : 0,
      mediaPorConcurso: totalConcursos > 0 ? round2(qs.length / totalConcursos) : 0,
      maiorEmUmaProva: counts.length > 0 ? Math.max(...counts) : 0,
      menorEmUmaProva: counts.length > 0 ? Math.min(...counts) : 0,
      porAno,
      questoesIds: qs.map((q) => q.id),
      associacoesInterdisciplinares: interdiscCount,
    };
  });

  return rows.sort((a, b) => b.totalQuestoes - a.totalQuestoes);
}

function classifyRecurrenceLabel(
  concursosPresentes: number,
  totalConcursos: number,
  totalQuestoes: number
): TopicStatRow['classificacaoRecorrencia'] {
  if (totalConcursos < 2 || totalQuestoes < 2) return 'Evidência insuficiente';
  const ratio = concursosPresentes / totalConcursos;
  if (ratio >= 0.75 && totalQuestoes >= 5) return 'Alta recorrência observada';
  if (ratio >= 0.4 && totalQuestoes >= 3) return 'Recorrência moderada';
  return 'Ocorrência pontual';
}

export function computeTopicRankings(params: {
  provas: Prova[];
  questoes: QuestaoRaioX[];
  disciplinas: DisciplinaRaioX[];
  assuntos: AssuntoRaioX[];
  subassuntos: SubassuntoRaioX[];
  selectedProvaIds?: string[];
  disciplinaFilterId?: string;
}): TopicStatRow[] {
  const { provas, questoes, disciplinas, assuntos, subassuntos, selectedProvaIds, disciplinaFilterId } = params;
  const allowed = selectedProvaIds && selectedProvaIds.length > 0 ? new Set(selectedProvaIds) : null;
  const activeProvas = provas.filter((p) => !allowed || allowed.has(p.id));
  const totalConcursos = activeProvas.length;

  const validadas = filterOfficialValidatedQuestions(questoes, selectedProvaIds);
  const totalGeral = validadas.length;

  const discMap = new Map(disciplinas.map((d) => [d.id, d]));
  const totalPorDisciplina = new Map<string, number>();
  for (const q of validadas) {
    totalPorDisciplina.set(q.disciplinaId, (totalPorDisciplina.get(q.disciplinaId) ?? 0) + 1);
  }

  const targetAssuntos = disciplinaFilterId
    ? assuntos.filter((a) => a.disciplinaId === disciplinaFilterId)
    : assuntos;

  const rows: TopicStatRow[] = targetAssuntos.map((assunto) => {
    const qs = validadas.filter((q) => q.assuntoId === assunto.id);
    const provaSet = new Set(qs.map((q) => q.provaId));
    const anosPresentes = Array.from(new Set(qs.map((q) => q.ano))).sort((a, b) => a - b);
    const discTotal = totalPorDisciplina.get(assunto.disciplinaId) ?? 0;

    const subs = subassuntos
      .filter((s) => s.assuntoId === assunto.id)
      .map((sub) => {
        const subQs = qs.filter((q) => q.subassuntoId === sub.id);
        const subProvas = new Set(subQs.map((q) => q.provaId));
        return {
          subassuntoId: sub.id,
          subassuntoNome: sub.nome,
          totalQuestoes: subQs.length,
          percentualNoAssunto: qs.length > 0 ? round2((subQs.length / qs.length) * 100) : 0,
          concursosPresentes: subProvas.size,
          questoesIds: subQs.map((q) => q.id),
        };
      })
      .sort((a, b) => b.totalQuestoes - a.totalQuestoes);

    return {
      assuntoId: assunto.id,
      assuntoNome: assunto.nome,
      disciplinaId: assunto.disciplinaId,
      disciplinaNome: discMap.get(assunto.disciplinaId)?.nome ?? assunto.disciplinaId,
      totalQuestoes: qs.length,
      percentualNaDisciplina: discTotal > 0 ? round2((qs.length / discTotal) * 100) : 0,
      percentualGeral: totalGeral > 0 ? round2((qs.length / totalGeral) * 100) : 0,
      concursosPresentes: provaSet.size,
      totalConcursosAnalisados: totalConcursos,
      recorrenciaPercentual:
        totalConcursos > 0 ? round2((provaSet.size / totalConcursos) * 100) : 0,
      mediaPorConcurso: totalConcursos > 0 ? round2(qs.length / totalConcursos) : 0,
      anosPresentes,
      classificacaoRecorrencia: classifyRecurrenceLabel(provaSet.size, totalConcursos, qs.length),
      questoesIds: qs.map((q) => q.id),
      subassuntos: subs,
    };
  });

  return rows.sort((a, b) => b.totalQuestoes - a.totalQuestoes);
}

export function computeExamComparison(params: {
  provas: Prova[];
  questoes: QuestaoRaioX[];
  disciplinas: DisciplinaRaioX[];
  assuntos: AssuntoRaioX[];
  subassuntos: SubassuntoRaioX[];
  selectedProvaIds?: string[];
}): ExamComparisonResult {
  const { provas, questoes, disciplinas, assuntos, subassuntos, selectedProvaIds } = params;
  const allowed = selectedProvaIds && selectedProvaIds.length > 0 ? new Set(selectedProvaIds) : null;
  const provasOrdenadas = [...provas]
    .filter((p) => !allowed || allowed.has(p.id))
    .sort((a, b) => a.ano - b.ano);

  const discStats = computeDisciplineStats({ provas, questoes, disciplinas, selectedProvaIds });
  const topicStats = computeTopicRankings({
    provas,
    questoes,
    disciplinas,
    assuntos,
    subassuntos,
    selectedProvaIds,
  });

  const ganharamEspaco: string[] = [];
  const perderamEspaco: string[] = [];

  const linhasPorDisciplina = discStats.map((d) => {
    const contagens: Record<string, { quantidade: number; percentual: number }> = {};
    for (const y of d.porAno) {
      contagens[y.provaId] = { quantidade: y.quantidade, percentual: y.percentualProva };
    }
    const first = d.porAno[0]?.percentualProva ?? 0;
    const last = d.porAno[d.porAno.length - 1]?.percentualProva ?? 0;
    const delta = round2(last - first);

    let tendenciaRotulo = 'Estável na série';
    if (provasOrdenadas.length < 2) {
      tendenciaRotulo = 'Evidência insuficiente (1 concurso)';
    } else if (delta >= 3) {
      tendenciaRotulo = `+${delta} p.p. (ganho de participação)`;
      ganharamEspaco.push(`${d.disciplinaNome} (+${delta} p.p.)`);
    } else if (delta <= -3) {
      tendenciaRotulo = `${delta} p.p. (redução de participação)`;
      perderamEspaco.push(`${d.disciplinaNome} (${delta} p.p.)`);
    }

    return {
      disciplinaId: d.disciplinaId,
      disciplinaNome: d.disciplinaNome,
      contagens,
      variacaoPercentualPontos: delta,
      tendenciaRotulo,
    };
  });

  const nProvas = provasOrdenadas.length;
  const assuntosRecorrentesTodas = topicStats
    .filter((t) => nProvas >= 2 && t.concursosPresentes === nProvas)
    .map((t) => ({
      assuntoNome: t.assuntoNome,
      disciplinaNome: t.disciplinaNome,
      questoesIds: t.questoesIds,
    }));

  const assuntosPontuais = topicStats
    .filter((t) => nProvas >= 2 && t.concursosPresentes === 1 && t.totalQuestoes > 0)
    .map((t) => ({
      assuntoNome: t.assuntoNome,
      disciplinaNome: t.disciplinaNome,
      ano: t.anosPresentes[0],
      questoesIds: t.questoesIds,
    }));

  return {
    provasOrdenadas,
    linhasPorDisciplina,
    ganharamEspaco,
    perderamEspaco,
    assuntosRecorrentesTodas,
    assuntosPontuais,
  };
}

// Seção 6 — Raio-X Individual de cada Disciplina com relatório textual sustentado por dados
export function computeDisciplineXRay(params: {
  disciplinaId: string;
  provas: Prova[];
  questoes: QuestaoRaioX[];
  disciplinas: DisciplinaRaioX[];
  assuntos: AssuntoRaioX[];
  subassuntos: SubassuntoRaioX[];
  selectedProvaIds?: string[];
}): DisciplineXRayReport | null {
  const { disciplinaId, provas, questoes, disciplinas, assuntos, subassuntos, selectedProvaIds } = params;
  const disciplina = disciplinas.find((d) => d.id === disciplinaId);
  if (!disciplina) return null;

  const discStats = computeDisciplineStats({ provas, questoes, disciplinas, selectedProvaIds });
  const row = discStats.find((d) => d.disciplinaId === disciplinaId);
  const validadas = filterOfficialValidatedQuestions(questoes, selectedProvaIds);
  const discQs = validadas.filter((q) => q.disciplinaId === disciplinaId);

  const rankingAssuntos = computeTopicRankings({
    provas,
    questoes,
    disciplinas,
    assuntos,
    subassuntos,
    selectedProvaIds,
    disciplinaFilterId: disciplinaId,
  });

  const allDepthTypes = Object.keys(PROFUNDIDADE_LABELS) as ProfundidadeTipo[];
  const profundidadeDistribuicao = allDepthTypes
    .map((tipo) => {
      const matched = discQs.filter((q) => q.profundidade.includes(tipo));
      return {
        tipo,
        label: PROFUNDIDADE_LABELS[tipo],
        quantidade: matched.length,
        percentual: discQs.length > 0 ? round2((matched.length / discQs.length) * 100) : 0,
        questoesIds: matched.map((q) => q.id),
      };
    })
    .filter((x) => x.quantidade > 0)
    .sort((a, b) => b.quantidade - a.quantidade);

  const totalConcursos = row?.totalConcursosAnalisados ?? 0;
  const sortedYears = (row?.porAno ?? []).map((x) => x.ano).sort((a, b) => a - b);
  const recentCutoff = sortedYears.length >= 2 ? sortedYears[sortedYears.length - 2] : sortedYears[0] ?? 0;
  const latestYear = sortedYears[sortedYears.length - 1] ?? 0;

  const presentesQuaseTodas = rankingAssuntos.filter(
    (a) => totalConcursos >= 2 && a.concursosPresentes >= Math.ceil(totalConcursos * 0.7)
  );
  const esporadicos = rankingAssuntos.filter(
    (a) => a.totalQuestoes > 0 && a.concursosPresentes === 1
  );
  const surgiramRecentes = rankingAssuntos.filter(
    (a) => a.anosPresentes.length > 0 && a.anosPresentes[0] >= recentCutoff && sortedYears.length >= 2
  );
  const deixaramDeAparecer = rankingAssuntos.filter(
    (a) =>
      a.anosPresentes.length > 0 &&
      a.anosPresentes[a.anosPresentes.length - 1] < latestYear &&
      sortedYears.length >= 2
  );

  // Geração textual baseada estritamente nos números reais calculados
  const topAssuntos = rankingAssuntos.filter((a) => a.totalQuestoes > 0).slice(0, 3);
  const topDepth = profundidadeDistribuicao[0];
  const zeroAssuntos = rankingAssuntos.filter((a) => a.totalQuestoes === 0);

  const fatosEstatisticos: string[] = [];
  if (discQs.length === 0) {
    fatosEstatisticos.push(
      `Nenhuma questão validada de ${disciplina.nome} foi encontrada nos ${totalConcursos} concurso(s) selecionado(s).`
    );
  } else {
    fatosEstatisticos.push(
      `Foram identificadas ${discQs.length} questões validadas de ${disciplina.nome} (${row?.percentualParticipacao ?? 0}% do total de ${validadas.length} questões analisadas em ${totalConcursos} concurso(s)).`
    );
    fatosEstatisticos.push(
      `Média histórica de ${row?.mediaPorConcurso ?? 0} questões por concurso (mínimo ${row?.menorEmUmaProva ?? 0}, máximo ${row?.maiorEmUmaProva ?? 0}), presente em ${row?.concursosPresentes ?? 0} de ${totalConcursos} provas (${row?.recorrenciaPercentual ?? 0}%).`
    );
    if (topAssuntos.length > 0) {
      fatosEstatisticos.push(
        `Os assuntos líderes na amostra são: ${topAssuntos
          .map((a) => `${a.assuntoNome} (${a.totalQuestoes} questões • ${a.percentualNaDisciplina}% da matéria)`)
          .join('; ')}.`
      );
    }
  }

  const padroesObservados: string[] = [];
  if (topDepth) {
    padroesObservados.push(
      `Perfil predominante de profundidade: "${topDepth.label}", observado em ${topDepth.quantidade} de ${discQs.length} questões (${topDepth.percentual}%).`
    );
  }
  if (presentesQuaseTodas.length > 0) {
    padroesObservados.push(
      `Núcleo de alta recorrência entre concursos: ${presentesQuaseTodas.map((a) => `${a.assuntoNome} (${a.concursosPresentes}/${totalConcursos} provas)`).join(', ')}.`
    );
  }
  if ((row?.associacoesInterdisciplinares ?? 0) > 0) {
    padroesObservados.push(
      `Além das ${discQs.length} questões principais, a disciplina apareceu como conteúdo secundário interdisciplinar em ${row?.associacoesInterdisciplinares} questão(ões) de outras matérias (não duplicadas na contagem geral).`
    );
  }

  const mudancasHistoricas: string[] = [];
  if (sortedYears.length < 2) {
    mudancasHistoricas.push(
      'Base contém menos de 2 concursos selecionados: evidência insuficiente para avaliar tendência histórica.'
    );
  } else {
    const firstY = row?.porAno[0];
    const lastY = row?.porAno[row.porAno.length - 1];
    if (firstY && lastY) {
      const diff = round2(lastY.percentualProva - firstY.percentualProva);
      mudancasHistoricas.push(
        `Entre ${firstY.nomeConcurso} (${firstY.quantidade} q. / ${firstY.percentualProva}%) e ${lastY.nomeConcurso} (${lastY.quantidade} q. / ${lastY.percentualProva}%), a variação foi de ${diff >= 0 ? '+' : ''}${diff} pontos percentuais.`
      );
    }
    if (surgiramRecentes.length > 0) {
      mudancasHistoricas.push(
        `Assuntos com aparição concentrada nas edições mais recentes: ${surgiramRecentes.map((a) => a.assuntoNome).join(', ')}.`
      );
    }
    if (deixaramDeAparecer.length > 0) {
      mudancasHistoricas.push(
        `Assuntos cobrados em edições anteriores que não apareceram em ${latestYear}: ${deixaramDeAparecer.map((a) => a.assuntoNome).join(', ')} (manter em revisão de cobertura, pois ausência recente não elimina cobrança futura).`
      );
    }
  }

  const conteudosMenosExplorados: string[] = [];
  if (zeroAssuntos.length > 0) {
    conteudosMenosExplorados.push(
      `Sem incidência registrada na amostra atual: ${zeroAssuntos.map((z) => z.assuntoNome).join(', ')}.`
    );
  }
  if (esporadicos.length > 0) {
    conteudosMenosExplorados.push(
      `Ocorrência pontual (apenas 1 concurso): ${esporadicos.map((e) => `${e.assuntoNome} (${e.anosPresentes[0]})`).join(', ')}.`
    );
  }

  const recomendacoesEstudo: string[] = [];
  if (topAssuntos.length > 0) {
    recomendacoesEstudo.push(
      `Priorizar domínio completo e revisões cíclicas em ${topAssuntos[0].assuntoNome}, que concentrou ${topAssuntos[0].percentualNaDisciplina}% das cobranças desta disciplina na amostra.`
    );
  }
  if (topDepth?.tipo === 'situacao_hipotetica' || topDepth?.tipo === 'aplicacao_pratica') {
    recomendacoesEstudo.push(
      `Treinar resolução de casos práticos e situações hipotéticas em ${disciplina.nome}, evitando estudo apenas por leitura passiva.`
    );
  } else if (topDepth?.tipo === 'memorizacao_legislacao') {
    recomendacoesEstudo.push(
      `Combinar leitura ativa da lei seca vigente com baterias de questões comentadas, conferindo eventuais atualizações legislativas em itens antigos.`
    );
  }
  recomendacoesEstudo.push(
    'Cobrir integralmente os tópicos do edital vigente mesmo quando apresentarem baixa frequência histórica (histórico orienta profundidade, não descarte).'
  );

  return {
    disciplina,
    totalQuestoes: discQs.length,
    percentualGeral: row?.percentualParticipacao ?? 0,
    totalConcursosAnalisados: totalConcursos,
    concursosPresentes: row?.concursosPresentes ?? 0,
    mediaPorConcurso: row?.mediaPorConcurso ?? 0,
    rankingAssuntos,
    evolucaoAnual: (row?.porAno ?? []).map((x) => ({
      ano: x.ano,
      nomeConcurso: x.nomeConcurso,
      quantidade: x.quantidade,
      percentualProva: x.percentualProva,
    })),
    profundidadeDistribuicao,
    recorrenciaHistorica: {
      presentesQuaseTodas,
      esporadicos,
      surgiramRecentes,
      deixaramDeAparecer,
    },
    relatorioTextual: {
      fatosEstatisticos,
      padroesObservados,
      mudancasHistoricas,
      conteudosMenosExplorados,
      recomendacoesEstudo,
    },
    questoesIds: discQs.map((q) => q.id),
  };
}

// Seção 14 — Destaques automáticos ("O QUE VOCÊ PRECISA SABER SOBRE A BANCA") com evidências clicáveis
export function generateAutomaticInsights(params: {
  provas: Prova[];
  questoes: QuestaoRaioX[];
  disciplinas: DisciplinaRaioX[];
  assuntos: AssuntoRaioX[];
  subassuntos: SubassuntoRaioX[];
  selectedProvaIds?: string[];
}): StrategicInsight[] {
  const { provas, questoes, disciplinas, assuntos, subassuntos, selectedProvaIds } = params;
  const validadas = filterOfficialValidatedQuestions(questoes, selectedProvaIds);
  if (validadas.length === 0) return [];

  const discStats = computeDisciplineStats({ provas, questoes, disciplinas, selectedProvaIds });
  const topicStats = computeTopicRankings({
    provas,
    questoes,
    disciplinas,
    assuntos,
    subassuntos,
    selectedProvaIds,
  });

  const insights: StrategicInsight[] = [];
  const nProvas = discStats[0]?.totalConcursosAnalisados ?? 0;

  // 1. Top disciplina
  const topDisc = discStats[0];
  if (topDisc && topDisc.totalQuestoes > 0) {
    insights.push({
      id: 'insight-top-disc',
      categoria: 'fato_estatistico',
      titulo: `${topDisc.disciplinaNome} lidera a participação histórica (${topDisc.percentualParticipacao}%)`,
      descricao: `Foram registradas ${topDisc.totalQuestoes} questões validadas (média de ${topDisc.mediaPorConcurso}/prova), presente em ${topDisc.concursosPresentes} de ${nProvas} concursos analisados.`,
      denominador: `Base: ${validadas.length} questões validadas em ${nProvas} concurso(s)`,
      questoesIds: topDisc.questoesIds,
    });
  }

  // 2. Top 3 matérias concentradas
  const top3 = discStats.slice(0, 3).filter((d) => d.totalQuestoes > 0);
  if (top3.length === 3) {
    const sum3 = top3.reduce((acc, d) => acc + d.totalQuestoes, 0);
    const pct3 = round2((sum3 / validadas.length) * 100);
    insights.push({
      id: 'insight-top3-pareto',
      categoria: 'padrao_observado',
      titulo: `As 3 maiores disciplinas concentram ${pct3}% das questões`,
      descricao: `${top3.map((d) => `${d.disciplinaNome} (${d.percentualParticipacao}%)`).join(' + ')} somam ${sum3} questões na amostra selecionada.`,
      denominador: `Base: ${sum3} de ${validadas.length} questões validadas`,
      questoesIds: top3.flatMap((d) => d.questoesIds),
    });
  }

  // 3. Assunto mais recorrente
  const topTopic = topicStats[0];
  if (topTopic && topTopic.totalQuestoes > 0) {
    insights.push({
      id: 'insight-top-topic',
      categoria: 'fato_estatistico',
      titulo: `Assunto mais cobrado: ${topTopic.assuntoNome}`,
      descricao: `${topTopic.totalQuestoes} questões (${topTopic.percentualGeral}% do total; ${topTopic.percentualNaDisciplina}% de ${topTopic.disciplinaNome}), presente em ${topTopic.concursosPresentes}/${nProvas} concursos — ${topTopic.classificacaoRecorrencia}.`,
      denominador: `Base: ${topTopic.totalQuestoes} questões em ${topTopic.concursosPresentes} de ${nProvas} concurso(s)`,
      questoesIds: topTopic.questoesIds,
    });
  }

  // 4. Situações hipotéticas
  const hipo = validadas.filter((q) => q.profundidade.includes('situacao_hipotetica'));
  if (hipo.length > 0) {
    insights.push({
      id: 'insight-hipoteticas',
      categoria: 'padrao_observado',
      titulo: `Aplicação prática e situações hipotéticas em ${round2((hipo.length / validadas.length) * 100)}% da amostra`,
      descricao: `O Cebraspe utilizou narrativas hipotéticas ou casos concretos em ${hipo.length} questões validadas, exigindo subsunção da norma ao caso, e não apenas decoreba literal.`,
      denominador: `Base: ${hipo.length} de ${validadas.length} questões`,
      questoesIds: hipo.map((q) => q.id),
    });
  }

  // 5. Alerta de potencial desatualização legislativa
  const outdated = validadas.filter((q) => q.alertaDesatualizacao?.potencialmenteDesatualizada);
  if (outdated.length > 0) {
    insights.push({
      id: 'insight-desatualizacao',
      categoria: 'alerta',
      titulo: `${outdated.length} questões antigas exigem conferência legislativa atual`,
      descricao: `Foram sinalizados itens de edições anteriores envolvendo CTB/CONTRAN, Pacote Anticrime, Improbidade ou Informática legada. Use-os para entender o estilo da banca, conferindo sempre a norma vigente.`,
      denominador: `Base: ${outdated.length} de ${validadas.length} questões sinalizadas`,
      questoesIds: outdated.map((q) => q.id),
    });
  }

  // 6. Transparência sobre gabaritos pendentes
  const semGab = validadas.filter((q) => !q.gabaritoDefinitivo && !q.gabaritoPreliminar);
  if (semGab.length > 0) {
    insights.push({
      id: 'insight-pendente-gab',
      categoria: 'recomendacao',
      titulo: `${semGab.length} questões aguardam associação de gabarito oficial`,
      descricao: `As estatísticas de disciplina, assunto, evolução histórica e estilo de enunciado já estão ativas. Associe os arquivos de gabarito em "Provas e Documentos" para liberar correlações de Certo/Errado e resolução com gabarito.`,
      denominador: `${semGab.length} de ${validadas.length} questões sem gabarito`,
      questoesIds: semGab.map((q) => q.id),
    });
  }

  return insights;
}
