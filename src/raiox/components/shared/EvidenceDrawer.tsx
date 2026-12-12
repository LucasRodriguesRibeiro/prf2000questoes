import React from 'react';
import { X, FileText, AlertTriangle, ExternalLink, CheckCircle2 } from 'lucide-react';
import type { AssuntoRaioX, DisciplinaRaioX, QuestaoRaioX } from '../../types';

interface EvidenceDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  questoesIds: string[];
  allQuestions: QuestaoRaioX[];
  disciplinas: DisciplinaRaioX[];
  assuntos: AssuntoRaioX[];
  onClose: () => void;
  onInspectInBank?: (questaoId: string) => void;
}

export const EvidenceDrawer: React.FC<EvidenceDrawerProps> = ({
  open,
  title,
  subtitle,
  questoesIds,
  allQuestions,
  disciplinas,
  assuntos,
  onClose,
  onInspectInBank,
}) => {
  if (!open) return null;

  const qMap = new Map(allQuestions.map((q) => [q.id, q]));
  const discMap = new Map(disciplinas.map((d) => [d.id, d.nome]));
  const assMap = new Map(assuntos.map((a) => [a.id, a.nome]));
  const items = questoesIds
    .map((id) => qMap.get(id))
    .filter((q): q is QuestaoRaioX => Boolean(q));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white dark:bg-neutral-950 h-full shadow-2xl border-l border-neutral-200 dark:border-neutral-800 flex flex-col">
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Evidências Auditáveis ({items.length} questões)
            </div>
            <h3 className="text-base font-bold text-neutral-900 dark:text-white mt-0.5">{title}</h3>
            {subtitle && (
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            title="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {items.length === 0 ? (
            <div className="text-sm text-neutral-500 text-center py-12">
              Nenhuma questão vinculada a este indicador.
            </div>
          ) : (
            items.slice(0, 80).map((q) => {
              const gab = q.gabaritoDefinitivo || q.gabaritoPreliminar;
              return (
                <div
                  key={q.id}
                  className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-900/60 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 font-semibold">
                        {q.nomeConcurso} • Q{q.numeroLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300">
                        {q.bancaOriginal}
                      </span>
                      <span className="text-neutral-500 flex items-center gap-1">
                        <FileText className="w-3 h-3" /> p.{q.paginaOrigem}
                      </span>
                      {q.revisadaManualmente && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 font-medium">
                          <CheckCircle2 className="w-3 h-3" /> Revisada
                        </span>
                      )}
                    </div>
                    <span className="font-bold text-neutral-900 dark:text-white">
                      Gab: {gab || 'Pendente'}
                    </span>
                  </div>

                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {discMap.get(q.disciplinaId) || q.disciplinaId} › {assMap.get(q.assuntoId) || q.conteudoEspecifico}
                  </div>

                  {q.comando && (
                    <p className="text-xs italic text-neutral-600 dark:text-neutral-400 border-l-2 border-neutral-300 dark:border-neutral-700 pl-2">
                      {q.comando}
                    </p>
                  )}

                  <p className="text-sm text-neutral-900 dark:text-neutral-100 leading-relaxed">
                    {q.enunciadoOriginal}
                  </p>

                  {q.alertaDesatualizacao?.potencialmenteDesatualizada && (
                    <div className="flex items-start gap-2 text-xs p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{q.alertaDesatualizacao.motivo}</span>
                    </div>
                  )}

                  {onInspectInBank && (
                    <div className="pt-1 flex justify-end">
                      <button
                        onClick={() => {
                          onInspectInBank(q.id);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-900 dark:text-white hover:underline"
                      >
                        Abrir para resolver / revisar <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
          {items.length > 80 && (
            <p className="text-xs text-center text-neutral-500 pt-2">
              Exibindo as 80 primeiras evidências de {items.length}. Use o Banco de Questões para explorar a lista completa.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
