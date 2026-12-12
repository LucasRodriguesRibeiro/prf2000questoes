import React from 'react';
import {
  Eye,
  AlertTriangle,
  Sparkles,
  TrendingUp,
  Scale,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import type { RaioXStore } from '../hooks/useRaioXStore';
import { DIFICULDADE_LABELS } from '../types';
import { ChronologicalLineChart, HorizontalBarChart } from './shared/Charts';
import { RaioXEmptyState } from './shared/EmptyState';

interface OverviewDashboardProps {
  store: RaioXStore;
  onOpenEvidence: (title: string, subtitle: string, questoesIds: string[]) => void;
  onNavigate: (section: 'provas-documentos' | 'analise-disciplina' | 'banco-questoes', disciplinaId?: string) => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  store,
  onOpenEvidence,
  onNavigate,
}) => {
  const { overview, disciplineStats, topicStats, examComparison, insights, difficulty, activeProvas } = store;

  if (store.provas.length === 0) {
    return (
      <RaioXEmptyState
        onGoToUpload={() => onNavigate('provas-documentos')}
        onImportOfficial5={store.importOfficialPrf5Exams}
        importing={store.processing.active}
      />
    );
  }

  const kpis = [
    { label: 'Concursos analisados', value: overview.totalConcursos, sub: `${overview.totalProvas} prova(s)` },
    { label: 'Questões extraídas', value: overview.totalQuestoesExtraidas, sub: `${overview.totalQuestoesExcluidasIncompletas} bloqueadas` },
    { label: 'Questões validadas', value: overview.totalQuestoesValidadas, sub: `${overview.percentualValidadas}% íntegras` },
    { label: 'Classificadas (3 níveis)', value: overview.totalQuestoesClassificadas, sub: `${overview.totalDisciplinasIdentificadas} disciplinas` },
    { label: 'Assuntos mapeados', value: overview.totalAssuntosMapeados, sub: 'Taxonomia oficial PRF' },
    { label: 'Cobertura do edital', value: `${overview.coberturaEditalPct}%`, sub: store.activeEdital ? `${store.editalCross.length} itens` : 'Carregar edital' },
  ];

  const examTotalsTimeline = [...activeProvas]
    .sort((a, b) => a.ano - b.ano)
    .map((p) => ({
      label: String(p.ano),
      value: store.validatedQuestions.filter((q) => q.provaId === p.id).length,
      secondaryLabel: p.nomeConcurso,
    }));

  return (
    <div className="space-y-6">
      {/* Cabeçalho e denominador explícito */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
            Visão Geral — Inteligência Estratégica Cebraspe
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Denominador ativo: {overview.totalQuestoesValidadas} questões oficiais validadas em {overview.totalConcursos} concurso(s) ({activeProvas.map((p) => p.nomeConcurso).join(', ')}).
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70"
          >
            <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              {k.label}
            </div>
            <div className="text-2xl font-extrabold text-neutral-900 dark:text-white mt-1 tabular-nums">
              {k.value}
            </div>
            <div className="text-[11px] text-neutral-500 mt-0.5 truncate">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* O QUE VOCÊ PRECISA SABER SOBRE A BANCA */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-4 h-4 text-neutral-900 dark:text-white" />
          <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-900 dark:text-white">
            O que você precisa saber sobre a banca
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {insights.map((ins) => (
            <div
              key={ins.id}
              className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/60 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-neutral-900 dark:bg-white text-white dark:text-neutral-950">
                    {ins.categoria === 'fato_estatistico'
                      ? 'Fato Estatístico'
                      : ins.categoria === 'padrao_observado'
                        ? 'Padrão Observado'
                        : ins.categoria === 'alerta'
                          ? 'Alerta Normativo'
                          : 'Ação Recomendada'}
                  </span>
                  <span className="text-[10px] text-neutral-500">{ins.denominador}</span>
                </div>
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white mt-1.5">
                  {ins.titulo}
                </h4>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed">
                  {ins.descricao}
                </p>
              </div>
              <div className="flex justify-end">
                <button
                  onClick={() => onOpenEvidence(ins.titulo, ins.denominador, ins.questoesIds)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-white hover:underline"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Auditar {ins.questoesIds.length} questão(ões) fonte
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Gráficos principais: Ranking Disciplinas + Ranking Assuntos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                Ranking das Disciplinas (Participação Real)
              </h3>
              <p className="text-[11px] text-neutral-500">
                Clique em uma disciplina para abrir o Raio-X individual
              </p>
            </div>
            <Layers className="w-4 h-4 text-neutral-400" />
          </div>
          <HorizontalBarChart
            items={disciplineStats
              .filter((d) => d.totalQuestoes > 0)
              .map((d) => ({
                id: d.disciplinaId,
                label: d.disciplinaNome,
                value: d.totalQuestoes,
                pct: d.percentualParticipacao,
                sublabel: `méd ${d.mediaPorConcurso}/prova`,
              }))}
            maxItems={13}
            onSelect={(discId) => onNavigate('analise-disciplina', discId)}
          />
        </div>

        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                Top 10 Assuntos Mais Cobrados
              </h3>
              <p className="text-[11px] text-neutral-500">
                Clique em qualquer barra para inspecionar as questões originais
              </p>
            </div>
            <TrendingUp className="w-4 h-4 text-neutral-400" />
          </div>
          <HorizontalBarChart
            items={topicStats
              .filter((t) => t.totalQuestoes > 0)
              .slice(0, 10)
              .map((t) => ({
                id: t.assuntoId,
                label: `${t.assuntoNome} (${t.disciplinaNome})`,
                value: t.totalQuestoes,
                pct: t.percentualGeral,
                sublabel: `${t.concursosPresentes}/${t.totalConcursosAnalisados} provas`,
              }))}
            maxItems={10}
            onSelect={(assId) => {
              const t = topicStats.find((x) => x.assuntoId === assId);
              if (t) {
                onOpenEvidence(
                  t.assuntoNome,
                  `${t.disciplinaNome} • ${t.totalQuestoes} questões em ${t.concursosPresentes}/${t.totalConcursosAnalisados} concursos`,
                  t.questoesIds
                );
              }
            }}
          />
        </div>
      </div>

      {/* Evolução histórica + Dificuldade estimada + Distribuição de gabaritos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-1">
            Volume de Questões por Edição
          </h3>
          <p className="text-[11px] text-neutral-500 mb-3">
            Série cronológica ({examTotalsTimeline.length} concurso(s) selecionado(s))
          </p>
          <ChronologicalLineChart points={examTotalsTimeline} unit="q." />
        </div>

        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-1">
            Dificuldade Estimada (Conteúdo)
          </h3>
          <p className="text-[11px] text-neutral-500 mb-4">
            Separada da dificuldade observada pelo desempenho
          </p>
          <HorizontalBarChart
            items={(['facil', 'media', 'dificil'] as const).map((lvl) => ({
              id: lvl,
              label: DIFICULDADE_LABELS[lvl],
              value: difficulty.estimadaPeloConteudo[lvl].count,
              pct: difficulty.estimadaPeloConteudo[lvl].pct,
            }))}
            onSelect={(lvl) => {
              const bucket = difficulty.estimadaPeloConteudo[lvl as 'facil' | 'media' | 'dificil'];
              onOpenEvidence(
                `Questões estimadas como ${DIFICULDADE_LABELS[lvl as 'facil' | 'media' | 'dificil']}`,
                `${bucket.count} questões (${bucket.pct}%)`,
                bucket.questoesIds
              );
            }}
          />
        </div>

        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-1">
            Situação dos Gabaritos na Base
          </h3>
          <p className="text-[11px] text-neutral-500 mb-4">
            Transparência sobre itens com e sem gabarito associado
          </p>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-neutral-100 dark:border-neutral-800">
              <span className="text-neutral-600 dark:text-neutral-400">Gabarito CERTO</span>
              <span className="font-bold text-neutral-900 dark:text-white">{overview.distribuicaoGabarito.certo}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-neutral-100 dark:border-neutral-800">
              <span className="text-neutral-600 dark:text-neutral-400">Gabarito ERRADO</span>
              <span className="font-bold text-neutral-900 dark:text-white">{overview.distribuicaoGabarito.errado}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-neutral-100 dark:border-neutral-800">
              <span className="text-neutral-600 dark:text-neutral-400">Múltipla Escolha (A–E)</span>
              <span className="font-bold text-neutral-900 dark:text-white">{overview.distribuicaoGabarito.multiplaEscolha}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-neutral-100 dark:border-neutral-800">
              <span className="text-neutral-600 dark:text-neutral-400">Anuladas</span>
              <span className="font-bold text-neutral-900 dark:text-white">{overview.distribuicaoGabarito.anulada}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-neutral-600 dark:text-neutral-400 flex items-center gap-1">
                {overview.distribuicaoGabarito.pendente > 0 ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-neutral-900 dark:text-white" />
                )}
                Pendente de gabarito
              </span>
              <span className="font-bold text-neutral-900 dark:text-white">{overview.distribuicaoGabarito.pendente}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Comparação entre Concursos (Seção 5.2) */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
              <Scale className="w-4 h-4" />
              Comparação Histórica entre Concursos ({examComparison.provasOrdenadas.map((p) => p.ano).join(' × ')})
            </h3>
            <p className="text-[11px] text-neutral-500">
              Quantidade e participação % por disciplina em cada edição (sem duplicar interdisciplinares).
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                <th className="py-2 pr-3 font-semibold">Disciplina</th>
                {examComparison.provasOrdenadas.map((p) => (
                  <th key={p.id} className="py-2 px-2 font-semibold text-right whitespace-nowrap">
                    {p.nomeConcurso}
                  </th>
                ))}
                <th className="py-2 pl-3 font-semibold text-right">Variação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/70">
              {examComparison.linhasPorDisciplina
                .filter((row) => Object.values(row.contagens).some((c) => c.quantidade > 0))
                .map((row) => (
                  <tr key={row.disciplinaId} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40">
                    <td className="py-2.5 pr-3 font-medium text-neutral-900 dark:text-neutral-100">
                      {row.disciplinaNome}
                    </td>
                    {examComparison.provasOrdenadas.map((p) => {
                      const cell = row.contagens[p.id];
                      return (
                        <td key={p.id} className="py-2.5 px-2 text-right tabular-nums text-neutral-700 dark:text-neutral-300">
                          {cell ? `${cell.quantidade} (${cell.percentual}%)` : '0 (0%)'}
                        </td>
                      );
                    })}
                    <td className="py-2.5 pl-3 text-right text-[11px] font-semibold text-neutral-800 dark:text-neutral-200">
                      {row.tendenciaRotulo}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
