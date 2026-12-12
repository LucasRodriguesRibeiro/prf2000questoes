import React from 'react';
import { Target, TrendingUp, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { RaioXStore } from '../hooks/useRaioXStore';
import { ChronologicalLineChart } from './shared/Charts';

interface PerformanceIntelViewProps {
  store: RaioXStore;
  onOpenEvidence: (title: string, subtitle: string, questoesIds: string[]) => void;
}

export const PerformanceIntelView: React.FC<PerformanceIntelViewProps> = ({
  store,
  onOpenEvidence,
}) => {
  const { studyIntel } = store;

  const statusLabel = (s: string) => {
    switch (s) {
      case 'prioridade_critica':
        return 'Prioridade Crítica';
      case 'reforco':
        return 'Precisa de Reforço';
      case 'manter_revisao':
        return 'Manter Revisões';
      case 'dominado':
        return 'Dominado';
      default:
        return 'Amostra Insuficiente';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
            Meu Desempenho × Inteligência Cebraspe
          </h2>
          <p className="text-xs text-neutral-500">
            Cruza automaticamente o que o Cebraspe mais cobra com seu desempenho real (Raio-X + Banco Principal PRF).
          </p>
        </div>

        {/* Limite mínimo configurável (Seção 12) */}
        <div className="flex items-center gap-2 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 px-3 py-2 rounded-xl">
          <span className="text-neutral-500">Mín. questões p/ confiabilidade:</span>
          <input
            type="number"
            min={3}
            max={50}
            value={store.settings.minQuestoesConfiabilidade}
            onChange={(e) =>
              store.updateSettings({ minQuestoesConfiabilidade: Math.max(3, Number(e.target.value) || 5) })
            }
            className="w-14 px-2 py-0.5 rounded border border-neutral-300 dark:border-neutral-700 bg-transparent text-center font-bold"
          />
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70">
          <div className="text-[11px] text-neutral-500">Questões Resolvidas (Total)</div>
          <div className="text-2xl font-extrabold text-neutral-900 dark:text-white mt-1">
            {studyIntel.totalResolvidasCombinadas}
          </div>
          <div className="text-[11px] text-neutral-500">
            Raio-X: {studyIntel.totalResolvidasRaioX} • Banco PRF: {studyIntel.totalResolvidasPlataformaPrincipal}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70">
          <div className="text-[11px] text-neutral-500">Taxa de Acerto Geral</div>
          <div className="text-2xl font-extrabold text-neutral-900 dark:text-white mt-1">
            {studyIntel.taxaAcertoGeralPct}%
          </div>
          <div className="text-[11px] text-neutral-500">média ponderada real</div>
        </div>
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70">
          <div className="text-[11px] text-neutral-500 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Assuntos Dominados
          </div>
          <div className="text-2xl font-extrabold text-neutral-900 dark:text-white mt-1">
            {studyIntel.assuntosDominados.length}
          </div>
          <div className="text-[11px] text-neutral-500">
            ≥ 85% com mín. {studyIntel.minQuestoesConfiabilidade} questões
          </div>
        </div>
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70">
          <div className="text-[11px] text-neutral-500 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" /> Precisam de Reforço
          </div>
          <div className="text-2xl font-extrabold text-neutral-900 dark:text-white mt-1">
            {studyIntel.assuntosReforco.length}
          </div>
          {studyIntel.questoesErradasRaioXIds.length > 0 && (
            <button
              onClick={() =>
                onOpenEvidence(
                  'Questões Erradas no Raio-X',
                  `${studyIntel.questoesErradasRaioXIds.length} questões para revisão direcionada`,
                  studyIntel.questoesErradasRaioXIds
                )
              }
              className="text-[11px] font-semibold underline mt-1"
            >
              Auditar {studyIntel.questoesErradasRaioXIds.length} erro(s)
            </button>
          )}
        </div>
      </div>

      {/* Evolução Semanal & Mensal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4" /> Evolução Semanal (% de Acerto)
          </h3>
          <ChronologicalLineChart
            points={studyIntel.evolucaoSemanal.map((w) => ({ label: w.semana, value: w.taxaPct }))}
            unit="%"
          />
        </div>
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4" /> Evolução Mensal (% de Acerto)
          </h3>
          <ChronologicalLineChart
            points={studyIntel.evolucaoMensal.map((m) => ({ label: m.mes, value: m.taxaPct }))}
            unit="%"
          />
        </div>
      </div>

      {/* Matriz Estratégica por Disciplina */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
        <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 mb-3">
          <Target className="w-4 h-4" /> Cruzamento: Peso Histórico Cebraspe × Seu Desempenho
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                <th className="py-2 pr-3 font-semibold">Disciplina</th>
                <th className="py-2 px-2 text-right font-semibold">% Banca</th>
                <th className="py-2 px-2 text-right font-semibold">Resolvidas</th>
                <th className="py-2 px-2 text-right font-semibold">% Acerto</th>
                <th className="py-2 px-3 font-semibold">Classificação</th>
                <th className="py-2 pl-2 font-semibold">Recomendação Individualizada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {studyIntel.porDisciplina.map((d) => (
                <tr key={d.disciplinaId} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40">
                  <td className="py-2.5 pr-3 font-semibold text-neutral-900 dark:text-white">{d.disciplinaNome}</td>
                  <td className="py-2.5 px-2 text-right tabular-nums">{d.incidenciaHistoricaPct}%</td>
                  <td className="py-2.5 px-2 text-right tabular-nums">{d.questoesResolvidas}</td>
                  <td className="py-2.5 px-2 text-right font-bold tabular-nums">
                    {d.questoesResolvidas > 0 ? `${d.taxaAcertoPct}%` : '—'}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-[10px] font-semibold whitespace-nowrap">
                      {statusLabel(d.statusEstrategico)}
                    </span>
                  </td>
                  <td className="py-2.5 pl-2 text-[11px] text-neutral-600 dark:text-neutral-400">{d.recomendacao}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
