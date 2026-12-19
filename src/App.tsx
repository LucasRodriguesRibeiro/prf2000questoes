import { useState, useMemo, lazy, Suspense } from 'react';
import {
  BookOpen,
  BookMarked,
  ClipboardList,
  Trophy,
  BarChart3,
  Moon,
  Sun,
  Flame,
  Radar,
} from 'lucide-react';
import rawDisciplines from './data/disciplines.json';
import rawQuestions from './data/questions.json';
import rawMaterias from './data/materias.json';
import rawSimuladoRaioX110 from './data/simuladoRaioXPrf110.json';
import type { DisciplineSummary, Question, MateriaDeck, ActiveTab, FilterState } from './types';
import { useStudyStore } from './hooks/useStudyStore';
import { DisciplinesView, MATERIAS_VIEW_ID } from './components/DisciplinesView';
import { QuestionSolver } from './components/QuestionSolver';
import { SimuladoView } from './components/SimuladoView';
import { StatsView } from './components/StatsView';
import { ImageModal } from './components/ImageModal';

const RevisionsView = lazy(() =>
  import('./components/RevisionsView').then((m) => ({ default: m.RevisionsView }))
);

const RaioXModule = lazy(() =>
  import('./raiox/components/RaioXLayout').then((m) => ({ default: m.RaioXModule }))
);

const disciplines = rawDisciplines as DisciplineSummary[];
const questions = rawQuestions as Question[];
const materias = rawMaterias as MateriaDeck[];
const simuladoRaioX110 = rawSimuladoRaioX110 as Question[];
const simuladoRaioXDeck: MateriaDeck = {
  id: 'simulado-raiox-prf-110',
  title: 'Simulado Raio-X Cebraspe — 11 Assuntos PRF',
  subtitle: '110 questões inéditas Certo/Errado • 10 por assunto • Resolução imediata',
  questions: simuladoRaioX110,
};
const materiasWithSimulado: MateriaDeck[] = [simuladoRaioXDeck, ...materias];
const allPlatformQuestions: Question[] = [
  ...questions,
  ...materias.flatMap((m) => m.questions),
  ...simuladoRaioX110,
];
const totalPlatformQuestions = allPlatformQuestions.length;
const formattedTotalQuestions = totalPlatformQuestions.toLocaleString('pt-BR');

const DEFAULT_FILTERS: FilterState = {
  bloco: 'all',
  disciplineId: 'all',
  topic: 'all',
  type: 'all',
  status: 'all',
  year: 'all',
  search: '',
  shuffled: false,
};

export function App() {
  const {
    data,
    bookmarkSet,
    stats,
    recordAnswer,
    recordBatchAnswers,
    clearAnswer,
    clearAnswers,
    toggleBookmark,
    saveNote,
    saveRevisionNote,
    toggleDarkMode,
    setFontSize,
    resetProgress,
    exportProgress,
    importProgress,
  } = useStudyStore();

  const [activeTab, setActiveTab] = useState<ActiveTab>('disciplines');
  const [selectedBloco, setSelectedBloco] = useState<string | null>(null);
  const [activeMateria, setActiveMateria] = useState<MateriaDeck | null>(null);
  const [deckReturnTab, setDeckReturnTab] = useState<'materias' | 'simulado'>('materias');
  const [useAllPoolInSolver, setUseAllPoolInSolver] = useState(false);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [zoomedImg, setZoomedImg] = useState<string | null>(null);

  // Progresso global de toda a plataforma (banco PRF + cadernos de Matérias)
  const platformStats = useMemo(() => {
    let answered = 0;
    let correct = 0;
    for (const q of allPlatformQuestions) {
      const rec = data.answers[q.id];
      if (rec) {
        answered++;
        if (rec.isCorrect) correct++;
      }
    }
    const wrong = answered - correct;
    const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : 0;
    return { answered, correct, wrong, accuracy };
  }, [data.answers]);

  const openDisciplineInSolver = (disciplineId: string, topic?: string) => {
    setActiveMateria(null);
    setUseAllPoolInSolver(false);
    setFilters({
      ...DEFAULT_FILTERS,
      disciplineId,
      topic: topic || 'all',
    });
    setActiveTab('solver');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openMateriaInSolver = (deck: MateriaDeck) => {
    setActiveMateria(deck);
    setDeckReturnTab('materias');
    setUseAllPoolInSolver(false);
    setFilters(DEFAULT_FILTERS);
    setActiveTab('solver');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openRaioXSimuladoInSolver = (title: string, subtitle: string, items: Question[]) => {
    setActiveMateria({
      id: 'simulado-raiox-prf-110',
      title,
      subtitle,
      questions: items,
    });
    setDeckReturnTab('simulado');
    setUseAllPoolInSolver(false);
    setFilters(DEFAULT_FILTERS);
    setActiveTab('solver');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openStatusQueue = (status: FilterState['status']) => {
    setActiveMateria(null);
    setUseAllPoolInSolver(true);
    setFilters({
      ...DEFAULT_FILTERS,
      status,
    });
    setActiveTab('solver');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Quantidade total de questões erradas disponíveis para revisão na sidebar
  const revisionBadgeCount = useMemo(() => {
    const wrongIds = new Set<string>(Object.keys(data.errorHistory));
    for (const [qId, rec] of Object.entries(data.answers)) {
      if (rec && !rec.isCorrect) wrongIds.add(qId);
    }
    return wrongIds.size;
  }, [data.errorHistory, data.answers]);

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    mobileLabel: string;
    icon: typeof BookOpen;
    badge?: string;
  }> = [
    { id: 'disciplines', label: 'Edital & Blocos', mobileLabel: 'Início', icon: BookOpen },
    { id: 'solver', label: 'Resolver Questões', mobileLabel: 'Questões', icon: ClipboardList },
    {
      id: 'revisions',
      label: 'Revisões',
      mobileLabel: 'Revisões',
      icon: BookMarked,
      badge: revisionBadgeCount > 0 ? String(revisionBadgeCount) : undefined,
    },
    { id: 'simulado', label: 'Modo Simulado', mobileLabel: 'Simulado', icon: Trophy },
    {
      id: 'stats',
      label: 'Desempenho',
      mobileLabel: 'Progresso',
      icon: BarChart3,
      badge: stats.answered > 0 ? `${stats.accuracy}%` : undefined,
    },
    {
      id: 'raiox',
      label: 'Raio-X Cebraspe',
      mobileLabel: 'Raio-X',
      icon: Radar,
      badge: 'PRO',
    },
  ];

  return (
    <div className="relative min-h-screen bg-neutral-50 text-neutral-950 transition-colors dark:bg-black dark:text-neutral-100">
      {/* Foto real da PRF ofuscada no background global */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <img
          src="/brand/prf-bg.jpg"
          alt=""
          className="h-full w-full scale-105 object-cover object-center opacity-[0.12] blur-[3px] grayscale dark:opacity-[0.14]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/70 via-white/80 to-neutral-50/95 dark:from-black/75 dark:via-black/85 dark:to-black/95" />
      </div>

      {/* Desktop Sidebar — Pure Black & White */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-neutral-800 bg-[#09090B]/95 text-white backdrop-blur-md md:flex">
        <button
          type="button"
          onClick={() => {
            setSelectedBloco(null);
            setActiveMateria(null);
            setActiveTab('disciplines');
          }}
          className="flex items-center gap-3 border-b border-white/10 px-5 py-4 text-left transition hover:bg-white/5"
        >
          <img
            src="/brand/prf-logo.png"
            alt="Logo Oficial PRF"
            className="h-12 w-auto shrink-0 object-contain drop-shadow-sm"
          />
          <div>
            <p className="text-sm font-extrabold tracking-tight text-white">PRF {formattedTotalQuestions} Questões</p>
            <p className="text-[11px] font-medium text-neutral-400">Edital Verticalizado</p>
          </div>
        </button>

        <nav className="flex-1 space-y-1.5 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'disciplines') setSelectedBloco(null);
                  setActiveMateria(null);
                  setUseAllPoolInSolver(false);
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-white text-black shadow-sm'
                    : 'text-neutral-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.badge && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      active ? 'bg-black/10 text-black' : 'bg-white/15 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Bottom Widget */}
        <div className="space-y-3 border-t border-white/10 p-4">
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1 font-semibold text-neutral-300">
                <Flame className="h-3.5 w-3.5 text-white" />
                Hoje
              </span>
              <span className="font-extrabold text-white">{stats.todayCount} q.</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-white transition-all"
                style={{ width: `${Math.min(100, (platformStats.answered / totalPlatformQuestions) * 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-neutral-400">
              {platformStats.answered} de {formattedTotalQuestions} resolvidas
            </p>
          </div>

          <button
            type="button"
            onClick={toggleDarkMode}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-bold text-neutral-200 transition hover:bg-white/15"
          >
            {data.darkMode ? (
              <>
                <Sun className="h-4 w-4 text-white" /> Modo Claro
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-white" /> Modo Escuro
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar — Pure Black & White with Official PRF Logo */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-[#09090B]/95 px-3.5 py-2.5 text-white shadow-sm backdrop-blur-md md:hidden">
        <button
          type="button"
          onClick={() => {
            setSelectedBloco(null);
            setActiveMateria(null);
            setActiveTab('disciplines');
          }}
          className="flex items-center gap-2.5"
        >
          <img
            src="/brand/prf-logo.png"
            alt="Logo Oficial PRF"
            className="h-10 w-auto shrink-0 object-contain drop-shadow-sm"
          />
          <div className="text-left leading-tight">
            <p className="text-sm font-extrabold tracking-tight">PRF {formattedTotalQuestions}</p>
            <p className="text-[10px] font-medium text-neutral-400">Polícia Rodoviária Federal</p>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white">
            {platformStats.answered}/{totalPlatformQuestions}
          </span>
          <button
            type="button"
            onClick={toggleDarkMode}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white"
            aria-label="Alternar tema claro/escuro"
          >
            {data.darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 px-3 pb-20 pt-4 sm:px-5 md:ml-64 md:px-8 md:pb-8 md:pt-6">
        {activeTab === 'disciplines' && (
          <DisciplinesView
            disciplines={disciplines}
            questions={questions}
            materias={materiasWithSimulado}
            answers={data.answers}
            totalQuestions={totalPlatformQuestions}
            totalAnswered={platformStats.answered}
            totalWrong={platformStats.wrong}
            accuracy={platformStats.accuracy}
            selectedBloco={selectedBloco}
            onSelectBloco={setSelectedBloco}
            onSelectDiscipline={openDisciplineInSolver}
            onSelectMateria={openMateriaInSolver}
            onClearAnswers={clearAnswers}
            onStartWrongReview={() => openStatusQueue('wrong')}
            onGoToSimulado={() => setActiveTab('simulado')}
          />
        )}

        {activeTab === 'solver' && (
          <QuestionSolver
            questions={
              activeMateria
                ? activeMateria.questions
                : useAllPoolInSolver
                  ? allPlatformQuestions
                  : questions
            }
            disciplines={disciplines}
            filters={filters}
            onChangeFilters={setFilters}
            answers={data.answers}
            bookmarks={bookmarkSet}
            notes={data.notes}
            fontSize={data.fontSize}
            onSetFontSize={setFontSize}
            onAnswer={recordAnswer}
            onClearAnswer={clearAnswer}
            onClearAnswers={clearAnswers}
            onToggleBookmark={toggleBookmark}
            onSaveNote={saveNote}
            onZoomImage={setZoomedImg}
            deckTitle={activeMateria?.title}
            deckSubtitle={activeMateria?.subtitle}
            onBackFromDeck={
              activeMateria
                ? () => {
                    setActiveMateria(null);
                    if (deckReturnTab === 'simulado') {
                      setActiveTab('simulado');
                    } else {
                      setSelectedBloco(MATERIAS_VIEW_ID);
                      setActiveTab('disciplines');
                    }
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                : undefined
            }
          />
        )}

        {activeTab === 'revisions' && (
          <Suspense
            fallback={
              <div className="py-20 text-center text-sm text-neutral-500">
                Carregando seus resumos de revisão...
              </div>
            }
          >
            <RevisionsView
              allQuestions={allPlatformQuestions}
              answers={data.answers}
              errorHistory={data.errorHistory}
              revisionNotes={data.revisionNotes}
              fontSize={data.fontSize}
              onSaveRevisionNote={saveRevisionNote}
            />
          </Suspense>
        )}

        {activeTab === 'simulado' && (
          <SimuladoView
            questions={questions}
            raioxSimuladoQuestions={simuladoRaioX110}
            disciplines={disciplines}
            answers={data.answers}
            fontSize={data.fontSize}
            onBatchRecord={recordBatchAnswers}
            onClearAnswers={clearAnswers}
            onOpenRaioXInSolver={openRaioXSimuladoInSolver}
            onZoomImage={setZoomedImg}
          />
        )}

        {activeTab === 'stats' && (
          <StatsView
            disciplines={disciplines}
            questions={questions}
            totalQuestions={totalPlatformQuestions}
            answers={data.answers}
            bookmarksCount={data.bookmarks.length}
            stats={stats}
            onOpenWrongQueue={() => openStatusQueue('wrong')}
            onOpenBookmarksQueue={() => openStatusQueue('bookmarked')}
            onPracticeTopic={openDisciplineInSolver}
            onExport={exportProgress}
            onImport={importProgress}
            onReset={resetProgress}
          />
        )}

        {activeTab === 'raiox' && (
          <Suspense
            fallback={
              <div className="py-20 text-center text-sm text-neutral-500">
                Carregando módulo Raio-X Cebraspe...
              </div>
            }
          >
            <RaioXModule
              mainPlatformAnswers={data.answers}
              mainPlatformQuestions={allPlatformQuestions}
            />
          </Suspense>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar — Black & White */}
      <nav
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur-md md:hidden dark:border-neutral-800 dark:bg-neutral-950/95"
        aria-label="Navegação principal"
      >
        <div className="grid h-[62px] grid-cols-6">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'disciplines') setSelectedBloco(null);
                  setActiveMateria(null);
                  setUseAllPoolInSolver(false);
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition ${
                  active
                    ? 'text-black dark:text-white'
                    : 'text-neutral-400 hover:text-neutral-600 dark:text-neutral-500'
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-full bg-black dark:bg-white" />
                )}
                <Icon className="h-[19px] w-[19px]" />
                <span className="truncate">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Full-Screen Zoomable Image Lightbox */}
      <ImageModal src={zoomedImg} onClose={() => setZoomedImg(null)} />
    </div>
  );
}

export default App;
