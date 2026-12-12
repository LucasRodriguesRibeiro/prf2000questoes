import React, { useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet, FileText } from 'lucide-react';
import {
  exportReportToExcel,
  exportReportToPdf,
  REPORT_CATALOG,
  type ReportTypeId,
} from '../engine/reportExporter';
import { computeDisciplineXRay } from '../engine/statsEngine';
import type { RaioXStore } from '../hooks/useRaioXStore';
import { RaioXEmptyState } from './shared/EmptyState';

interface ReportsViewProps {
  store: RaioXStore;
  onGoToUpload: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ store, onGoToUpload }) => {
  const [selectedDiscId, setSelectedDiscId] = useState(
    store.disciplineStats.find((d) => d.totalQuestoes > 0)?.disciplinaId || 'legislacao-de-transito'
  );
  const [localProvaIds, setLocalProvaIds] = useState<string[]>([]);

  const effectiveProvaIds =
    localProvaIds.length > 0
      ? localProvaIds
      : store.selectedProvaIds.length > 0
        ? store.selectedProvaIds
        : undefined;

  const provasUsadas = useMemo(
    () => (effectiveProvaIds ? store.provas.filter((p) => effectiveProvaIds.includes(p.id)) : store.provas),
    [store.provas, effectiveProvaIds]
  );

  const discXRay = useMemo(
    () =>
      computeDisciplineXRay({
        disciplinaId: selectedDiscId,
        provas: store.provas,
        questoes: store.questoes,
        disciplinas: store.disciplinas,
        assuntos: store.assuntos,
        subassuntos: store.subassuntos,
        selectedProvaIds: effectiveProvaIds,
      }),
    [selectedDiscId, store.provas, store.questoes, store.disciplinas, store.assuntos, store.subassuntos, effectiveProvaIds]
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

  const toggleExam = (id: string) => {
    setLocalProvaIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleExport = (reportType: ReportTypeId, format: 'pdf' | 'xlsx') => {
    const validQs = effectiveProvaIds
      ? store.validatedQuestions.filter((q) => effectiveProvaIds.includes(q.provaId))
      : store.validatedQuestions;

    const ctx = {
      reportType,
      provasSelecionadas: provasUsadas,
      questoesValidadas: validQs,
      overview: store.overview,
      disciplineStats: store.disciplineStats,
      topicStats: store.topicStats,
      disciplineXRay: discXRay,
      behavior: store.behavior,
      traps: store.traps,
      difficulty: store.difficulty,
      legislation: store.legislation,
      editalCross: store.editalCross,
      studyIntel: store.studyIntel,
    };

    if (format === 'pdf') exportReportToPdf(ctx);
    else exportReportToExcel(ctx);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
          Relatórios & Exportação (PDF e Excel)
        </h2>
        <p className="text-xs text-neutral-500">
          Todos os 11 relatórios incluem data de geração, provas selecionadas, critérios metodológicos, tabelas reais, conclusões e referências às questões originais.
        </p>
      </div>

      {/* Seleção de anos/concursos e matéria para relatório individual */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5 space-y-3 text-xs">
        <div className="font-bold text-neutral-900 dark:text-white">
          Selecionar Provas / Anos para os Relatórios ({provasUsadas.length} de {store.provas.length} ativas)
        </div>
        <div className="flex flex-wrap gap-2">
          {store.provas.map((p) => {
            const active = localProvaIds.length === 0 || localProvaIds.includes(p.id);
            return (
              <button
                key={p.id}
                onClick={() => toggleExam(p.id)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                  active
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                    : 'border border-neutral-300 dark:border-neutral-700 text-neutral-500'
                }`}
              >
                {p.nomeConcurso} ({p.ano})
              </button>
            );
          })}
          {localProvaIds.length > 0 && (
            <button
              onClick={() => setLocalProvaIds([])}
              className="px-3 py-1.5 rounded-lg text-neutral-500 underline"
            >
              Usar todas
            </button>
          )}
        </div>

        <div className="pt-2 flex flex-wrap items-center gap-2">
          <span className="text-neutral-500">Disciplina para o Relatório #4 (Análise Individual):</span>
          <select
            value={selectedDiscId}
            onChange={(e) => setSelectedDiscId(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-semibold"
          >
            {store.disciplinas.map((d) => (
              <option key={d.id} value={d.id}>{d.nome}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Grade dos 11 Relatórios */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {REPORT_CATALOG.map((rep) => (
          <div
            key={rep.id}
            className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-4 flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-2 font-bold text-sm text-neutral-900 dark:text-white">
                <FileText className="w-4 h-4 shrink-0" />
                {rep.titulo}
              </div>
              <p className="text-xs text-neutral-500 mt-1">{rep.descricao}</p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => handleExport(rep.id, 'pdf')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold hover:opacity-90"
              >
                <FileDown className="w-3.5 h-3.5" /> PDF
              </button>
              <button
                onClick={() => handleExport(rep.id, 'xlsx')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> Excel (.xlsx)
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
