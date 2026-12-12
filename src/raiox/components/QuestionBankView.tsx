import React, { useMemo, useState } from 'react';
import {
  Search,
  Star,
  Edit3,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Plus,
  History,
  X,
} from 'lucide-react';
import type { RaioXStore } from '../hooks/useRaioXStore';
import {
  DIFICULDADE_LABELS,
  PROFUNDIDADE_LABELS,
  type DificuldadeNivel,
  type ProfundidadeTipo,
  type QuestaoRaioX,
} from '../types';
import { getEffectiveContentDifficulty } from '../engine/difficultyAnalyzer';
import { RaioXEmptyState } from './shared/EmptyState';

interface QuestionBankViewProps {
  store: RaioXStore;
  focusQuestaoId?: string | null;
  onClearFocus?: () => void;
  onGoToUpload: () => void;
}

export const QuestionBankView: React.FC<QuestionBankViewProps> = ({
  store,
  focusQuestaoId,
  onClearFocus,
  onGoToUpload,
}) => {
  const [search, setSearch] = useState('');
  const [discFilter, setDiscFilter] = useState('all');
  const [assuntoFilter, setAssuntoFilter] = useState('all');
  const [anoFilter, setAnoFilter] = useState('all');
  const [difFilter, setDifFilter] = useState('all');
  const [sitFilter, setSitFilter] = useState('all');
  const [preset, setPreset] = useState<'all' | 'recorrentes' | 'dificeis' | 'erradas' | 'favoritas' | 'revisar'>('all');
  const [page, setPage] = useState(1);

  // Respostas na sessão atual
  const [sessionAnswers, setSessionAnswers] = useState<Record<string, string>>({});

  // Modal Revisão Manual
  const [editingQ, setEditingQ] = useState<QuestaoRaioX | null>(null);
  const [revDisc, setRevDisc] = useState('');
  const [revAss, setRevAss] = useState('');
  const [revSub, setRevSub] = useState('');
  const [revGab, setRevGab] = useState('');
  const [revSit, setRevSit] = useState<QuestaoRaioX['situacao']>('valida');
  const [revDif, setRevDif] = useState<DificuldadeNivel>('media');
  const [revEnunciado, setRevEnunciado] = useState('');
  const [revExplicacao, setRevExplicacao] = useState('');
  const [revMotivo, setRevMotivo] = useState('');

  // Criar novo assunto/subassunto rapidamente na revisão
  const [newTopicName, setNewTopicName] = useState('');

  const discMap = useMemo(() => new Map(store.disciplinas.map((d) => [d.id, d.nome])), [store.disciplinas]);
  const assMap = useMemo(() => new Map(store.assuntos.map((a) => [a.id, a.nome])), [store.assuntos]);
  const subMap = useMemo(() => new Map(store.subassuntos.map((s) => [s.id, s.nome])), [store.subassuntos]);
  const clsMap = useMemo(() => new Map(store.classificacoes.map((c) => [c.questaoId, c])), [store.classificacoes]);

  const wrongIds = useMemo(
    () => new Set(store.resolucoes.filter((r) => !r.acertou).map((r) => r.questaoId)),
    [store.resolucoes]
  );

  const topRecorrentesAssuntos = useMemo(
    () => new Set(store.topicStats.slice(0, 10).map((t) => t.assuntoId)),
    [store.topicStats]
  );

  const anos = useMemo(
    () => Array.from(new Set(store.questoes.map((q) => q.ano))).sort((a, b) => b - a),
    [store.questoes]
  );

  const filtered = useMemo(() => {
    if (focusQuestaoId) {
      const target = store.questoes.find((q) => q.id === focusQuestaoId);
      if (target) return [target];
    }

    const qLower = search.trim().toLowerCase();
    return store.questoes.filter((q) => {
      if (store.selectedProvaIds.length > 0 && !store.selectedProvaIds.includes(q.provaId)) return false;
      if (discFilter !== 'all' && q.disciplinaId !== discFilter) return false;
      if (assuntoFilter !== 'all' && q.assuntoId !== assuntoFilter) return false;
      if (anoFilter !== 'all' && String(q.ano) !== anoFilter) return false;
      if (difFilter !== 'all' && getEffectiveContentDifficulty(q) !== difFilter) return false;
      if (sitFilter !== 'all' && q.situacao !== sitFilter) return false;

      if (preset === 'recorrentes' && !topRecorrentesAssuntos.has(q.assuntoId)) return false;
      if (preset === 'dificeis' && getEffectiveContentDifficulty(q) !== 'dificil') return false;
      if (preset === 'erradas' && !wrongIds.has(q.id)) return false;
      if (preset === 'favoritas' && !store.favorites.includes(q.id)) return false;
      if (preset === 'revisar') {
        const conf = clsMap.get(q.id)?.confianca ?? 50;
        if (q.revisadaManualmente || (conf >= 70 && q.situacao !== 'incompleta')) return false;
      }

      if (qLower) {
        const hay = `${q.nomeConcurso} ${q.numeroLabel} ${q.enunciadoOriginal} ${q.comando || ''} ${discMap.get(q.disciplinaId) || ''} ${assMap.get(q.assuntoId) || ''}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [
    focusQuestaoId,
    store.questoes,
    store.selectedProvaIds,
    store.favorites,
    discFilter,
    assuntoFilter,
    anoFilter,
    difFilter,
    sitFilter,
    preset,
    search,
    topRecorrentesAssuntos,
    wrongIds,
    clsMap,
    discMap,
    assMap,
  ]);

  if (store.provas.length === 0) {
    return (
      <RaioXEmptyState
        onGoToUpload={onGoToUpload}
        onImportOfficial5={store.importOfficialPrf5Exams}
        importing={store.processing.active}
      />
    );
  }

  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openReviewModal = (q: QuestaoRaioX) => {
    setEditingQ(q);
    setRevDisc(q.disciplinaId);
    setRevAss(q.assuntoId);
    setRevSub(q.subassuntoId);
    setRevGab(q.gabaritoDefinitivo || q.gabaritoPreliminar || '');
    setRevSit(q.situacao);
    setRevDif(getEffectiveContentDifficulty(q));
    setRevEnunciado(q.enunciadoOriginal);
    setRevExplicacao(q.explicacao || '');
    setRevMotivo('');
  };

  const saveReview = async () => {
    if (!editingQ) return;
    await store.updateQuestionReview(
      editingQ.id,
      {
        disciplinaId: revDisc,
        assuntoId: revAss,
        subassuntoId: revSub,
        gabaritoDefinitivo: revGab.trim().toUpperCase() || undefined,
        situacao: revSit,
        dificuldadeManual: revDif,
        enunciadoOriginal: revEnunciado,
        explicacao: revExplicacao,
      },
      revMotivo
    );
    setEditingQ(null);
  };

  const handleAnswer = async (q: QuestaoRaioX, choice: string) => {
    setSessionAnswers((prev) => ({ ...prev, [q.id]: choice }));
    const gab = (q.gabaritoDefinitivo || q.gabaritoPreliminar || '').toUpperCase();
    if (gab && gab !== 'ANULADA') {
      await store.recordRaioXResolution(q.id, choice, choice.toUpperCase() === gab);
    }
  };

  const assuntosOfFilterDisc =
    discFilter === 'all'
      ? store.assuntos
      : store.assuntos.filter((a) => a.disciplinaId === discFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
            Banco Inteligente de Questões & Revisão Manual
          </h2>
          <p className="text-xs text-neutral-500">
            {filtered.length} questão(ões) encontradas • Enunciados originais preservados • Revisões manuais prevalecem sobre classificações automáticas.
          </p>
        </div>
        {focusQuestaoId && onClearFocus && (
          <button
            onClick={onClearFocus}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold"
          >
            Mostrar todas as questões <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Presets rápidos (Seção 11) */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', 'Todas'],
            ['recorrentes', 'Assuntos Mais Cobrados'],
            ['dificeis', 'Questões Difíceis'],
            ['erradas', `Erradas (${wrongIds.size})`],
            ['favoritas', `Favoritas (${store.favorites.length})`],
            ['revisar', 'Revisão Recomendada'],
          ] as const
        ).map(([id, lbl]) => (
          <button
            key={id}
            onClick={() => {
              setPreset(id);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              preset === id
                ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                : 'border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* Filtros avançados */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-neutral-400" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar no enunciado, lei, número..."
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
          />
        </div>
        <select
          value={discFilter}
          onChange={(e) => {
            setDiscFilter(e.target.value);
            setAssuntoFilter('all');
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
        >
          <option value="all">Todas as Disciplinas</option>
          {store.disciplinas.map((d) => (
            <option key={d.id} value={d.id}>{d.nome}</option>
          ))}
        </select>
        <select
          value={assuntoFilter}
          onChange={(e) => {
            setAssuntoFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
        >
          <option value="all">Todos os Assuntos</option>
          {assuntosOfFilterDisc.map((a) => (
            <option key={a.id} value={a.id}>{a.nome}</option>
          ))}
        </select>
        <select
          value={anoFilter}
          onChange={(e) => {
            setAnoFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
        >
          <option value="all">Todos os Anos</option>
          {anos.map((a) => (
            <option key={a} value={String(a)}>{a}</option>
          ))}
        </select>
        <select
          value={difFilter}
          onChange={(e) => {
            setDifFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
        >
          <option value="all">Todas Dificuldades</option>
          <option value="facil">Fácil (Conteúdo)</option>
          <option value="media">Média (Conteúdo)</option>
          <option value="dificil">Difícil (Conteúdo)</option>
        </select>
      </div>

      {/* Lista de Questões */}
      <div className="space-y-4">
        {pageItems.map((q) => {
          const cls = clsMap.get(q.id);
          const gab = (q.gabaritoDefinitivo || q.gabaritoPreliminar || '').toUpperCase();
          const selected = sessionAnswers[q.id];
          const isFav = store.favorites.includes(q.id);
          const dif = getEffectiveContentDifficulty(q);

          return (
            <div
              key={q.id}
              className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5 space-y-3"
            >
              {/* Cabeçalho metadados */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 font-bold">
                    {q.origemQuestao === 'oficial' ? 'ORIGINAL' : 'INÉDITA IA'} • {q.nomeConcurso} Q{q.numeroLabel}
                  </span>
                  <span className="px-2 py-0.5 rounded border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300">
                    {q.bancaOriginal} • p.{q.paginaOrigem}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 font-medium">
                    {DIFICULDADE_LABELS[dif]}
                  </span>
                  {cls && (
                    <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
                      {q.revisadaManualmente ? 'Revisão Manual (100%)' : `Classif. ${cls.confianca}%`}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => store.toggleFavorite(q.id)}
                    className={`p-1.5 rounded-lg border ${
                      isFav
                        ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 border-neutral-900 dark:border-white'
                        : 'border-neutral-300 dark:border-neutral-700 text-neutral-500'
                    }`}
                    title="Favoritar questão"
                  >
                    <Star className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => openReviewModal(q)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Revisar
                  </button>
                </div>
              </div>

              {/* Taxonomia 3 níveis */}
              <div className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
                {discMap.get(q.disciplinaId) || q.disciplinaId} › {assMap.get(q.assuntoId) || 'Geral'} ›{' '}
                {subMap.get(q.subassuntoId) || q.conteudoEspecifico}
                {q.disciplinasSecundarias.length > 0 && (
                  <span className="ml-2 text-neutral-500">
                    (Interdisciplinar: {q.disciplinasSecundarias.map((id) => discMap.get(id) || id).join(', ')})
                  </span>
                )}
              </div>

              {q.comando && (
                <p className="text-xs italic text-neutral-600 dark:text-neutral-400 border-l-2 border-neutral-300 dark:border-neutral-700 pl-3">
                  {q.comando}
                </p>
              )}

              <p className="text-sm text-neutral-900 dark:text-neutral-100 leading-relaxed">
                {q.enunciadoOriginal}
              </p>

              {/* Resolução interativa */}
              {q.formato === 'multipla_escolha' && q.alternativas && q.alternativas.length > 0 ? (
                <div className="space-y-1.5 pt-1">
                  {q.alternativas.map((alt) => {
                    const isSel = selected === alt.letra;
                    return (
                      <button
                        key={alt.letra}
                        onClick={() => handleAnswer(q, alt.letra)}
                        className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition ${
                          isSel
                            ? 'border-neutral-900 dark:border-white bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 font-semibold'
                            : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
                        }`}
                      >
                        <strong>{alt.letra})</strong> {alt.texto}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-2 pt-1">
                  {(['CERTO', 'ERRADO'] as const).map((opt) => (
                    <button
                      key={opt}
                      onClick={() => handleAnswer(q, opt)}
                      className={`px-4 py-2 rounded-xl border text-xs font-bold transition ${
                        selected === opt
                          ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 border-neutral-900 dark:border-white'
                          : 'border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              {/* Feedback pós-resposta */}
              {selected && (
                <div className="p-3.5 rounded-xl bg-neutral-100 dark:bg-neutral-800/80 text-xs space-y-1.5">
                  {gab ? (
                    <div className="flex items-center gap-2 font-bold">
                      {selected === gab ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Correto! Gabarito oficial: {gab}</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 text-red-600" />
                          <span>Incorreto. Sua marcação: {selected} | Gabarito oficial: {gab}</span>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="text-neutral-700 dark:text-neutral-300 font-medium">
                      Resposta registrada ({selected}). Associe o gabarito desta prova em “Provas e Documentos” ou informe na aba “Revisar” para correção automática.
                    </div>
                  )}
                  <div className="text-neutral-600 dark:text-neutral-300">
                    <strong>Conteúdo exigido:</strong> {assMap.get(q.assuntoId)} › {q.conteudoEspecifico}
                  </div>
                  <div className="text-neutral-600 dark:text-neutral-300">
                    <strong>Profundidade:</strong> {q.profundidade.map((p) => PROFUNDIDADE_LABELS[p]).join(' • ')}
                  </div>
                  {q.dispositivosLegais.length > 0 && (
                    <div className="text-neutral-600 dark:text-neutral-300">
                      <strong>Referências legais:</strong> {q.dispositivosLegais.join('; ')}
                    </div>
                  )}
                  {q.explicacao && (
                    <div className="text-neutral-800 dark:text-neutral-200 pt-1 border-t border-neutral-200 dark:border-neutral-700">
                      <strong>Comentário:</strong> {q.explicacao}
                    </div>
                  )}
                </div>
              )}

              {q.alertaDesatualizacao?.potencialmenteDesatualizada && (
                <div className="flex items-start gap-2 text-xs p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{q.alertaDesatualizacao.motivo}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Paginação */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs">
          <button
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 disabled:opacity-40"
          >
            Anterior
          </button>
          <span className="text-neutral-500">
            Página {safePage} de {totalPages}
          </span>
          <button
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 disabled:opacity-40"
          >
            Próxima
          </button>
        </div>
      )}

      {/* Modal Revisão Manual de Questão (Seção 4.5) */}
      {editingQ && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                  Revisão Manual — {editingQ.nomeConcurso} Q{editingQ.numeroLabel}
                </h3>
                <p className="text-[11px] text-neutral-500">
                  Alterações manuais têm prioridade absoluta e ficam registradas no histórico de auditoria.
                </p>
              </div>
              <button onClick={() => setEditingQ(null)} className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-neutral-500 mb-1">Disciplina</label>
                <select
                  value={revDisc}
                  onChange={(e) => {
                    const nd = e.target.value;
                    setRevDisc(nd);
                    const firstA = store.assuntos.find((a) => a.disciplinaId === nd);
                    setRevAss(firstA?.id || '');
                    const firstS = store.subassuntos.find((s) => s.assuntoId === firstA?.id);
                    setRevSub(firstS?.id || '');
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                >
                  {store.disciplinas.map((d) => (
                    <option key={d.id} value={d.id}>{d.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-neutral-500 mb-1">Assunto</label>
                <select
                  value={revAss}
                  onChange={(e) => {
                    const na = e.target.value;
                    setRevAss(na);
                    const firstS = store.subassuntos.find((s) => s.assuntoId === na);
                    setRevSub(firstS?.id || '');
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                >
                  {store.assuntos
                    .filter((a) => a.disciplinaId === revDisc)
                    .map((a) => (
                      <option key={a.id} value={a.id}>{a.nome}</option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-neutral-500 mb-1">Subassunto</label>
                <select
                  value={revSub}
                  onChange={(e) => setRevSub(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                >
                  <option value="">(Geral do Assunto)</option>
                  {store.subassuntos
                    .filter((s) => s.assuntoId === revAss)
                    .map((s) => (
                      <option key={s.id} value={s.id}>{s.nome}</option>
                    ))}
                </select>
              </div>
            </div>

            {/* Criar novo assunto rapidamente */}
            <div className="flex gap-2 items-center text-xs">
              <input
                value={newTopicName}
                onChange={(e) => setNewTopicName(e.target.value)}
                placeholder="Criar novo assunto nesta disciplina..."
                className="flex-1 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newTopicName.trim() || !revDisc) return;
                  const newId = await store.addAssunto(revDisc, newTopicName, [newTopicName.toLowerCase()]);
                  setRevAss(newId);
                  setNewTopicName('');
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Novo Assunto
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-neutral-500 mb-1">Gabarito Definitivo</label>
                <input
                  value={revGab}
                  onChange={(e) => setRevGab(e.target.value)}
                  placeholder="CERTO / ERRADO / A..E / ANULADA"
                  className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block text-neutral-500 mb-1">Situação</label>
                <select
                  value={revSit}
                  onChange={(e) => setRevSit(e.target.value as QuestaoRaioX['situacao'])}
                  className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                >
                  <option value="valida">Válida</option>
                  <option value="pendente_gabarito">Pendente de gabarito</option>
                  <option value="anulada">Anulada</option>
                  <option value="alterada">Gabarito alterado</option>
                  <option value="incompleta">Incompleta (excluir das estatísticas)</option>
                </select>
              </div>
              <div>
                <label className="block text-neutral-500 mb-1">Dificuldade (Manual)</label>
                <select
                  value={revDif}
                  onChange={(e) => setRevDif(e.target.value as DificuldadeNivel)}
                  className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                >
                  <option value="facil">Fácil</option>
                  <option value="media">Média</option>
                  <option value="dificil">Difícil</option>
                </select>
              </div>
            </div>

            <div className="text-xs space-y-2">
              <div>
                <label className="block text-neutral-500 mb-1">Texto extraído (corrigir apenas se houver erro de OCR/extração)</label>
                <textarea
                  rows={3}
                  value={revEnunciado}
                  onChange={(e) => setRevEnunciado(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block text-neutral-500 mb-1">Comentário / Fundamentação da Questão</label>
                <textarea
                  rows={2}
                  value={revExplicacao}
                  onChange={(e) => setRevExplicacao(e.target.value)}
                  placeholder="Explique o motivo do gabarito, dispositivo legal ou armadilha..."
                  className="w-full p-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block text-neutral-500 mb-1">Motivo da revisão (opcional — salvo no histórico)</label>
                <input
                  value={revMotivo}
                  onChange={(e) => setRevMotivo(e.target.value)}
                  placeholder="Ex.: Reclassificada para Teoria do Crime conforme exigência principal"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent"
                />
              </div>
            </div>

            {/* Histórico de alterações da questão */}
            {store.revisoes.some((r) => r.questaoId === editingQ.id) && (
              <div className="rounded-xl bg-neutral-50 dark:bg-neutral-950 p-3 text-[11px] space-y-1 max-h-32 overflow-y-auto">
                <div className="font-bold flex items-center gap-1 text-neutral-700 dark:text-neutral-300">
                  <History className="w-3.5 h-3.5" /> Histórico de Alterações Manuais
                </div>
                {store.revisoes
                  .filter((r) => r.questaoId === editingQ.id)
                  .map((r) => (
                    <div key={r.id} className="text-neutral-500">
                      [{new Date(r.timestamp).toLocaleDateString('pt-BR')}] <strong>{r.campo}</strong>: “{r.valorAnterior}” → “{r.valorNovo}”
                    </div>
                  ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setEditingQ(null)}
                className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium"
              >
                Cancelar
              </button>
              <button
                onClick={saveReview}
                className="px-4 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold"
              >
                Salvar Revisão Manual
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
