import React, { useState } from 'react';
import {
  FileUp,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Database,
  Download,
  Upload,
  FileText,
  KeyRound,
  History,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { RaioXStore } from '../hooks/useRaioXStore';

interface ExamsManagerViewProps {
  store: RaioXStore;
}

export const ExamsManagerView: React.FC<ExamsManagerViewProps> = ({ store }) => {
  const [showForm, setShowForm] = useState(false);
  const [nomeConcurso, setNomeConcurso] = useState('PRF 2021');
  const [ano, setAno] = useState(2021);
  const [instituicao, setInstituicao] = useState('Polícia Rodoviária Federal (MJSP)');
  const [bancaOriginal, setBancaOriginal] = useState('CEBRASPE');
  const [cargo, setCargo] = useState('Policial Rodoviário Federal');
  const [tipoProva, setTipoProva] = useState('Objetiva (Certo/Errado)');
  const [formatoQuestoes, setFormatoQuestoes] = useState<'certo_errado' | 'multipla_escolha' | 'misto'>('certo_errado');
  const [quantidadeTotalQuestoes, setQuantidadeTotalQuestoes] = useState(120);
  const [observacoes, setObservacoes] = useState('');
  const [enableOcr, setEnableOcr] = useState(true);

  // Modal colar gabarito
  const [gabModalProvaId, setGabModalProvaId] = useState<string | null>(null);
  const [gabModalTipo, setGabModalTipo] = useState<'gabarito_preliminar' | 'gabarito_definitivo'>('gabarito_definitivo');
  const [gabPasteText, setGabPasteText] = useState('');

  // Qualidade expandida e visualizador de documento
  const [expandedQualityId, setExpandedQualityId] = useState<string | null>(null);
  const [viewingDocId, setViewingDocId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomeConcurso.trim()) return;
    await store.createProva({
      nomeConcurso,
      ano,
      instituicao,
      bancaOriginal,
      cargo,
      tipoProva,
      formatoQuestoes,
      quantidadeTotalQuestoes,
      observacoes,
    });
    setShowForm(false);
    setObservacoes('');
  };

  const handlePasteGabaritoSubmit = async () => {
    if (!gabModalProvaId || !gabPasteText.trim()) return;
    await store.applyGabaritoEntries(gabModalProvaId, gabModalTipo, gabPasteText);
    setGabModalProvaId(null);
    setGabPasteText('');
  };

  const viewingDoc = store.documentos.find((d) => d.id === viewingDocId);

  return (
    <div className="space-y-6">
      {/* Barra superior de ações */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
            Provas, Gabaritos e Documentos
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Cadastre concursos, envie PDFs/DOCX/TXT (com OCR automático para digitalizados), associe gabaritos e audite a qualidade da extração.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => store.importOfficialPrf5Exams()}
            disabled={store.processing.active}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            <Database className="w-3.5 h-3.5" />
            Importar 5 Provas PRF (2002–2019)
          </button>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <Plus className="w-3.5 h-3.5" />
            Nova Prova
          </button>
          <button
            onClick={store.doExportBackup}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            title="Exportar backup completo do Raio-X (JSON)"
          >
            <Download className="w-3.5 h-3.5" />
            Backup
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Restaurar
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) store.doImportBackup(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {/* Opção de OCR */}
      <label className="inline-flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
        <input
          type="checkbox"
          checked={enableOcr}
          onChange={(e) => setEnableOcr(e.target.checked)}
          className="rounded border-neutral-400"
        />
        Ativar OCR automático em português (Tesseract.js) quando o PDF contiver páginas digitalizadas/imagem
      </label>

      {/* Formulário de Nova Prova */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
            Cadastrar Nova Prova / Concurso
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-neutral-500 mb-1">Nome do concurso *</label>
              <input
                value={nomeConcurso}
                onChange={(e) => setNomeConcurso(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-neutral-500 mb-1">Ano *</label>
              <input
                type="number"
                value={ano}
                onChange={(e) => setAno(Number(e.target.value))}
                required
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-neutral-500 mb-1">Banca (nomenclatura original)</label>
              <input
                value={bancaOriginal}
                onChange={(e) => setBancaOriginal(e.target.value)}
                placeholder="Ex.: CESPE/UnB ou CEBRASPE"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-neutral-500 mb-1">Qtd. esperada de questões</label>
              <input
                type="number"
                value={quantidadeTotalQuestoes}
                onChange={(e) => setQuantidadeTotalQuestoes(Number(e.target.value))}
                min={1}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-neutral-500 mb-1">Instituição</label>
              <input
                value={instituicao}
                onChange={(e) => setInstituicao(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-neutral-500 mb-1">Cargo</label>
              <input
                value={cargo}
                onChange={(e) => setCargo(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-neutral-500 mb-1">Tipo de prova</label>
              <input
                value={tipoProva}
                onChange={(e) => setTipoProva(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-neutral-500 mb-1">Formato das questões</label>
              <select
                value={formatoQuestoes}
                onChange={(e) => setFormatoQuestoes(e.target.value as 'certo_errado' | 'multipla_escolha' | 'misto')}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
              >
                <option value="certo_errado">Certo / Errado</option>
                <option value="multipla_escolha">Múltipla Escolha (A–E)</option>
                <option value="misto">Misto</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-neutral-500 mb-1">Observações</label>
            <input
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Ex.: Caderno Tipo 1, retificações relevantes..."
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-xs text-neutral-900 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold"
            >
              Salvar Cadastro
            </button>
          </div>
        </form>
      )}

      {/* Lista de Provas Cadastradas */}
      {store.provas.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 p-8 text-center text-sm text-neutral-500">
          Nenhuma prova cadastrada ainda. Clique em <strong>“Importar 5 Provas PRF (2002–2019)”</strong> acima para carregar imediatamente as provas oficiais que você enviou, ou clique em <strong>“Nova Prova”</strong> para subir outros arquivos PDF/DOCX/TXT.
        </div>
      ) : (
        <div className="space-y-4">
          {store.provas.map((prova) => {
            const qCount = store.questoes.filter((q) => q.provaId === prova.id).length;
            const gabCount = store.gabaritos.filter((g) => g.provaId === prova.id).length;
            const docs = store.documentos.filter((d) => d.provaId === prova.id);
            const qual = prova.qualidade;
            const expanded = expandedQualityId === prova.id;

            return (
              <div
                key={prova.id}
                className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                        {prova.nomeConcurso}
                      </h3>
                      <span className="px-2 py-0.5 rounded bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-[11px] font-semibold">
                        {prova.bancaOriginal}
                      </span>
                      <span className="px-2 py-0.5 rounded border border-neutral-300 dark:border-neutral-700 text-[11px] text-neutral-600 dark:text-neutral-300">
                        {prova.tipoProva}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-[11px] font-medium text-neutral-800 dark:text-neutral-200">
                        {prova.status === 'validada' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <AlertTriangle className="w-3 h-3" />
                        )}
                        Status: {prova.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 mt-1">
                      {prova.instituicao} • Cargo: {prova.cargo} • Extraídas: <strong>{qCount}/{prova.quantidadeTotalQuestoes}</strong> • Gabaritos associados: <strong>{gabCount}</strong>
                    </p>
                    {prova.observacoes && (
                      <p className="text-[11px] text-neutral-500 mt-1">{prova.observacoes}</p>
                    )}
                  </div>

                  {/* Ações de upload e gabarito */}
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold cursor-pointer hover:opacity-90">
                      <FileUp className="w-3.5 h-3.5" />
                      {prova.documentoProvaId ? 'Substituir Prova' : 'Enviar Prova (PDF/DOCX/TXT)'}
                      <input
                        type="file"
                        accept=".pdf,.docx,.txt"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) store.uploadProvaDocument(prova.id, f, enableOcr);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-800">
                      <KeyRound className="w-3.5 h-3.5" />
                      Gab. Preliminar
                      <input
                        type="file"
                        accept=".pdf,.docx,.txt"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) store.uploadGabaritoDocument(prova.id, 'gabarito_preliminar', f);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-800">
                      <KeyRound className="w-3.5 h-3.5" />
                      Gab. Definitivo
                      <input
                        type="file"
                        accept=".pdf,.docx,.txt"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) store.uploadGabaritoDocument(prova.id, 'gabarito_definitivo', f);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <button
                      onClick={() => {
                        setGabModalProvaId(prova.id);
                        setGabPasteText('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      Colar Gabarito
                    </button>

                    <button
                      onClick={() => {
                        if (window.confirm(`Excluir "${prova.nomeConcurso}" e todas as suas questões e documentos?`)) {
                          store.deleteProva(prova.id);
                        }
                      }}
                      className="p-1.5 rounded-lg text-neutral-500 hover:text-red-600 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                      title="Excluir prova"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Documentos vinculados */}
                {docs.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {docs.map((doc) => (
                      <button
                        key={doc.id}
                        onClick={() => setViewingDocId(doc.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-[11px] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                      >
                        <FileText className="w-3 h-3" />
                        <span>{doc.tipo.replace('_', ' ')}: {doc.nomeArquivo} ({doc.totalPaginas} p.)</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Relatório de Qualidade da Extração (Seção 3.3) */}
                {qual && (
                  <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/60 p-3.5">
                    <button
                      onClick={() => setExpandedQualityId(expanded ? null : prova.id)}
                      className="w-full flex items-center justify-between text-xs font-semibold text-neutral-900 dark:text-white"
                    >
                      <span className="flex items-center gap-2">
                        Relatório de Qualidade da Extração — Score: {qual.scoreQualidade}/100
                        {qual.questoesIncompletas.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 text-[10px]">
                            {qual.questoesIncompletas.length} incompleta(s) excluída(s)
                          </span>
                        )}
                      </span>
                      {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>

                    {expanded && (
                      <div className="mt-3 pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2 text-xs">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div>Páginas: <strong>{qual.paginasProcessadas}/{qual.totalPaginas}</strong></div>
                          <div>Páginas OCR: <strong>{qual.paginasComOcr.length}</strong></div>
                          <div>Extraídas: <strong>{qual.questoesExtraidas}/{qual.questoesEsperadas}</strong></div>
                          <div>Anuladas / Alteradas: <strong>{qual.questoesAnuladas} / {qual.questoesAlteradas}</strong></div>
                        </div>
                        {qual.alertas.length > 0 && (
                          <ul className="list-disc pl-4 space-y-1 text-neutral-600 dark:text-neutral-400">
                            {qual.alertas.map((a, idx) => (
                              <li key={idx}>{a}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Histórico de Processamento */}
      {store.historico.length > 0 && (
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 mb-3">
            <History className="w-4 h-4" />
            Histórico de Processamento ({store.historico.length} eventos)
          </h3>
          <div className="max-h-56 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
            {store.historico.slice(0, 25).map((h) => (
              <div key={h.id} className="py-2 flex items-start justify-between gap-3">
                <div>
                  <span className="font-semibold uppercase text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 mr-2">
                    {h.acao}
                  </span>
                  <span className="text-neutral-800 dark:text-neutral-200">{h.detalhes}</span>
                </div>
                <span className="shrink-0 text-[11px] text-neutral-400">
                  {new Date(h.timestamp).toLocaleString('pt-BR')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal Colar Gabarito */}
      {gabModalProvaId && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
              Colar Gabarito Oficial (Texto / Tabela Cebraspe)
            </h3>
            <div className="flex gap-2 text-xs">
              <button
                onClick={() => setGabModalTipo('gabarito_preliminar')}
                className={`px-3 py-1.5 rounded-lg font-semibold ${
                  gabModalTipo === 'gabarito_preliminar'
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                    : 'border border-neutral-300 dark:border-neutral-700'
                }`}
              >
                Preliminar
              </button>
              <button
                onClick={() => setGabModalTipo('gabarito_definitivo')}
                className={`px-3 py-1.5 rounded-lg font-semibold ${
                  gabModalTipo === 'gabarito_definitivo'
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                    : 'border border-neutral-300 dark:border-neutral-700'
                }`}
              >
                Definitivo
              </button>
            </div>
            <textarea
              rows={7}
              value={gabPasteText}
              onChange={(e) => setGabPasteText(e.target.value)}
              placeholder={'Cole a tabela oficial do Cebraspe ou pares como:\n1 C, 2 E, 3 C, 4 X, 5 E...\nou\nItem 1 2 3 4 5\nGabarito C E C X E'}
              className="w-full p-3 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-transparent text-xs font-mono text-neutral-900 dark:text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setGabModalProvaId(null)}
                className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-medium"
              >
                Cancelar
              </button>
              <button
                onClick={handlePasteGabaritoSubmit}
                className="px-4 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold"
              >
                Processar e Vincular Gabarito
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Visualizador de Documento */}
      {viewingDoc && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[80vh] rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex flex-col">
            <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white">{viewingDoc.nomeArquivo}</h4>
                <p className="text-[11px] text-neutral-500">
                  Tipo: {viewingDoc.tipo} • Páginas: {viewingDoc.totalPaginas} • Hash: {viewingDoc.hashConteudo.slice(0, 16)}...
                </p>
              </div>
              <button
                onClick={() => setViewingDocId(null)}
                className="px-3 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs"
              >
                Fechar
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3 text-xs">
              {viewingDoc.paginasTexto.length === 0 ? (
                <p className="text-neutral-500">
                  Documento importado em formato estruturado (questões disponíveis diretamente no Banco de Questões).
                </p>
              ) : (
                viewingDoc.paginasTexto.map((p) => (
                  <div key={p.pagina} className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800">
                    <div className="font-semibold mb-1 text-neutral-700 dark:text-neutral-300">
                      Página {p.pagina} {p.usouOcr ? `(OCR ${p.confiancaOcr}%)` : '(Texto nativo)'} — {p.caracteres} caracteres
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-neutral-600 dark:text-neutral-400">
                      {p.texto.slice(0, 2000)}
                    </pre>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
