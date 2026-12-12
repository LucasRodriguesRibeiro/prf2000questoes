import React, { useState } from 'react';
import { ShieldAlert, Eye, Plus } from 'lucide-react';
import type { RaioXStore } from '../hooks/useRaioXStore';
import { RaioXEmptyState } from './shared/EmptyState';

interface TrapsCatalogViewProps {
  store: RaioXStore;
  onOpenEvidence: (title: string, subtitle: string, questoesIds: string[]) => void;
  onGoToUpload: () => void;
}

export const TrapsCatalogView: React.FC<TrapsCatalogViewProps> = ({
  store,
  onOpenEvidence,
  onGoToUpload,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [disciplinaId, setDisciplinaId] = useState(store.disciplinas[0]?.id || 'legislacao-de-transito');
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

  const discMap = new Map(store.disciplinas.map((d) => [d.id, d.nome]));

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !descricao.trim()) return;
    await store.addManualTrap({
      nome,
      descricao,
      disciplinaId,
      questaoIds: [],
    });
    setNome('');
    setDescricao('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
            Catálogo Auditável de Armadilhas e Pegadinhas
          </h2>
          <p className="text-xs text-neutral-500">
            Cada padrão catalogado exibe os trechos originais, concursos em que apareceu e link direto às questões-fonte.
          </p>
        </div>
        <button
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          <Plus className="w-3.5 h-3.5" /> Catalogar Armadilha Manual
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="p-5 rounded-2xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 space-y-3 text-xs"
        >
          <h3 className="font-bold text-sm">Registrar Padrão de Armadilha</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
              placeholder="Nome do padrão (ex.: Troca de retenção por remoção no CTB)"
              className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent"
            />
            <select
              value={disciplinaId}
              onChange={(e) => setDisciplinaId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
            >
              {store.disciplinas.map((d) => (
                <option key={d.id} value={d.id}>{d.nome}</option>
              ))}
            </select>
          </div>
          <textarea
            rows={2}
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            required
            placeholder="Descreva como o Cebraspe constrói essa pegadinha e como identificá-la..."
            className="w-full p-3 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 font-semibold"
            >
              Salvar no Catálogo
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {store.traps.map((trap) => {
          const expanded = expandedId === trap.id;
          return (
            <div
              key={trap.id}
              className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-neutral-900 dark:text-white shrink-0" />
                    <h3 className="text-sm font-bold text-neutral-900 dark:text-white">{trap.nome}</h3>
                    <span className="px-2 py-0.5 rounded bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-[11px] font-bold">
                      {trap.ocorrencias} ocorrências
                    </span>
                    <span className="px-2 py-0.5 rounded border border-neutral-300 dark:border-neutral-700 text-[11px] text-neutral-600 dark:text-neutral-300">
                      {trap.concursosIds.length} concurso(s) • Predominante: {discMap.get(trap.disciplinaId) || 'Multidisciplinar'}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1.5 leading-relaxed">
                    {trap.descricao}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setExpandedId(expanded ? null : trap.id)}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    {expanded ? 'Ocultar Exemplos' : `Ver Exemplos (${trap.exemplos.length})`}
                  </button>
                  {trap.questoesIds.length > 0 && (
                    <button
                      onClick={() =>
                        onOpenEvidence(
                          trap.nome,
                          `${trap.ocorrencias} questões documentadas em ${trap.concursosIds.length} concurso(s)`,
                          trap.questoesIds
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold"
                    >
                      <Eye className="w-3.5 h-3.5" /> Todas ({trap.questoesIds.length})
                    </button>
                  )}
                </div>
              </div>

              {expanded && trap.exemplos.length > 0 && (
                <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
                  {trap.exemplos.map((ex) => (
                    <div
                      key={ex.questaoId}
                      className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-semibold text-neutral-800 dark:text-neutral-200">
                        <span>{ex.provaNome} • Q{ex.numero}</span>
                        <span>Gabarito: {ex.gabarito}</span>
                      </div>
                      <p className="text-neutral-700 dark:text-neutral-300 italic">“{ex.trechoOriginal}”</p>
                      <p className="text-[11px] text-neutral-500">{ex.explicacao}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
