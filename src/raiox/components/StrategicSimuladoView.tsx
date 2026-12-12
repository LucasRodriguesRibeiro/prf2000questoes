import React, { useState } from 'react';
import { Play, Trash2, CheckCircle2, ClipboardList, ArrowLeft } from 'lucide-react';
import type { RaioXStore } from '../hooks/useRaioXStore';
import type { SimuladoRaioX } from '../types';
import { RaioXEmptyState } from './shared/EmptyState';

interface StrategicSimuladoViewProps {
  store: RaioXStore;
  onGoToUpload: () => void;
}

export const StrategicSimuladoView: React.FC<StrategicSimuladoViewProps> = ({
  store,
  onGoToUpload,
}) => {
  const [modo, setModo] = useState<SimuladoRaioX['modo']>('recorrentes');
  const [titulo, setTitulo] = useState('Simulado Estratégico — Assuntos Mais Recorrentes');
  const [quantidade, setQuantidade] = useState(20);
  const [disciplinaId, setDisciplinaId] = useState(store.disciplinas[0]?.id || 'legislacao-de-transito');
  const [assuntoId, setAssuntoId] = useState(store.assuntos[0]?.id || '');
  const [provaReferenciaId, setProvaReferenciaId] = useState(store.provas[0]?.id || '');
  const [somenteComGabarito, setSomenteComGabarito] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  // Simulado em execução
  const [activeSimId, setActiveSimId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  if (store.provas.length === 0) {
    return (
      <RaioXEmptyState
        onGoToUpload={onGoToUpload}
        onImportOfficial5={store.importOfficialPrf5Exams}
        importing={store.processing.active}
      />
    );
  }

  const handleCreate = async () => {
    setAviso(null);
    const res = await store.createStrategicSimulado({
      titulo,
      modo,
      quantidade,
      disciplinaId: modo === 'disciplina' ? disciplinaId : undefined,
      assuntoId: modo === 'assunto' ? assuntoId : undefined,
      provaReferenciaId: modo === 'espelho_prova' ? provaReferenciaId || store.provas[0]?.id : undefined,
      somenteComGabarito,
      incluirIneditasIA: false,
      selectedProvaIds: store.selectedProvaIds.length > 0 ? store.selectedProvaIds : undefined,
    });
    if (res.aviso) setAviso(res.aviso);
    if (res.itens.length > 0) {
      setActiveSimId(res.simulado.id);
      setAnswers({});
    }
  };

  // Tela de execução de simulado ativo
  if (activeSimId) {
    const sim = store.simulados.find((s) => s.id === activeSimId);
    const items = store.simuladosQuestoes
      .filter((sq) => sq.simuladoId === activeSimId)
      .sort((a, b) => a.ordem - b.ordem);
    const qMap = new Map(store.questoes.map((q) => [q.id, q]));

    if (!sim) {
      setActiveSimId(null);
      return null;
    }

    const finished = Boolean(sim.finalizadoEm);

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              onClick={() => setActiveSimId(null)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-500 hover:text-neutral-900 dark:hover:text-white mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Voltar ao Gerador
            </button>
            <h2 className="text-lg font-bold text-neutral-900 dark:text-white">{sim.titulo}</h2>
            <p className="text-xs text-neutral-500">
              {items.length} questões • Origem rigorosamente identificada em cada item (QUESTÃO ORIGINAL vs. INÉDITA)
            </p>
          </div>
          {!finished && (
            <button
              onClick={() => store.finalizeSimulado(sim.id, answers)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-bold"
            >
              <CheckCircle2 className="w-4 h-4" /> Finalizar e Corrigir Simulado
            </button>
          )}
        </div>

        {finished && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
              <div className="text-[11px] text-neutral-500">Acertos</div>
              <div className="text-2xl font-extrabold text-emerald-600">{sim.acertos ?? 0}</div>
            </div>
            <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
              <div className="text-[11px] text-neutral-500">Erros</div>
              <div className="text-2xl font-extrabold text-red-600">{sim.erros ?? 0}</div>
            </div>
            <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
              <div className="text-[11px] text-neutral-500">Em branco</div>
              <div className="text-2xl font-extrabold text-neutral-700 dark:text-neutral-300">{sim.brancos ?? 0}</div>
            </div>
            <div className="p-4 rounded-xl border border-neutral-900 dark:border-white bg-neutral-900 dark:bg-white text-white dark:text-neutral-950">
              <div className="text-[11px] opacity-80">Nota Líquida Cebraspe (A − E)</div>
              <div className="text-2xl font-extrabold">{sim.notaLiquida ?? 0}</div>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {items.map((sq) => {
            const q = qMap.get(sq.questaoId);
            if (!q) return null;
            const userAns = finished ? sq.respostaUsuario : answers[q.id];
            const gab = q.gabaritoDefinitivo || q.gabaritoPreliminar;

            return (
              <div
                key={sq.id}
                className="p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-neutral-900 dark:text-white">#{sq.ordem}</span>
                    <span className="px-2 py-0.5 rounded bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-[10px] font-bold">
                      {q.origemQuestao === 'oficial'
                        ? `QUESTÃO ORIGINAL • ${q.nomeConcurso} • Q${q.numeroLabel}`
                        : 'QUESTÃO INÉDITA (ESTILO CEBRASPE)'}
                    </span>
                  </div>
                  {finished && (
                    <span className="font-bold">
                      Gabarito: {gab || 'Pendente'}
                    </span>
                  )}
                </div>

                {q.comando && (
                  <p className="text-xs italic text-neutral-500 border-l-2 border-neutral-300 dark:border-neutral-700 pl-2">
                    {q.comando}
                  </p>
                )}

                <p className="text-sm text-neutral-900 dark:text-neutral-100 leading-relaxed">
                  {q.enunciadoOriginal}
                </p>

                {q.formato === 'multipla_escolha' && q.alternativas && q.alternativas.length > 0 ? (
                  <div className="space-y-1.5">
                    {q.alternativas.map((alt) => (
                      <button
                        key={alt.letra}
                        disabled={finished}
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [q.id]: prev[q.id] === alt.letra ? '' : alt.letra,
                          }))
                        }
                        className={`w-full text-left px-3 py-2 rounded-xl border text-xs ${
                          userAns === alt.letra
                            ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 border-neutral-900 dark:border-white font-semibold'
                            : 'border-neutral-200 dark:border-neutral-800'
                        }`}
                      >
                        <strong>{alt.letra})</strong> {alt.texto}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex gap-2">
                    {(['CERTO', 'ERRADO'] as const).map((opt) => (
                      <button
                        key={opt}
                        disabled={finished}
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [q.id]: prev[q.id] === opt ? '' : opt,
                          }))
                        }
                        className={`px-4 py-1.5 rounded-xl border text-xs font-bold ${
                          userAns === opt
                            ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 border-neutral-900 dark:border-white'
                            : 'border-neutral-300 dark:border-neutral-700'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                    {!finished && userAns && (
                      <button
                        onClick={() =>
                          setAnswers((prev) => {
                            const next = { ...prev };
                            delete next[q.id];
                            return next;
                          })
                        }
                        className="px-3 py-1.5 rounded-xl text-xs text-neutral-500 hover:underline"
                      >
                        Deixar em branco
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Tela de configuração & histórico de simulados
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
          Gerador de Simulados Estratégicos
        </h2>
        <p className="text-xs text-neutral-500">
          Monte simulados baseados na distribuição real da PRF, nos assuntos mais recorrentes, nas questões difíceis ou nos seus erros.
        </p>
      </div>

      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-neutral-500 mb-1">Modo do Simulado</label>
            <select
              value={modo}
              onChange={(e) => {
                const m = e.target.value as SimuladoRaioX['modo'];
                setModo(m);
                const labels: Record<SimuladoRaioX['modo'], string> = {
                  recorrentes: 'Simulado Estratégico — Assuntos Mais Recorrentes',
                  completo: 'Simulado Completo PRF (Proporcional)',
                  espelho_prova: 'Simulado Espelho de Prova Anterior',
                  disciplina: 'Simulado Focado por Disciplina',
                  assunto: 'Simulado Focado por Assunto',
                  dificeis: 'Simulado de Questões Difíceis',
                  revisao_erros: 'Simulado de Revisão dos Meus Erros',
                };
                setTitulo(labels[m]);
              }}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
            >
              <option value="recorrentes">Concentração nos Assuntos Recorrentes</option>
              <option value="espelho_prova">Espelho de Prova Anterior</option>
              <option value="completo">Simulado Completo</option>
              <option value="disciplina">Por Disciplina</option>
              <option value="assunto">Por Assunto</option>
              <option value="dificeis">Questões Difíceis</option>
              <option value="revisao_erros">Revisão de Erros</option>
            </select>
          </div>

          <div>
            <label className="block text-neutral-500 mb-1">Título</label>
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-transparent"
            />
          </div>

          <div>
            <label className="block text-neutral-500 mb-1">Quantidade de Questões</label>
            <input
              type="number"
              min={5}
              max={120}
              value={quantidade}
              onChange={(e) => setQuantidade(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-transparent"
            />
          </div>

          {modo === 'disciplina' && (
            <div>
              <label className="block text-neutral-500 mb-1">Disciplina</label>
              <select
                value={disciplinaId}
                onChange={(e) => setDisciplinaId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
              >
                {store.disciplinas.map((d) => (
                  <option key={d.id} value={d.id}>{d.nome}</option>
                ))}
              </select>
            </div>
          )}

          {modo === 'assunto' && (
            <div className="sm:col-span-2">
              <label className="block text-neutral-500 mb-1">Assunto</label>
              <select
                value={assuntoId}
                onChange={(e) => setAssuntoId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
              >
                {store.assuntos.map((a) => (
                  <option key={a.id} value={a.id}>{a.nome}</option>
                ))}
              </select>
            </div>
          )}

          {modo === 'espelho_prova' && (
            <div>
              <label className="block text-neutral-500 mb-1">Prova Referência</label>
              <select
                value={provaReferenciaId}
                onChange={(e) => setProvaReferenciaId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
              >
                {store.provas.map((p) => (
                  <option key={p.id} value={p.id}>{p.nomeConcurso} ({p.tipoProva})</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <label className="inline-flex items-center gap-2 text-neutral-600 dark:text-neutral-400">
          <input
            type="checkbox"
            checked={somenteComGabarito}
            onChange={(e) => setSomenteComGabarito(e.target.checked)}
          />
          Incluir somente questões que já possuam gabarito oficial associado
        </label>

        {aviso && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200">
            {aviso}
          </div>
        )}

        <div className="flex justify-end">
          <button
            onClick={handleCreate}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 font-bold hover:opacity-90"
          >
            <Play className="w-4 h-4" /> Gerar e Iniciar Simulado
          </button>
        </div>
      </div>

      {/* Histórico de simulados */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5 space-y-3">
        <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
          <ClipboardList className="w-4 h-4" /> Histórico de Simulados ({store.simulados.length})
        </h3>
        {store.simulados.length === 0 ? (
          <p className="text-xs text-neutral-500">Nenhum simulado gerado ainda.</p>
        ) : (
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
            {store.simulados.map((s) => (
              <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-neutral-900 dark:text-white">{s.titulo}</div>
                  <div className="text-[11px] text-neutral-500">
                    {s.totalQuestoes} questões • {new Date(s.criadoEm).toLocaleString('pt-BR')}
                    {s.finalizadoEm
                      ? ` • Acertos: ${s.acertos} | Erros: ${s.erros} | Nota Líquida: ${s.notaLiquida}`
                      : ' • Em andamento'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveSimId(s.id)}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    {s.finalizadoEm ? 'Revisar' : 'Continuar'}
                  </button>
                  <button
                    onClick={() => store.deleteSimulado(s.id)}
                    className="p-1.5 text-neutral-500 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
