import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Eye, Search } from 'lucide-react';
import type { RaioXStore } from '../hooks/useRaioXStore';
import { RaioXEmptyState } from './shared/EmptyState';

interface TopicsRankingViewProps {
  store: RaioXStore;
  onOpenEvidence: (title: string, subtitle: string, questoesIds: string[]) => void;
  onGoToUpload: () => void;
}

export const TopicsRankingView: React.FC<TopicsRankingViewProps> = ({
  store,
  onOpenEvidence,
  onGoToUpload,
}) => {
  const [discFilter, setDiscFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (store.provas.length === 0) {
    return (
      <RaioXEmptyState
        onGoToUpload={onGoToUpload}
        onImportOfficial5={store.importOfficialPrf5Exams}
        importing={store.processing.active}
      />
    );
  }

  const rows = store.topicStats.filter((t) => {
    if (discFilter !== 'all' && t.disciplinaId !== discFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!t.assuntoNome.toLowerCase().includes(q) && !t.disciplinaNome.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
          Ranking Geral de Assuntos e Subassuntos
        </h2>
        <p className="text-xs text-neutral-500">
          Base: {store.overview.totalQuestoesValidadas} questões validadas em {store.overview.totalConcursos} concurso(s). Métricas separadas: % de questões vs. % de concursos em que o assunto apareceu.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5 text-xs">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-neutral-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar assunto ou disciplina..."
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
          />
        </div>
        <select
          value={discFilter}
          onChange={(e) => setDiscFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
        >
          <option value="all">Todas as Disciplinas</option>
          {store.disciplinas.map((d) => (
            <option key={d.id} value={d.id}>{d.nome}</option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/60 text-neutral-500">
                <th className="py-3 px-4 font-semibold">#</th>
                <th className="py-3 px-3 font-semibold">Assunto / Disciplina</th>
                <th className="py-3 px-2 text-right font-semibold">Freq. Abs.</th>
                <th className="py-3 px-2 text-right font-semibold">% Matéria</th>
                <th className="py-3 px-2 text-right font-semibold">% Geral</th>
                <th className="py-3 px-2 text-right font-semibold">Recorrência</th>
                <th className="py-3 px-2 text-right font-semibold">Méd/Prova</th>
                <th className="py-3 px-3 font-semibold">Classificação</th>
                <th className="py-3 px-4 text-right font-semibold">Fonte</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {rows.map((t, idx) => {
                const isOpen = expandedId === t.assuntoId;
                return (
                  <React.Fragment key={t.assuntoId}>
                    <tr className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40">
                      <td className="py-2.5 px-4 text-neutral-400 font-semibold">{idx + 1}</td>
                      <td className="py-2.5 px-3">
                        <button
                          onClick={() => setExpandedId(isOpen ? null : t.assuntoId)}
                          className="flex items-start gap-1.5 text-left"
                        >
                          {isOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          )}
                          <div>
                            <div className="font-semibold text-neutral-900 dark:text-white">{t.assuntoNome}</div>
                            <div className="text-[11px] text-neutral-500">{t.disciplinaNome}</div>
                          </div>
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold tabular-nums">{t.totalQuestoes}</td>
                      <td className="py-2.5 px-2 text-right tabular-nums">{t.percentualNaDisciplina}%</td>
                      <td className="py-2.5 px-2 text-right tabular-nums">{t.percentualGeral}%</td>
                      <td className="py-2.5 px-2 text-right tabular-nums">
                        {t.concursosPresentes}/{t.totalConcursosAnalisados} ({t.recorrenciaPercentual}%)
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums">{t.mediaPorConcurso}</td>
                      <td className="py-2.5 px-3 text-[11px] text-neutral-600 dark:text-neutral-300">
                        {t.classificacaoRecorrencia}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {t.totalQuestoes > 0 && (
                          <button
                            onClick={() =>
                              onOpenEvidence(
                                t.assuntoNome,
                                `${t.disciplinaNome} • ${t.totalQuestoes} q. em ${t.concursosPresentes}/${t.totalConcursosAnalisados} concursos`,
                                t.questoesIds
                              )
                            }
                            className="inline-flex items-center gap-1 font-semibold text-neutral-900 dark:text-white hover:underline"
                          >
                            <Eye className="w-3.5 h-3.5" /> Ver
                          </button>
                        )}
                      </td>
                    </tr>
                    {isOpen &&
                      t.subassuntos.map((sub) => (
                        <tr key={sub.subassuntoId} className="bg-neutral-50/70 dark:bg-neutral-950/60 text-[11px]">
                          <td />
                          <td className="py-2 px-3 pl-8 text-neutral-700 dark:text-neutral-300">
                            ↳ {sub.subassuntoNome}
                          </td>
                          <td className="py-2 px-2 text-right font-semibold">{sub.totalQuestoes}</td>
                          <td className="py-2 px-2 text-right">{sub.percentualNoAssunto}% ass.</td>
                          <td />
                          <td className="py-2 px-2 text-right">{sub.concursosPresentes} prova(s)</td>
                          <td colSpan={2} />
                          <td className="py-2 px-4 text-right">
                            {sub.totalQuestoes > 0 && (
                              <button
                                onClick={() =>
                                  onOpenEvidence(
                                    sub.subassuntoNome,
                                    `${t.assuntoNome} • ${sub.totalQuestoes} questões`,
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
    </div>
  );
};
