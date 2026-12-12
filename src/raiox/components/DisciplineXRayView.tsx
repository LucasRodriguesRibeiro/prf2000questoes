import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Eye, Sparkles } from 'lucide-react';
import { computeDisciplineXRay } from '../engine/statsEngine';
import { generateGroundedAiAnalysis, type AiAnalysisResponse } from '../engine/aiService';
import type { RaioXStore } from '../hooks/useRaioXStore';
import { ChronologicalLineChart, HorizontalBarChart } from './shared/Charts';
import { RaioXEmptyState } from './shared/EmptyState';

interface DisciplineXRayViewProps {
  store: RaioXStore;
  initialDisciplinaId?: string;
  onOpenEvidence: (title: string, subtitle: string, questoesIds: string[]) => void;
  onGoToUpload: () => void;
}

export const DisciplineXRayView: React.FC<DisciplineXRayViewProps> = ({
  store,
  initialDisciplinaId,
  onOpenEvidence,
  onGoToUpload,
}) => {
  const defaultDiscId =
    initialDisciplinaId ||
    store.disciplineStats.find((d) => d.totalQuestoes > 0)?.disciplinaId ||
    store.disciplinas[0]?.id ||
    'legislacao-de-transito';

  const [selectedDiscId, setSelectedDiscId] = useState(defaultDiscId);
  const [expandedAssuntoId, setExpandedAssuntoId] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiAnalysisResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const report = useMemo(
    () =>
      computeDisciplineXRay({
        disciplinaId: selectedDiscId,
        provas: store.provas,
        questoes: store.questoes,
        disciplinas: store.disciplinas,
        assuntos: store.assuntos,
        subassuntos: store.subassuntos,
        selectedProvaIds: store.selectedProvaIds.length > 0 ? store.selectedProvaIds : undefined,
      }),
    [selectedDiscId, store.provas, store.questoes, store.disciplinas, store.assuntos, store.subassuntos, store.selectedProvaIds]
  );

  if (store.provas.length === 0) {
    return (
      <RaioXEmptyState
        onGoToUpload={onGoToUpload}
        onImportOfficial5={store.importOfficialPrf5Exams}
        importing={store.processing.active}
      />
    );
  }

  const runAiInterpretation = async () => {
    if (!report) return;
    setAiLoading(true);
    setAiError(null);
    const amostra = store.validatedQuestions.filter((q) => q.disciplinaId === report.disciplina.id);
    const res = await generateGroundedAiAnalysis({
      settings: store.settings,
      escopo: 'disciplina',
      tituloContexto: `Raio-X Individual de ${report.disciplina.nome} (${report.totalQuestoes} questões em ${report.totalConcursosAnalisados} concursos)`,
      fatosDeterminísticos: [
        ...report.relatorioTextual.fatosEstatisticos,
        ...report.relatorioTextual.padroesObservados,
        ...report.relatorioTextual.mudancasHistoricas,
      ],
      amostraQuestoes: amostra,
    });
    setAiLoading(false);
    if (res.ok && res.data) setAiResult(res.data);
    else setAiError(res.error || 'Não foi possível gerar interpretação assistida.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
            Raio-X Individual por Disciplina
          </h2>
          <p className="text-xs text-neutral-500">
            Investigação histórica detalhada de assuntos, subassuntos, recorrência e profundidade de cobrança.
          </p>
        </div>
        <select
          value={selectedDiscId}
          onChange={(e) => {
            setSelectedDiscId(e.target.value);
            setAiResult(null);
            setAiError(null);
          }}
          className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold text-neutral-900 dark:text-white"
        >
          {store.disciplinas.map((d) => {
            const st = store.disciplineStats.find((x) => x.disciplinaId === d.id);
            return (
              <option key={d.id} value={d.id}>
                {d.nome} ({st?.totalQuestoes ?? 0} q.)
              </option>
            );
          })}
        </select>
      </div>

      {report && (
        <>
          {/* KPIs da disciplina */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70">
              <div className="text-[11px] text-neutral-500">Questões na amostra</div>
              <div className="text-2xl font-extrabold text-neutral-900 dark:text-white">{report.totalQuestoes}</div>
              <div className="text-[11px] text-neutral-500">{report.percentualGeral}% do total geral</div>
            </div>
            <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70">
              <div className="text-[11px] text-neutral-500">Presença histórica</div>
              <div className="text-2xl font-extrabold text-neutral-900 dark:text-white">
                {report.concursosPresentes}/{report.totalConcursosAnalisados}
              </div>
              <div className="text-[11px] text-neutral-500">concursos analisados</div>
            </div>
            <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70">
              <div className="text-[11px] text-neutral-500">Média por concurso</div>
              <div className="text-2xl font-extrabold text-neutral-900 dark:text-white">{report.mediaPorConcurso}</div>
              <div className="text-[11px] text-neutral-500">{report.disciplina.bloco}</div>
            </div>
            <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 flex flex-col justify-between">
              <div className="text-[11px] text-neutral-500">Auditoria direta</div>
              <button
                onClick={() =>
                  onOpenEvidence(
                    report.disciplina.nome,
                    `${report.totalQuestoes} questões validadas em ${report.concursosPresentes}/${report.totalConcursosAnalisados} concursos`,
                    report.questoesIds
                  )
                }
                className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-900 dark:text-white hover:underline mt-2"
              >
                <Eye className="w-3.5 h-3.5" /> Ver todas as {report.totalQuestoes} questões
              </button>
            </div>
          </div>

          {/* Ranking de Assuntos com Subassuntos expansíveis (Seções 6.1 e 6.2) */}
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-3">
              Ranking de Assuntos e Subassuntos — {report.disciplina.nome}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                    <th className="py-2 pr-3 font-semibold">Assunto (clique para expandir subassuntos)</th>
                    <th className="py-2 px-2 text-right font-semibold">Questões</th>
                    <th className="py-2 px-2 text-right font-semibold">% Matéria</th>
                    <th className="py-2 px-2 text-right font-semibold">Concursos</th>
                    <th className="py-2 px-2 font-semibold">Recorrência</th>
                    <th className="py-2 pl-2 text-right font-semibold">Evidências</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {report.rankingAssuntos.map((ass) => {
                    const isOpen = expandedAssuntoId === ass.assuntoId;
                    return (
                      <React.Fragment key={ass.assuntoId}>
                        <tr className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40">
                          <td className="py-2.5 pr-3">
                            <button
                              onClick={() => setExpandedAssuntoId(isOpen ? null : ass.assuntoId)}
                              className="inline-flex items-center gap-1.5 font-semibold text-neutral-900 dark:text-white text-left"
                            >
                              {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                              {ass.assuntoNome}
                            </button>
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold tabular-nums">{ass.totalQuestoes}</td>
                          <td className="py-2.5 px-2 text-right tabular-nums">{ass.percentualNaDisciplina}%</td>
                          <td className="py-2.5 px-2 text-right tabular-nums">
                            {ass.concursosPresentes}/{ass.totalConcursosAnalisados} ({ass.recorrenciaPercentual}%)
                          </td>
                          <td className="py-2.5 px-2 text-[11px] text-neutral-600 dark:text-neutral-400">
                            {ass.classificacaoRecorrencia}
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            {ass.totalQuestoes > 0 && (
                              <button
                                onClick={() =>
                                  onOpenEvidence(
                                    ass.assuntoNome,
                                    `${report.disciplina.nome} • ${ass.totalQuestoes} questões`,
                                    ass.questoesIds
                                  )
                                }
                                className="text-neutral-900 dark:text-white font-semibold hover:underline"
                              >
                                Ver ({ass.totalQuestoes})
                              </button>
                            )}
                          </td>
                        </tr>
                        {isOpen &&
                          ass.subassuntos.map((sub) => (
                            <tr
                              key={sub.subassuntoId}
                              className="bg-neutral-50/80 dark:bg-neutral-950/50 text-[11px]"
                            >
                              <td className="py-2 pl-8 pr-3 text-neutral-700 dark:text-neutral-300">
                                ↳ {sub.subassuntoNome}
                              </td>
                              <td className="py-2 px-2 text-right font-semibold">{sub.totalQuestoes}</td>
                              <td className="py-2 px-2 text-right">{sub.percentualNoAssunto}% do assunto</td>
                              <td className="py-2 px-2 text-right">{sub.concursosPresentes} prova(s)</td>
                              <td className="py-2 px-2" />
                              <td className="py-2 pl-2 text-right">
                                {sub.totalQuestoes > 0 && (
                                  <button
                                    onClick={() =>
                                      onOpenEvidence(
                                        sub.subassuntoNome,
                                        `${ass.assuntoNome} • ${sub.totalQuestoes} questões`,
                                        sub.questoesIds
                                      )
                                    }
                                    className="font-semibold hover:underline"
                                  >
                                    Ver ({sub.totalQuestoes})
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Evolução Anual + Profundidade (9 tipos) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-3">
                Evolução Histórica de {report.disciplina.nome}
              </h3>
              <ChronologicalLineChart
                points={report.evolucaoAnual.map((x) => ({
                  label: String(x.ano),
                  value: x.quantidade,
                }))}
              />
            </div>

            <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-3">
                Profundidade da Cobrança (9 Dimensões)
              </h3>
              <HorizontalBarChart
                items={report.profundidadeDistribuicao.map((p) => ({
                  id: p.tipo,
                  label: p.label,
                  value: p.quantidade,
                  pct: p.percentual,
                }))}
                onSelect={(tipo) => {
                  const found = report.profundidadeDistribuicao.find((p) => p.tipo === tipo);
                  if (found) {
                    onOpenEvidence(
                      `${report.disciplina.nome} — ${found.label}`,
                      `${found.quantidade} questões (${found.percentual}%)`,
                      found.questoesIds
                    );
                  }
                }}
              />
            </div>
          </div>

          {/* Relatório Individual Baseado em Evidências (Seção 6.5) */}
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                Relatório Individual da Disciplina (Fatos vs. Recomendações)
              </h3>
              <button
                onClick={runAiInterpretation}
                disabled={aiLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {aiLoading ? 'Consultando IA...' : 'Interpretação Assistida por IA (Opcional)'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                <div className="font-bold uppercase text-[10px] tracking-wider text-neutral-500">
                  Fatos Estatísticos Verificáveis
                </div>
                <ul className="list-disc pl-4 space-y-1 text-neutral-800 dark:text-neutral-200">
                  {report.relatorioTextual.fatosEstatisticos.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
              <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                <div className="font-bold uppercase text-[10px] tracking-wider text-neutral-500">
                  Padrões Observados & Mudanças Históricas
                </div>
                <ul className="list-disc pl-4 space-y-1 text-neutral-800 dark:text-neutral-200">
                  {[...report.relatorioTextual.padroesObservados, ...report.relatorioTextual.mudancasHistoricas].map(
                    (s, i) => <li key={i}>{s}</li>
                  )}
                </ul>
              </div>
              <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                <div className="font-bold uppercase text-[10px] tracking-wider text-neutral-500">
                  Conteúdos Menos Explorados
                </div>
                <ul className="list-disc pl-4 space-y-1 text-neutral-800 dark:text-neutral-200">
                  {report.relatorioTextual.conteudosMenosExplorados.length > 0 ? (
                    report.relatorioTextual.conteudosMenosExplorados.map((s, i) => <li key={i}>{s}</li>)
                  ) : (
                    <li>Todos os assuntos mapeados desta disciplina já apareceram em mais de um concurso.</li>
                  )}
                </ul>
              </div>
              <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                <div className="font-bold uppercase text-[10px] tracking-wider text-neutral-500">
                  Recomendações Estratégicas de Estudo
                </div>
                <ul className="list-disc pl-4 space-y-1 text-neutral-800 dark:text-neutral-200">
                  {report.relatorioTextual.recomendacoesEstudo.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
            </div>

            {aiError && (
              <div className="p-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
                {aiError}
              </div>
            )}

            {aiResult && (
              <div className="p-4 rounded-xl border border-neutral-900 dark:border-white space-y-2 text-xs">
                <div className="font-bold uppercase text-[10px] tracking-wider">
                  Camada de Interpretação da IA (Baseada nas Evidências Reais)
                </div>
                {aiResult.interpretacaoIA.length > 0 && (
                  <div>
                    <strong>Interpretação:</strong>
                    <ul className="list-disc pl-4 mt-1 space-y-0.5">
                      {aiResult.interpretacaoIA.map((x, i) => <li key={i}>{x}</li>)}
                    </ul>
                  </div>
                )}
                {aiResult.hipoteses.length > 0 && (
                  <div>
                    <strong>Hipóteses (não garantias):</strong>
                    <ul className="list-disc pl-4 mt-1 space-y-0.5">
                      {aiResult.hipoteses.map((x, i) => <li key={i}>{x}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
