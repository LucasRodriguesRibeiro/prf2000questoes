import React, { useState } from 'react';
import {
  LayoutDashboard,
  FolderUp,
  Database,
  Microscope,
  ListOrdered,
  Brain,
  ShieldAlert,
  Gauge,
  Scale,
  Map,
  ClipboardList,
  Target,
  FileDown,
  Settings,
  X,
  Menu,
  Filter,
} from 'lucide-react';
import type { AnswerRecord, Question } from '../../types';
import { useRaioXStore } from '../hooks/useRaioXStore';
import type { RaioXSection } from '../types';
import { OverviewDashboard } from './OverviewDashboard';
import { ExamsManagerView } from './ExamsManagerView';
import { QuestionBankView } from './QuestionBankView';
import { DisciplineXRayView } from './DisciplineXRayView';
import { TopicsRankingView } from './TopicsRankingView';
import { BankPatternsView } from './BankPatternsView';
import { TrapsCatalogView } from './TrapsCatalogView';
import { DifficultyView } from './DifficultyView';
import { LegislationView } from './LegislationView';
import { EditalCrossView } from './EditalCrossView';
import { StrategicSimuladoView } from './StrategicSimuladoView';
import { PerformanceIntelView } from './PerformanceIntelView';
import { ReportsView } from './ReportsView';
import { EvidenceDrawer } from './shared/EvidenceDrawer';

interface RaioXModuleProps {
  mainPlatformAnswers?: Record<string, AnswerRecord>;
  mainPlatformQuestions?: Question[];
}

const MENU_ITEMS: Array<{
  id: RaioXSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'visao-geral', label: '1. Visão Geral', icon: LayoutDashboard },
  { id: 'provas-documentos', label: '2. Provas e Documentos', icon: FolderUp },
  { id: 'banco-questoes', label: '3. Banco de Questões', icon: Database },
  { id: 'analise-disciplina', label: '4. Análise por Disciplina', icon: Microscope },
  { id: 'ranking-assuntos', label: '5. Ranking de Assuntos', icon: ListOrdered },
  { id: 'padroes-banca', label: '6. Padrões da Banca', icon: Brain },
  { id: 'armadilhas', label: '7. Armadilhas e Pegadinhas', icon: ShieldAlert },
  { id: 'dificuldade', label: '8. Análise de Dificuldade', icon: Gauge },
  { id: 'legislacao', label: '9. Legislação e Jurisprudência', icon: Scale },
  { id: 'cruzamento-edital', label: '10. Cruzamento com Edital', icon: Map },
  { id: 'simulados-estrategicos', label: '11. Simulados Estratégicos', icon: ClipboardList },
  { id: 'meu-desempenho', label: '12. Meu Desempenho', icon: Target },
  { id: 'relatorios', label: '13. Relatórios', icon: FileDown },
];

export const RaioXModule: React.FC<RaioXModuleProps> = ({
  mainPlatformAnswers,
  mainPlatformQuestions,
}) => {
  const store = useRaioXStore({ mainPlatformAnswers, mainPlatformQuestions });
  const [section, setSection] = useState<RaioXSection>('visao-geral');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedDisciplineForXRay, setSelectedDisciplineForXRay] = useState<string | undefined>();
  const [focusQuestaoId, setFocusQuestaoId] = useState<string | null>(null);

  // Evidence drawer
  const [evidence, setEvidence] = useState<{
    open: boolean;
    title: string;
    subtitle: string;
    questoesIds: string[];
  }>({ open: false, title: '', subtitle: '', questoesIds: [] });

  const openEvidence = (title: string, subtitle: string, questoesIds: string[]) => {
    setEvidence({ open: true, title, subtitle, questoesIds });
  };

  const toggleExamFilter = (provaId: string) => {
    store.setSelectedProvaIds((prev) =>
      prev.includes(provaId) ? prev.filter((id) => id !== provaId) : [...prev, provaId]
    );
  };

  if (store.loading) {
    return (
      <div className="py-20 text-center text-sm text-neutral-500">
        Inicializando laboratório Raio-X Cebraspe (IndexedDB)...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Banner superior do módulo */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-neutral-900/90 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-neutral-500">
              Laboratório de Inteligência da Banca
            </div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-neutral-900 dark:text-white">
              RAIO-X CEBRASPE — PRF
            </h1>
          </div>
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-semibold"
          >
            <Menu className="w-4 h-4" /> Submenus (13)
          </button>
        </div>

        {/* Filtro global de provas/anos + configurações */}
        <div className="flex flex-wrap items-center gap-2">
          {store.provas.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-neutral-500 inline-flex items-center gap-1 mr-1">
                <Filter className="w-3 h-3" /> Concursos:
              </span>
              {store.provas.map((p) => {
                const isSelected =
                  store.selectedProvaIds.length === 0 || store.selectedProvaIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    onClick={() => toggleExamFilter(p.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                      isSelected
                        ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                        : 'border border-neutral-300 dark:border-neutral-700 text-neutral-500'
                    }`}
                  >
                    {p.ano}
                  </button>
                );
              })}
              {store.selectedProvaIds.length > 0 && (
                <button
                  onClick={() => store.setSelectedProvaIds([])}
                  className="text-[11px] text-neutral-500 hover:underline px-1"
                >
                  Todos
                </button>
              )}
            </div>
          )}

          <button
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800"
            title="Configurações de IA opcional e confiabilidade"
          >
            <Settings className="w-3.5 h-3.5" /> Config.
          </button>
        </div>
      </div>

      {/* Barra de progresso de processamento / OCR */}
      {store.processing.active && (
        <div className="rounded-xl border border-neutral-900 dark:border-white bg-white dark:bg-neutral-900 p-3.5 space-y-2">
          <div className="flex justify-between text-xs font-semibold">
            <span>{store.processing.message}</span>
            <span>{store.processing.progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
            <div
              className="h-full bg-neutral-900 dark:bg-white transition-all duration-300"
              style={{ width: `${store.processing.progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Notificação de status */}
      {store.statusMessage && (
        <div className="rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-900 px-4 py-2.5 text-xs flex items-center justify-between gap-2">
          <span className="font-medium text-neutral-900 dark:text-neutral-100">{store.statusMessage}</span>
          <button onClick={store.clearStatusMessage} className="p-1 hover:opacity-70">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Layout Principal: Menu Lateral (13 submenus) + Área de Conteúdo */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        <aside
          className={`${
            mobileMenuOpen ? 'block' : 'hidden'
          } lg:block w-full lg:w-64 shrink-0 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-neutral-900/90 p-2.5 lg:sticky lg:top-4`}
        >
          <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-widest text-neutral-400">
            Raio-X Cebraspe
          </div>
          <nav className="space-y-0.5">
            {MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-left transition ${
                    active
                      ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="flex-1 min-w-0 w-full">
          {section === 'visao-geral' && (
            <OverviewDashboard
              store={store}
              onOpenEvidence={openEvidence}
              onNavigate={(target, discId) => {
                if (discId) setSelectedDisciplineForXRay(discId);
                setSection(target);
              }}
            />
          )}
          {section === 'provas-documentos' && <ExamsManagerView store={store} />}
          {section === 'banco-questoes' && (
            <QuestionBankView
              store={store}
              focusQuestaoId={focusQuestaoId}
              onClearFocus={() => setFocusQuestaoId(null)}
              onGoToUpload={() => setSection('provas-documentos')}
            />
          )}
          {section === 'analise-disciplina' && (
            <DisciplineXRayView
              store={store}
              initialDisciplinaId={selectedDisciplineForXRay}
              onOpenEvidence={openEvidence}
              onGoToUpload={() => setSection('provas-documentos')}
            />
          )}
          {section === 'ranking-assuntos' && (
            <TopicsRankingView
              store={store}
              onOpenEvidence={openEvidence}
              onGoToUpload={() => setSection('provas-documentos')}
            />
          )}
          {section === 'padroes-banca' && (
            <BankPatternsView
              store={store}
              onOpenEvidence={openEvidence}
              onGoToUpload={() => setSection('provas-documentos')}
            />
          )}
          {section === 'armadilhas' && (
            <TrapsCatalogView
              store={store}
              onOpenEvidence={openEvidence}
              onGoToUpload={() => setSection('provas-documentos')}
            />
          )}
          {section === 'dificuldade' && (
            <DifficultyView
              store={store}
              onOpenEvidence={openEvidence}
              onGoToUpload={() => setSection('provas-documentos')}
            />
          )}
          {section === 'legislacao' && (
            <LegislationView
              store={store}
              onOpenEvidence={openEvidence}
              onGoToUpload={() => setSection('provas-documentos')}
            />
          )}
          {section === 'cruzamento-edital' && (
            <EditalCrossView store={store} onOpenEvidence={openEvidence} />
          )}
          {section === 'simulados-estrategicos' && (
            <StrategicSimuladoView
              store={store}
              onGoToUpload={() => setSection('provas-documentos')}
            />
          )}
          {section === 'meu-desempenho' && (
            <PerformanceIntelView store={store} onOpenEvidence={openEvidence} />
          )}
          {section === 'relatorios' && (
            <ReportsView
              store={store}
              onGoToUpload={() => setSection('provas-documentos')}
            />
          )}
        </div>
      </div>

      {/* Drawer de Evidências Auditáveis */}
      <EvidenceDrawer
        open={evidence.open}
        title={evidence.title}
        subtitle={evidence.subtitle}
        questoesIds={evidence.questoesIds}
        allQuestions={store.questoes}
        disciplinas={store.disciplinas}
        assuntos={store.assuntos}
        onClose={() => setEvidence((e) => ({ ...e, open: false }))}
        onInspectInBank={(qId) => {
          setFocusQuestaoId(qId);
          setSection('banco-questoes');
        }}
      />

      {/* Modal de Configurações (IA opcional + confiabilidade + reset) */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                Configurações do Raio-X Cebraspe
              </h3>
              <button onClick={() => setSettingsOpen(false)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-neutral-500 mb-1">
                Mínimo de questões resolvidas para confiabilidade (Seção 12)
              </label>
              <input
                type="number"
                min={3}
                max={50}
                value={store.settings.minQuestoesConfiabilidade}
                onChange={(e) =>
                  store.updateSettings({
                    minQuestoesConfiabilidade: Math.max(3, Number(e.target.value) || 5),
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent"
              />
            </div>

            <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
              <div className="font-bold text-neutral-900 dark:text-white">
                Camada de IA Opcional (BYOK — Regras 1 a 8)
              </div>
              <p className="text-[11px] text-neutral-500">
                Todos os cálculos estatísticos são 100% locais e determinísticos. Se desejar interpretação textual adicional com IA, informe sua chave (salva apenas localmente no seu navegador).
              </p>
              <select
                value={store.settings.aiProvider}
                onChange={(e) =>
                  store.updateSettings({ aiProvider: e.target.value as 'none' | 'gemini' | 'openai' })
                }
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
              >
                <option value="none">Desativada (100% local/offline)</option>
                <option value="gemini">Google Gemini (API Key própria)</option>
                <option value="openai">OpenAI (API Key própria)</option>
              </select>

              {store.settings.aiProvider !== 'none' && (
                <>
                  <input
                    type="password"
                    value={store.settings.aiApiKey || ''}
                    onChange={(e) => store.updateSettings({ aiApiKey: e.target.value })}
                    placeholder="Cole sua API Key aqui..."
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent"
                  />
                  <input
                    value={store.settings.aiModel || ''}
                    onChange={(e) => store.updateSettings({ aiModel: e.target.value })}
                    placeholder={
                      store.settings.aiProvider === 'gemini'
                        ? 'Modelo (padrão: gemini-2.0-flash)'
                        : 'Modelo (padrão: gpt-4o-mini)'
                    }
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent"
                  />
                </>
              )}
            </div>

            <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <button
                onClick={() => {
                  if (window.confirm('Deseja limpar toda a base local do Raio-X Cebraspe (provas, questões, editais e simulados)? A plataforma principal não será afetada.')) {
                    store.resetAllRaioX();
                    setSettingsOpen(false);
                  }
                }}
                className="text-red-600 font-semibold hover:underline"
              >
                Limpar base do Raio-X
              </button>
              <button
                onClick={() => setSettingsOpen(false)}
                className="px-4 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 font-semibold"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
