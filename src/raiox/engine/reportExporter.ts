import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { DIFICULDADE_LABELS, PRIORIDADE_LABELS, type Prova, type QuestaoRaioX } from '../types';
import type { StatementProfile } from './behaviorAnalyzer';
import type { DifficultyAnalysisReport } from './difficultyAnalyzer';
import type { EditalCrossRow } from './editalMatcher';
import type { LegislationAnalysisReport } from './legislationAnalyzer';
import type {
  DisciplineStatRow,
  DisciplineXRayReport,
  OverviewMetrics,
  TopicStatRow,
} from './statsEngine';
import type { StudyIntelligenceReport } from './studyIntelligence';
import type { ArmadilhaRegistro } from '../types';

export type ReportTypeId =
  | 'raio-x-geral'
  | 'ranking-disciplinas'
  | 'ranking-assuntos'
  | 'analise-disciplina'
  | 'padroes-cobranca'
  | 'catalogo-armadilhas'
  | 'analise-dificuldade'
  | 'analise-legislativa'
  | 'cruzamento-edital'
  | 'desempenho-individual'
  | 'mapa-estrategico';

export const REPORT_CATALOG: Array<{ id: ReportTypeId; titulo: string; descricao: string }> = [
  { id: 'raio-x-geral', titulo: '1. Raio-X Geral do Cebraspe', descricao: 'Panorama completo de provas, questões validadas, disciplinas líderes e padrões centrais.' },
  { id: 'ranking-disciplinas', titulo: '2. Ranking de Disciplinas', descricao: 'Participação percentual, média por concurso, máximo, mínimo e recorrência histórica.' },
  { id: 'ranking-assuntos', titulo: '3. Ranking de Assuntos por Disciplina', descricao: 'Assuntos e subassuntos mais recorrentes com denominadores explícitos.' },
  { id: 'analise-disciplina', titulo: '4. Análise Individual da Matéria', descricao: 'Raio-X aprofundado de uma disciplina selecionada com recomendações baseadas em evidências.' },
  { id: 'padroes-cobranca', titulo: '5. Análise de Padrões de Cobrança', descricao: 'Construção dos enunciados, textos-base, situações hipotéticas e termos recorrentes.' },
  { id: 'catalogo-armadilhas', titulo: '6. Catálogo de Armadilhas', descricao: 'Pegadinhas reais catalogadas com trechos originais e provas de origem.' },
  { id: 'analise-dificuldade', titulo: '7. Análise de Dificuldade', descricao: 'Comparativo separado entre dificuldade estimada pelo conteúdo e observada pelo desempenho.' },
  { id: 'analise-legislativa', titulo: '8. Análise Legislativa e Vigência', descricao: 'Dispositivos legais reais cobrados e alertas de potencial desatualização.' },
  { id: 'cruzamento-edital', titulo: '9. Cruzamento com o Edital', descricao: 'Mapa de incidência do edital com 4 níveis estratégicos de prioridade.' },
  { id: 'desempenho-individual', titulo: '10. Relatório Individual de Desempenho', descricao: 'Cruzamento da incidência histórica Cebraspe com sua taxa de acerto real.' },
  { id: 'mapa-estrategico', titulo: '11. Mapa Estratégico de Estudos', descricao: 'Plano de distribuição de atenção integrando histórico da banca, edital e lacunas pessoais.' },
];

export interface ExportContext {
  reportType: ReportTypeId;
  provasSelecionadas: Prova[];
  questoesValidadas: QuestaoRaioX[];
  overview: OverviewMetrics;
  disciplineStats: DisciplineStatRow[];
  topicStats: TopicStatRow[];
  disciplineXRay?: DisciplineXRayReport | null;
  behavior: StatementProfile;
  traps: ArmadilhaRegistro[];
  difficulty: DifficultyAnalysisReport;
  legislation: LegislationAnalysisReport;
  editalCross: EditalCrossRow[];
  studyIntel: StudyIntelligenceReport;
}

interface ReportTable {
  title: string;
  headers: string[];
  rows: (string | number)[][];
}

interface StructuredReportContent {
  title: string;
  methodology: string[];
  conclusions: string[];
  tables: ReportTable[];
  sourceRefs: string[];
}

function buildStructuredReport(ctx: ExportContext): StructuredReportContent {
  const provasStr = ctx.provasSelecionadas.map((p) => `${p.nomeConcurso} (${p.bancaOriginal})`).join(', ');
  const baseMethod = [
    `Provas analisadas (${ctx.provasSelecionadas.length}): ${provasStr || 'Nenhuma selecionada'}.`,
    `Base estatística: ${ctx.questoesValidadas.length} questões oficiais validadas (questões incompletas excluídas automaticamente).`,
    `Critério metodológico: cálculos determinísticos com denominadores explícitos; frequência histórica orienta profundidade, sem descartar tópicos do edital.`,
  ];

  const sampleRefs = ctx.questoesValidadas
    .slice(0, 35)
    .map((q) => `${q.nomeConcurso} • Q${q.numeroLabel} (p.${q.paginaOrigem}) — ${q.enunciadoOriginal.slice(0, 95)}...`);

  switch (ctx.reportType) {
    case 'ranking-disciplinas':
      return {
        title: 'Ranking de Disciplinas — Raio-X Cebraspe PRF',
        methodology: baseMethod,
        conclusions: ctx.disciplineStats
          .filter((d) => d.totalQuestoes > 0)
          .slice(0, 5)
          .map(
            (d, i) =>
              `${i + 1}º ${d.disciplinaNome}: ${d.totalQuestoes} questões (${d.percentualParticipacao}%), média ${d.mediaPorConcurso}/prova, presente em ${d.concursosPresentes}/${d.totalConcursosAnalisados} concursos.`
          ),
        tables: [
          {
            title: 'Distribuição Consolidada por Disciplina',
            headers: ['Disciplina', 'Bloco', 'Questões', '% Total', 'Média/Prova', 'Máx', 'Mín', 'Recorrência'],
            rows: ctx.disciplineStats.map((d) => [
              d.disciplinaNome,
              d.bloco,
              d.totalQuestoes,
              `${d.percentualParticipacao}%`,
              d.mediaPorConcurso,
              d.maiorEmUmaProva,
              d.menorEmUmaProva,
              `${d.concursosPresentes}/${d.totalConcursosAnalisados} (${d.recorrenciaPercentual}%)`,
            ]),
          },
        ],
        sourceRefs: sampleRefs,
      };

    case 'ranking-assuntos':
      return {
        title: 'Ranking de Assuntos — Raio-X Cebraspe PRF',
        methodology: baseMethod,
        conclusions: ctx.topicStats
          .filter((t) => t.totalQuestoes > 0)
          .slice(0, 6)
          .map(
            (t) =>
              `${t.assuntoNome} (${t.disciplinaNome}): ${t.totalQuestoes} q. (${t.percentualNaDisciplina}% da matéria) — ${t.classificacaoRecorrencia}.`
          ),
        tables: [
          {
            title: 'Assuntos Mais Cobrados',
            headers: ['Disciplina', 'Assunto', 'Questões', '% Disciplina', '% Geral', 'Concursos', 'Classificação'],
            rows: ctx.topicStats
              .filter((t) => t.totalQuestoes > 0)
              .map((t) => [
                t.disciplinaNome,
                t.assuntoNome,
                t.totalQuestoes,
                `${t.percentualNaDisciplina}%`,
                `${t.percentualGeral}%`,
                `${t.concursosPresentes}/${t.totalConcursosAnalisados}`,
                t.classificacaoRecorrencia,
              ]),
          },
        ],
        sourceRefs: sampleRefs,
      };

    case 'analise-disciplina': {
      const xr = ctx.disciplineXRay;
      return {
        title: `Raio-X Individual: ${xr?.disciplina.nome ?? 'Disciplina'}`,
        methodology: baseMethod,
        conclusions: xr
          ? [
              ...xr.relatorioTextual.fatosEstatisticos,
              ...xr.relatorioTextual.padroesObservados,
              ...xr.relatorioTextual.recomendacoesEstudo,
            ]
          : ['Selecione uma disciplina com questões validadas para o relatório individual.'],
        tables: xr
          ? [
              {
                title: 'Ranking de Assuntos da Disciplina',
                headers: ['Assunto', 'Questões', '% na Matéria', 'Concursos', 'Recorrência'],
                rows: xr.rankingAssuntos.map((a) => [
                  a.assuntoNome,
                  a.totalQuestoes,
                  `${a.percentualNaDisciplina}%`,
                  `${a.concursosPresentes}/${a.totalConcursosAnalisados}`,
                  a.classificacaoRecorrencia,
                ]),
              },
              {
                title: 'Profundidade da Cobrança',
                headers: ['Tipo de Conhecimento', 'Questões', '% da Disciplina'],
                rows: xr.profundidadeDistribuicao.map((p) => [p.label, p.quantidade, `${p.percentual}%`]),
              },
            ]
          : [],
        sourceRefs: sampleRefs,
      };
    }

    case 'padroes-cobranca':
      return {
        title: 'Como o Cebraspe Pensa — Padrões de Elaboração',
        methodology: [
          ...baseMethod,
          'Aviso metodológico: correlações lexicais NÃO constituem regra determinística; nenhuma palavra isolada define o gabarito.',
        ],
        conclusions: [
          `Comprimento médio dos enunciados: ${ctx.behavior.comprimentoMedioPalavras} palavras (${ctx.behavior.comprimentoMedioCaracteres} caracteres).`,
          `Situações hipotéticas presentes em ${ctx.behavior.situacoesHipoteticas.count} questões (${ctx.behavior.situacoesHipoteticas.pct}%).`,
          `Uso de exceções/ressalvas em ${ctx.behavior.usoExcecoes.count} questões (${ctx.behavior.usoExcecoes.pct}%) e expressões absolutas em ${ctx.behavior.expressoesAbsolutas.count} (${ctx.behavior.expressoesAbsolutas.pct}%).`,
        ],
        tables: [
          {
            title: 'Expressões Recorrentes na Banca',
            headers: ['Expressão', 'Ocorrências', '% Amostra', 'Com Gabarito C/E', 'Certas', 'Erradas'],
            rows: ctx.behavior.expressoesRecorrentes.map((e) => [
              e.expressao,
              e.ocorrencias,
              `${e.percentualAmostra}%`,
              e.comGabarito,
              e.certas,
              e.erradas,
            ]),
          },
        ],
        sourceRefs: sampleRefs,
      };

    case 'catalogo-armadilhas':
      return {
        title: 'Catálogo Auditável de Armadilhas — Cebraspe PRF',
        methodology: baseMethod,
        conclusions: ctx.traps.map(
          (t) => `${t.nome}: ${t.ocorrencias} ocorrências identificadas em ${t.concursosIds.length} concurso(s).`
        ),
        tables: [
          {
            title: 'Padrões de Armadilhas Identificados',
            headers: ['Padrão de Armadilha', 'Ocorrências', 'Concursos', 'Descrição'],
            rows: ctx.traps.map((t) => [t.nome, t.ocorrencias, t.concursosIds.length, t.descricao]),
          },
        ],
        sourceRefs: ctx.traps.flatMap((t) =>
          t.exemplos.slice(0, 3).map((ex) => `[${t.nome}] ${ex.provaNome} Q${ex.numero}: ${ex.trechoOriginal.slice(0, 110)}...`)
        ),
      };

    case 'analise-dificuldade':
      return {
        title: 'Análise de Dificuldade — Conteúdo vs. Desempenho',
        methodology: [
          ...baseMethod,
          'Separação obrigatória: Dificuldade Estimada (conteúdo/profundidade/interdisciplinaridade) mantida distinta da Dificuldade Observada (taxa de acertos do estudante).',
        ],
        conclusions: [
          `Dificuldade Estimada pelo Conteúdo: Fácil ${ctx.difficulty.estimadaPeloConteudo.facil.count} (${ctx.difficulty.estimadaPeloConteudo.facil.pct}%), Média ${ctx.difficulty.estimadaPeloConteudo.media.count} (${ctx.difficulty.estimadaPeloConteudo.media.pct}%), Difícil ${ctx.difficulty.estimadaPeloConteudo.dificil.count} (${ctx.difficulty.estimadaPeloConteudo.dificil.pct}%).`,
          `Dificuldade Observada pelo Desempenho: baseada em ${ctx.difficulty.observadaPeloDesempenho.totalResolucoes} resoluções registradas.`,
        ],
        tables: [
          {
            title: 'Dificuldade Estimada por Disciplina',
            headers: ['Disciplina', 'Fácil', 'Média', 'Difícil', 'Total'],
            rows: ctx.difficulty.estimadaPorDisciplina.map((d) => [d.disciplinaNome, d.facil, d.media, d.dificil, d.total]),
          },
          {
            title: 'Dificuldade Observada pelo Desempenho Real',
            headers: ['Disciplina', 'Tentativas', 'Acertos', '% Acerto', 'Classificação Observada'],
            rows: ctx.difficulty.observadaPeloDesempenho.porDisciplina.map((d) => [
              d.disciplinaNome,
              d.totalTentativas,
              d.acertos,
              `${d.taxaAcertoPct}%`,
              d.dificuldadeObservada === 'amostra_insuficiente'
                ? 'Amostra insuficiente'
                : DIFICULDADE_LABELS[d.dificuldadeObservada],
            ]),
          },
        ],
        sourceRefs: sampleRefs,
      };

    case 'analise-legislativa':
      return {
        title: 'Análise Legislativa, Jurisprudência e Vigência',
        methodology: baseMethod,
        conclusions: [
          `${ctx.legislation.totalDispositivosUnicos} dispositivos/normas reais extraídos em ${ctx.legislation.totalQuestoesComReferenciaLegal} questões.`,
          `${ctx.legislation.totalQuestoesPotencialmenteDesatualizadas} questões antigas sinalizadas com alerta de conferência legislativa.`,
        ],
        tables: [
          {
            title: 'Dispositivos Legais Mais Cobrados',
            headers: ['Legislação', 'Dispositivo', 'Questões', 'Concursos', 'Vigência'],
            rows: ctx.legislation.tabelaDispositivos.slice(0, 50).map((d) => [
              d.legislacao,
              d.dispositivo,
              d.quantidadeQuestoes,
              d.concursosNomes.join(', '),
              d.statusVigencia === 'alterado_posteriormente' ? 'Verificar atualização' : 'Vigente',
            ]),
          },
        ],
        sourceRefs: sampleRefs,
      };

    case 'cruzamento-edital':
      return {
        title: 'Mapa de Incidência do Edital PRF',
        methodology: [
          ...baseMethod,
          'Nota obrigatória: tópicos em "Prioridade de Cobertura" (0 ocorrências históricas) permanecem obrigatórios para cobertura integral do edital.',
        ],
        conclusions: [
          `Itens mapeados no edital: ${ctx.editalCross.length}.`,
          `Prioridade Muito Alta: ${ctx.editalCross.filter((e) => e.prioridade === 'muito_alta').length} | Alta: ${ctx.editalCross.filter((e) => e.prioridade === 'alta').length} | Média: ${ctx.editalCross.filter((e) => e.prioridade === 'media').length} | Cobertura: ${ctx.editalCross.filter((e) => e.prioridade === 'cobertura').length}.`,
        ],
        tables: [
          {
            title: 'Cruzamento Edital × Histórico Cebraspe',
            headers: ['Disciplina', 'Item', 'Assunto / Subassunto', 'Questões', 'Concursos', 'Última', 'Prioridade'],
            rows: ctx.editalCross.map((e) => [
              e.disciplinaNome,
              e.codigoItem,
              e.subassunto ? `${e.assunto} — ${e.subassunto}` : e.assunto,
              e.frequenciaAbsoluta,
              e.recorrenciaConcursosStr,
              e.ultimaAparicaoAno ?? '—',
              PRIORIDADE_LABELS[e.prioridade],
            ]),
          },
        ],
        sourceRefs: sampleRefs,
      };

    case 'desempenho-individual':
      return {
        title: 'Relatório Individual de Desempenho × Cebraspe',
        methodology: [
          ...baseMethod,
          `Mínimo configurável de questões para confiabilidade estatística: ${ctx.studyIntel.minQuestoesConfiabilidade} resoluções.`,
        ],
        conclusions: [
          `Total combinado de questões resolvidas: ${ctx.studyIntel.totalResolvidasCombinadas} (taxa geral de acerto: ${ctx.studyIntel.taxaAcertoGeralPct}%).`,
          `Assuntos dominados (com amostra confiável): ${ctx.studyIntel.assuntosDominados.length} | Assuntos que exigem reforço: ${ctx.studyIntel.assuntosReforco.length}.`,
        ],
        tables: [
          {
            title: 'Desempenho por Disciplina vs. Peso Histórico',
            headers: ['Disciplina', '% Histórico', 'Resolvidas', 'Acertos', '% Acerto', 'Status', 'Recomendação'],
            rows: ctx.studyIntel.porDisciplina.map((d) => [
              d.disciplinaNome,
              `${d.incidenciaHistoricaPct}%`,
              d.questoesResolvidas,
              d.acertos,
              `${d.taxaAcertoPct}%`,
              d.statusEstrategico,
              d.recomendacao,
            ]),
          },
        ],
        sourceRefs: sampleRefs,
      };

    case 'mapa-estrategico':
    case 'raio-x-geral':
    default:
      return {
        title:
          ctx.reportType === 'mapa-estrategico'
            ? 'Mapa Estratégico de Estudos — PRF (Cebraspe)'
            : 'Raio-X Geral do Cebraspe — PRF',
        methodology: baseMethod,
        conclusions: [
          `Total de ${ctx.overview.totalConcursos} concursos e ${ctx.overview.totalQuestoesValidadas} questões validadas analisadas (${ctx.overview.percentualValidadas}% de validação).`,
          ...ctx.disciplineStats
            .filter((d) => d.totalQuestoes > 0)
            .slice(0, 4)
            .map(
              (d) =>
                `${d.disciplinaNome}: ${d.totalQuestoes} questões (${d.percentualParticipacao}%) • média ${d.mediaPorConcurso}/prova.`
            ),
          `Comprimento médio dos enunciados: ${ctx.behavior.comprimentoMedioPalavras} palavras; situações hipotéticas em ${ctx.behavior.situacoesHipoteticas.pct}% das questões.`,
        ],
        tables: [
          {
            title: 'Ranking de Disciplinas',
            headers: ['Disciplina', 'Bloco', 'Questões', '% Total', 'Média/Prova', 'Recorrência'],
            rows: ctx.disciplineStats.map((d) => [
              d.disciplinaNome,
              d.bloco,
              d.totalQuestoes,
              `${d.percentualParticipacao}%`,
              d.mediaPorConcurso,
              `${d.concursosPresentes}/${d.totalConcursosAnalisados}`,
            ]),
          },
          {
            title: 'Top 20 Assuntos Mais Recorrentes',
            headers: ['Disciplina', 'Assunto', 'Questões', '% Matéria', 'Concursos', 'Classificação'],
            rows: ctx.topicStats
              .filter((t) => t.totalQuestoes > 0)
              .slice(0, 20)
              .map((t) => [
                t.disciplinaNome,
                t.assuntoNome,
                t.totalQuestoes,
                `${t.percentualNaDisciplina}%`,
                `${t.concursosPresentes}/${t.totalConcursosAnalisados}`,
                t.classificacaoRecorrencia,
              ]),
          },
        ],
        sourceRefs: sampleRefs,
      };
  }
}

export function exportReportToPdf(ctx: ExportContext): void {
  const report = buildStructuredReport(ctx);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const nowStr = new Date().toLocaleString('pt-BR');

  // Cabeçalho institucional P&B
  doc.setFillColor(17, 17, 17);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text('RAIO-X CEBRASPE — INTELIGÊNCIA ESTRATÉGICA PRF', 14, 12);
  doc.setFontSize(10);
  doc.text(report.title, 14, 19);
  doc.setFontSize(8);
  doc.text(`Gerado em: ${nowStr} | Provas: ${ctx.provasSelecionadas.length} | Questões validadas: ${ctx.questoesValidadas.length}`, 14, 24);

  let y = 35;
  doc.setTextColor(20, 20, 20);
  doc.setFontSize(10);
  doc.text('Critérios Metodológicos e Base de Dados', 14, y);
  y += 5;
  doc.setFontSize(8.5);
  for (const m of report.methodology) {
    const wrapped = doc.splitTextToSize(`• ${m}`, 182);
    doc.text(wrapped, 14, y);
    y += wrapped.length * 4.2;
  }

  y += 3;
  doc.setFontSize(10);
  doc.text('Principais Conclusões Baseadas em Evidências', 14, y);
  y += 5;
  doc.setFontSize(8.5);
  for (const c of report.conclusions.slice(0, 12)) {
    const wrapped = doc.splitTextToSize(`• ${c}`, 182);
    if (y + wrapped.length * 4.2 > 275) {
      doc.addPage();
      y = 18;
    }
    doc.text(wrapped, 14, y);
    y += wrapped.length * 4.2;
  }

  for (const tbl of report.tables) {
    if (y > 240) {
      doc.addPage();
      y = 18;
    }
    y += 4;
    doc.setFontSize(10);
    doc.text(tbl.title, 14, y);
    y += 3;
    autoTable(doc, {
      startY: y,
      head: [tbl.headers],
      body: tbl.rows.map((r) => r.map((v) => String(v))),
      styles: { fontSize: 7.5, cellPadding: 2, textColor: [20, 20, 20] },
      headStyles: { fillColor: [24, 24, 24], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [245, 245, 245] },
      margin: { left: 14, right: 14 },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = ((doc as any).lastAutoTable?.finalY ?? y + 20) + 6;
  }

  // Referências às fontes originais
  if (report.sourceRefs.length > 0) {
    doc.addPage();
    doc.setFontSize(10);
    doc.text('Referências às Provas e Questões Originais (Amostra Auditável)', 14, 18);
    doc.setFontSize(7.5);
    let ry = 25;
    for (const ref of report.sourceRefs.slice(0, 45)) {
      const wrapped = doc.splitTextToSize(`• ${ref}`, 182);
      if (ry + wrapped.length * 3.8 > 282) {
        doc.addPage();
        ry = 18;
      }
      doc.text(wrapped, 14, ry);
      ry += wrapped.length * 3.8;
    }
  }

  const safeSlug = ctx.reportType.replace(/[^a-z0-9-]/gi, '_');
  doc.save(`raiox_cebraspe_${safeSlug}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportReportToExcel(ctx: ExportContext): void {
  const report = buildStructuredReport(ctx);
  const wb = XLSX.utils.book_new();

  // Aba 1: Resumo & Metodologia
  const summaryRows: (string | number)[][] = [
    ['RAIO-X CEBRASPE — INTELIGÊNCIA ESTRATÉGICA PRF'],
    ['Relatório', report.title],
    ['Data de Geração', new Date().toLocaleString('pt-BR')],
    ['Provas Selecionadas', ctx.provasSelecionadas.length],
    ['Questões Validadas na Base', ctx.questoesValidadas.length],
    [],
    ['METODOLOGIA'],
    ...report.methodology.map((m) => [m]),
    [],
    ['CONCLUSÕES BASEADAS EM EVIDÊNCIAS'],
    ...report.conclusions.map((c) => [c]),
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumo');

  // Abas de tabelas
  report.tables.forEach((tbl, idx) => {
    const aoa = [tbl.headers, ...tbl.rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const sheetName = tbl.title.replace(/[\\/?*[\]:]/g, '').slice(0, 28) || `Tabela_${idx + 1}`;
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  });

  // Aba de Fontes Originais
  const refsAoa = [
    ['Prova', 'Ano', 'Nº', 'Página', 'Disciplina', 'Gabarito', 'Enunciado Original'],
    ...ctx.questoesValidadas.map((q) => [
      q.nomeConcurso,
      q.ano,
      q.numeroLabel,
      q.paginaOrigem,
      q.disciplinaId,
      q.gabaritoDefinitivo || q.gabaritoPreliminar || 'Pendente',
      q.enunciadoOriginal,
    ]),
  ];
  const wsRefs = XLSX.utils.aoa_to_sheet(refsAoa);
  XLSX.utils.book_append_sheet(wb, wsRefs, 'Questoes_Fontes');

  const safeSlug = ctx.reportType.replace(/[^a-z0-9-]/gi, '_');
  XLSX.writeFile(wb, `raiox_cebraspe_${safeSlug}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
