import React, { useState } from 'react';
import { Scale, AlertTriangle, Eye, Search } from 'lucide-react';
import type { RaioXStore } from '../hooks/useRaioXStore';
import { RaioXEmptyState } from './shared/EmptyState';

interface LegislationViewProps {
  store: RaioXStore;
  onOpenEvidence: (title: string, subtitle: string, questoesIds: string[]) => void;
  onGoToUpload: () => void;
}

export const LegislationView: React.FC<LegislationViewProps> = ({
  store,
  onOpenEvidence,
  onGoToUpload,
}) => {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'dispositivos' | 'desatualizadas'>('dispositivos');
  const { legislation } = store;

  if (store.provas.length === 0) {
    return (
      <RaioXEmptyState
        onGoToUpload={onGoToUpload}
        onImportOfficial5={store.importOfficialPrf5Exams}
        importing={store.processing.active}
      />
    );
  }

  const filteredDevices = legislation.tabelaDispositivos.filter((d) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return d.legislacao.toLowerCase().includes(q) || d.dispositivo.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
          Legislação, Jurisprudência e Controle de Vigência
        </h2>
        <p className="text-xs text-neutral-500">
          Apenas dispositivos, leis, resoluções e súmulas efetivamente citados nas provas analisadas (zero artigos inventados).
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70">
          <div className="text-[11px] text-neutral-500">Dispositivos / Normas identificados</div>
          <div className="text-2xl font-extrabold text-neutral-900 dark:text-white mt-1">
            {legislation.totalDispositivosUnicos}
          </div>
          <div className="text-[11px] text-neutral-500">
            em {legislation.totalQuestoesComReferenciaLegal} questão(ões)
          </div>
        </div>
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70">
          <div className="text-[11px] text-neutral-500">Questões com foco jurisprudencial</div>
          <div className="text-2xl font-extrabold text-neutral-900 dark:text-white mt-1">
            {legislation.temasJurisprudenciaIds.length}
          </div>
          {legislation.temasJurisprudenciaIds.length > 0 && (
            <button
              onClick={() =>
                onOpenEvidence(
                  'Questões com Jurisprudência / Tribunais Superiores',
                  `${legislation.temasJurisprudenciaIds.length} questões identificadas`,
                  legislation.temasJurisprudenciaIds
                )
              }
              className="text-[11px] font-semibold underline mt-1"
            >
              Inspecionar questões
            </button>
          )}
        </div>
        <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/20">
          <div className="text-[11px] text-amber-800 dark:text-amber-300 font-semibold flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" /> Alerta de Atualização Legislativa
          </div>
          <div className="text-2xl font-extrabold text-amber-900 dark:text-amber-200 mt-1">
            {legislation.totalQuestoesPotencialmenteDesatualizadas}
          </div>
          <div className="text-[11px] text-amber-800 dark:text-amber-300">
            questões antigas exigem conferência da lei vigente
          </div>
        </div>
      </div>

      {/* Abas */}
      <div className="flex gap-2">
        <button
          onClick={() => setTab('dispositivos')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
            tab === 'dispositivos'
              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
              : 'border border-neutral-300 dark:border-neutral-700'
          }`}
        >
          <Scale className="w-3.5 h-3.5 inline mr-1.5" />
          Dispositivos Legais ({legislation.tabelaDispositivos.length})
        </button>
        <button
          onClick={() => setTab('desatualizadas')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
            tab === 'desatualizadas'
              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
              : 'border border-neutral-300 dark:border-neutral-700'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 inline mr-1.5" />
          Alertas de Desatualização ({legislation.questoesDesatualizadas.length})
        </button>
      </div>

      {tab === 'dispositivos' ? (
        <div className="space-y-3">
          <div className="relative max-w-md text-xs">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-neutral-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar lei, artigo, resolução, súmula..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
            />
          </div>

          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/60 text-neutral-500">
                    <th className="py-2.5 px-4 font-semibold">Legislação</th>
                    <th className="py-2.5 px-3 font-semibold">Dispositivo</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Questões</th>
                    <th className="py-2.5 px-3 font-semibold">Concursos</th>
                    <th className="py-2.5 px-3 font-semibold">Vigência</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Fonte</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {filteredDevices.map((d) => (
                    <tr key={d.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40">
                      <td className="py-2.5 px-4 font-medium text-neutral-900 dark:text-white">{d.legislacao}</td>
                      <td className="py-2.5 px-3 font-semibold">{d.dispositivo}</td>
                      <td className="py-2.5 px-2 text-right font-bold tabular-nums">{d.quantidadeQuestoes}</td>
                      <td className="py-2.5 px-3 text-neutral-600 dark:text-neutral-400">{d.concursosNomes.join(', ')}</td>
                      <td className="py-2.5 px-3">
                        {d.statusVigencia === 'alterado_posteriormente' ? (
                          <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 text-[10px] font-semibold">
                            Conferir atualização
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-[10px] font-semibold">
                            Vigente
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          onClick={() =>
                            onOpenEvidence(
                              `${d.legislacao} — ${d.dispositivo}`,
                              `${d.quantidadeQuestoes} questões (${d.concursosNomes.join(', ')})`,
                              d.questoesIds
                            )
                          }
                          className="inline-flex items-center gap-1 font-semibold hover:underline"
                        >
                          <Eye className="w-3.5 h-3.5" /> Ver
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {legislation.questoesDesatualizadas.map((item) => (
            <div
              key={item.questaoId}
              className="p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 text-xs space-y-1.5"
            >
              <div className="flex items-center justify-between font-bold text-amber-950 dark:text-amber-200">
                <span>{item.nomeConcurso} • Q{item.numero}</span>
                <button
                  onClick={() => onOpenEvidence(`${item.nomeConcurso} • Q${item.numero}`, item.motivo, [item.questaoId])}
                  className="underline"
                >
                  Abrir questão
                </button>
              </div>
              <p className="text-neutral-800 dark:text-neutral-200">“{item.trecho}”</p>
              <p className="text-[11px] text-amber-900 dark:text-amber-300 font-medium">{item.motivo}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
