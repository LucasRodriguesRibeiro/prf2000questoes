import React, { useState } from 'react';
import { FileUp, BookMarked, Eye, AlertTriangle, Info } from 'lucide-react';
import type { RaioXStore } from '../hooks/useRaioXStore';
import { PRIORIDADE_LABELS, type PrioridadeEdital } from '../types';

interface EditalCrossViewProps {
  store: RaioXStore;
  onOpenEvidence: (title: string, subtitle: string, questoesIds: string[]) => void;
}

export const EditalCrossView: React.FC<EditalCrossViewProps> = ({ store, onOpenEvidence }) => {
  const [discFilter, setDiscFilter] = useState('all');
  const [prioFilter, setPrioFilter] = useState<'all' | PrioridadeEdital>('all');
  const [editalNome, setEditalNome] = useState('Edital PRF');
  const [editalAno, setEditalAno] = useState(2021);

  const counts = {
    muito_alta: store.editalCross.filter((e) => e.prioridade === 'muito_alta').length,
    alta: store.editalCross.filter((e) => e.prioridade === 'alta').length,
    media: store.editalCross.filter((e) => e.prioridade === 'media').length,
    cobertura: store.editalCross.filter((e) => e.prioridade === 'cobertura').length,
  };

  const rows = store.editalCross.filter((e) => {
    if (discFilter !== 'all' && e.disciplinaId !== discFilter) return false;
    if (prioFilter !== 'all' && e.prioridade !== prioFilter) return false;
    return true;
  });

  const prioBadge = (p: PrioridadeEdital) => {
    if (p === 'muito_alta') return 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 font-bold';
    if (p === 'alta') return 'bg-neutral-700 dark:bg-neutral-300 text-white dark:text-neutral-950 font-semibold';
    if (p === 'media') return 'bg-neutral-200 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 font-medium';
    return 'border border-neutral-400 dark:border-neutral-600 text-neutral-700 dark:text-neutral-300';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
            Mapa de Incidência do Edital
          </h2>
          <p className="text-xs text-neutral-500">
            Envie o PDF do edital vigente ou carregue a estrutura oficial da PRF para cruzar cada conteúdo com o histórico Cebraspe.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={store.loadOfficialEditalTemplate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold hover:opacity-90"
          >
            <BookMarked className="w-3.5 h-3.5" />
            Carregar Edital Oficial PRF (Blocos I–III)
          </button>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-semibold cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-800">
            <FileUp className="w-3.5 h-3.5" />
            Enviar Edital (PDF/DOCX/TXT)
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) store.uploadEditalDocument(f, editalNome || f.name, editalAno);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {/* Campos opcionais de identificação antes do upload do PDF */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <input
          value={editalNome}
          onChange={(e) => setEditalNome(e.target.value)}
          placeholder="Nome do edital para upload..."
          className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
        />
        <input
          type="number"
          value={editalAno}
          onChange={(e) => setEditalAno(Number(e.target.value))}
          className="w-24 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
        />
        {store.activeEdital && (
          <span className="text-neutral-500">
            Edital ativo: <strong>{store.activeEdital.nome}</strong> ({store.editalCross.length} itens)
          </span>
        )}
      </div>

      {/* Aviso obrigatório Seção 10 */}
      <div className="flex items-start gap-2.5 p-4 rounded-2xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs text-neutral-700 dark:text-neutral-300">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-neutral-900 dark:text-white" />
        <div>
          <strong>Regra de Cobertura Integral:</strong> um assunto classificado como <em>Prioridade de Cobertura</em> (pouca ou nenhuma ocorrência nas provas anteriores) <strong>NÃO é dispensável</strong>. A prioridade orienta profundidade e frequência de revisão — todo o edital precisa ser estudado.
        </div>
      </div>

      {store.editalCross.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 p-8 text-center text-sm text-neutral-500">
          Nenhum edital carregado ainda. Clique em <strong>“Carregar Edital Oficial PRF (Blocos I–III)”</strong> ou envie o arquivo PDF do edital acima para gerar o cruzamento completo.
        </div>
      ) : (
        <>
          {/* Cards das 4 prioridades */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {(
              [
                ['muito_alta', 'Prioridade Muito Alta', 'Forte recorrência e presença histórica'],
                ['alta', 'Prioridade Alta', 'Incidência consistente entre provas'],
                ['media', 'Prioridade Média', 'Incidência intermediária'],
                ['cobertura', 'Prioridade de Cobertura', 'Obrigatório cobrir no edital'],
              ] as const
            ).map(([id, lbl, sub]) => (
              <button
                key={id}
                onClick={() => setPrioFilter(prioFilter === id ? 'all' : id)}
                className={`p-4 rounded-xl border text-left transition ${
                  prioFilter === id
                    ? 'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-neutral-800'
                    : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70'
                }`}
              >
                <div className="text-[11px] font-semibold text-neutral-500">{lbl}</div>
                <div className="text-2xl font-extrabold text-neutral-900 dark:text-white mt-1">
                  {counts[id]}
                </div>
                <div className="text-[11px] text-neutral-500">{sub}</div>
              </button>
            ))}
          </div>

          {/* Filtros */}
          <div className="flex flex-wrap gap-2 text-xs">
            <select
              value={discFilter}
              onChange={(e) => setDiscFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
            >
              <option value="all">Todas as Disciplinas</option>
              {store.disciplinas.map((d) => (
                <option key={d.id} value={d.id}>{d.nome}</option>
              ))}
            </select>
            <select
              value={prioFilter}
              onChange={(e) => setPrioFilter(e.target.value as 'all' | PrioridadeEdital)}
              className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
            >
              <option value="all">Todas as Prioridades</option>
              <option value="muito_alta">Prioridade Muito Alta</option>
              <option value="alta">Prioridade Alta</option>
              <option value="media">Prioridade Média</option>
              <option value="cobertura">Prioridade de Cobertura</option>
            </select>
          </div>

          {/* Tabela de cruzamento */}
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/60 text-neutral-500">
                    <th className="py-2.5 px-4 font-semibold">Item / Conteúdo do Edital</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Questões</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Concursos</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Última</th>
                    <th className="py-2.5 px-3 font-semibold">Prioridade Estratégica</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Evidências</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40">
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-neutral-900 dark:text-white">
                          <span className="text-neutral-400 mr-1.5">{r.codigoItem}</span>
                          {r.subassunto || r.assunto}
                        </div>
                        <div className="text-[11px] text-neutral-500">
                          {r.disciplinaNome} • {r.bloco}
                          {r.possuiAlertaLegislativo && (
                            <span className="ml-2 inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-300 font-medium">
                              <AlertTriangle className="w-3 h-3" /> Atenção legislativa
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-neutral-500 mt-0.5">{r.justificativaPrioridade}</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold tabular-nums">{r.frequenciaAbsoluta}</td>
                      <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">{r.recorrenciaConcursosStr}</td>
                      <td className="py-2.5 px-2 text-right tabular-nums">{r.ultimaAparicaoAno ?? '—'}</td>
                      <td className="py-2.5 px-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] whitespace-nowrap ${prioBadge(r.prioridade)}`}>
                          {PRIORIDADE_LABELS[r.prioridade]}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {r.questoesHistoricasIds.length > 0 ? (
                          <button
                            onClick={() =>
                              onOpenEvidence(
                                `${r.codigoItem} ${r.subassunto || r.assunto}`,
                                `${r.disciplinaNome} • ${r.frequenciaAbsoluta} questões (${r.recorrenciaConcursosStr})`,
                                r.questoesHistoricasIds
                              )
                            }
                            className="inline-flex items-center gap-1 font-semibold hover:underline"
                          >
                            <Eye className="w-3.5 h-3.5" /> Ver ({r.frequenciaAbsoluta})
                          </button>
                        ) : (
                          <span className="text-neutral-400">0</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
