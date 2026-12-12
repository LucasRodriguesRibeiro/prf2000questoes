import React from 'react';
import { Gauge, UserCheck } from 'lucide-react';
import type { RaioXStore } from '../hooks/useRaioXStore';
import { DIFICULDADE_LABELS } from '../types';
import { HorizontalBarChart } from './shared/Charts';
import { RaioXEmptyState } from './shared/EmptyState';

interface DifficultyViewProps {
  store: RaioXStore;
  onOpenEvidence: (title: string, subtitle: string, questoesIds: string[]) => void;
  onGoToUpload: () => void;
}

export const DifficultyView: React.FC<DifficultyViewProps> = ({
  store,
  onOpenEvidence,
  onGoToUpload,
}) => {
  const { difficulty } = store;

  if (store.provas.length === 0) {
    return (
      <RaioXEmptyState
        onGoToUpload={onGoToUpload}
        onImportOfficial5={store.importOfficialPrf5Exams}
        importing={store.processing.active}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
          Análise de Dificuldade (Conteúdo vs. Desempenho)
        </h2>
        <p className="text-xs text-neutral-500">
          As duas métricas são mantidas estritamente separadas: complexidade estimada pelo conteúdo/profundidade ≠ taxa real de acertos.
        </p>
      </div>

      {/* Dois painéis estritamente separados (Seção 8) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Bloco A: Dificuldade Estimada pela Análise do Conteúdo */}
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-neutral-900 dark:bg-white text-white dark:text-neutral-950">
                <Gauge className="w-3 h-3" /> Métrica 1 — Conteúdo
              </div>
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white mt-2">
                Dificuldade Estimada pela Análise do Conteúdo
              </h3>
              <p className="text-[11px] text-neutral-500">
                Baseada em profundidade, exceções, jurisprudência, interdisciplinaridade e dispositivos legais ({difficulty.revisadasManualmenteCount} calibradas manualmente).
              </p>
            </div>
          </div>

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
                `Dificuldade Estimada: ${DIFICULDADE_LABELS[lvl as 'facil' | 'media' | 'dificil']}`,
                `${bucket.count} questões (${bucket.pct}%)`,
                bucket.questoesIds
              );
            }}
          />
        </div>

        {/* Bloco B: Dificuldade Observada pelo Desempenho Real */}
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5 space-y-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border border-neutral-400 dark:border-neutral-600 text-neutral-800 dark:text-neutral-200">
              <UserCheck className="w-3 h-3" /> Métrica 2 — Desempenho
            </div>
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white mt-2">
              Dificuldade Observada pelo Desempenho Real
            </h3>
            <p className="text-[11px] text-neutral-500">
              Calculada exclusivamente a partir das suas resoluções registradas ({difficulty.observadaPeloDesempenho.totalResolucoes} resoluções em {difficulty.observadaPeloDesempenho.questoesUnicasResolvidas} questões; mínimo confiável: {difficulty.observadaPeloDesempenho.minAmostraExigida}).
            </p>
          </div>

          {difficulty.observadaPeloDesempenho.totalResolucoes === 0 ? (
            <div className="p-6 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 text-xs text-neutral-500 text-center">
              Ainda não há resoluções com gabarito registradas no Raio-X. Resolva questões no Banco de Questões ou Simulados Estratégicos para popular a dificuldade observada.
            </div>
          ) : (
            <HorizontalBarChart
              items={(['facil', 'media', 'dificil'] as const).map((lvl) => ({
                id: lvl,
                label: `${DIFICULDADE_LABELS[lvl]} (Desempenho)`,
                value: difficulty.observadaPeloDesempenho.distribuicao[lvl].count,
                pct: difficulty.observadaPeloDesempenho.distribuicao[lvl].pct,
              }))}
              onSelect={(lvl) => {
                const bucket = difficulty.observadaPeloDesempenho.distribuicao[lvl as 'facil' | 'media' | 'dificil'];
                onOpenEvidence(
                  `Dificuldade Observada: ${DIFICULDADE_LABELS[lvl as 'facil' | 'media' | 'dificil']}`,
                  `${bucket.count} questões resolvidas`,
                  bucket.questoesIds
                );
              }}
            />
          )}
        </div>
      </div>

      {/* Tabela Estimada por Disciplina */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
        <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-3">
          Distribuição de Dificuldade Estimada por Disciplina
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                <th className="py-2 pr-3 font-semibold">Disciplina</th>
                <th className="py-2 px-2 text-right font-semibold">Fácil</th>
                <th className="py-2 px-2 text-right font-semibold">Média</th>
                <th className="py-2 px-2 text-right font-semibold">Difícil</th>
                <th className="py-2 pl-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {difficulty.estimadaPorDisciplina.map((row) => (
                <tr key={row.disciplinaId}>
                  <td className="py-2 pr-3 font-medium text-neutral-900 dark:text-white">{row.disciplinaNome}</td>
                  <td className="py-2 px-2 text-right tabular-nums">{row.facil}</td>
                  <td className="py-2 px-2 text-right tabular-nums">{row.media}</td>
                  <td className="py-2 px-2 text-right font-bold tabular-nums">{row.dificil}</td>
                  <td className="py-2 pl-2 text-right font-semibold tabular-nums">{row.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
