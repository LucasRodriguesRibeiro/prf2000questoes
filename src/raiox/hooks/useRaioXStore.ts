import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AnswerRecord, Question } from '../../types';
import {
  dbClearAll,
  dbDelete,
  dbDeleteByIndex,
  dbGetAll,
  dbPut,
  dbPutMany,
  deleteProvaCascade,
  exportRaioXBackup,
  importRaioXBackup,
} from '../db/raioxDb';
import { getInitialTaxonomy } from '../db/seedTaxonomy';
import { parseGabaritoText } from '../engine/answerKeyParser';
import { analyzeBankBehavior, buildAuditableTrapsCatalog } from '../engine/behaviorAnalyzer';
import { applyClassificationPreservingManual } from '../engine/classifierEngine';
import { analyzeDifficulty } from '../engine/difficultyAnalyzer';
import { extractDocumentContent } from '../engine/documentExtractor';
import {
  buildOfficialPrfEditalTemplate,
  crossEditalWithHistoricalQuestions,
  parseEditalFromText,
} from '../engine/editalMatcher';
import { analyzeLegislationAndJurisprudence } from '../engine/legislationAnalyzer';
import { buildExtractionQualityReport } from '../engine/qualityValidator';
import { parseQuestionsFromPages } from '../engine/questionParser';
import {
  generateStrategicSimulado,
  type SimuladoGeneratorConfig,
} from '../engine/simuladoGenerator';
import {
  computeDisciplineStats,
  computeExamComparison,
  computeOverviewMetrics,
  computeTopicRankings,
  filterOfficialValidatedQuestions,
  generateAutomaticInsights,
} from '../engine/statsEngine';
import { computeStudyIntelligence } from '../engine/studyIntelligence';
import type {
  ArmadilhaRegistro,
  AssuntoRaioX,
  Concurso,
  DificuldadeNivel,
  DisciplinaRaioX,
  DocumentoProva,
  EditalConteudo,
  EditalRegistro,
  GabaritoRegistro,
  HistoricoProcessamento,
  ProfundidadeTipo,
  Prova,
  QuestaoClassificacao,
  QuestaoRaioX,
  RaioXSettings,
  ResolucaoRaioX,
  RevisaoHistorico,
  SimuladoQuestao,
  SimuladoRaioX,
  SubassuntoRaioX,
} from '../types';

const SETTINGS_KEY = 'prf_raiox_settings_v1';
const FAVORITES_KEY = 'prf_raiox_favorites_v1';
const SEED_VERSION_KEY = 'prf_raiox_seed_version_v1';
const USER_CLEARED_KEY = 'prf_raiox_user_cleared_v1';
const CURRENT_SEED_VERSION = 'v2_695_complete';

const DEFAULT_SETTINGS: RaioXSettings = {
  minQuestoesConfiabilidade: 5,
  aiProvider: 'none',
  aiApiKey: '',
  aiModel: '',
};

function loadSettings(): RaioXSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export interface ProcessingState {
  active: boolean;
  progress: number;
  message: string;
}

export function useRaioXStore(params?: {
  mainPlatformAnswers?: Record<string, AnswerRecord>;
  mainPlatformQuestions?: Question[];
}) {
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<ProcessingState>({
    active: false,
    progress: 0,
    message: '',
  });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Core IndexedDB tables
  const [concursos, setConcursos] = useState<Concurso[]>([]);
  const [provas, setProvas] = useState<Prova[]>([]);
  const [documentos, setDocumentos] = useState<DocumentoProva[]>([]);
  const [gabaritos, setGabaritos] = useState<GabaritoRegistro[]>([]);
  const [questoes, setQuestoes] = useState<QuestaoRaioX[]>([]);
  const [disciplinas, setDisciplinas] = useState<DisciplinaRaioX[]>([]);
  const [assuntos, setAssuntos] = useState<AssuntoRaioX[]>([]);
  const [subassuntos, setSubassuntos] = useState<SubassuntoRaioX[]>([]);
  const [classificacoes, setClassificacoes] = useState<QuestaoClassificacao[]>([]);
  const [manualTraps, setManualTraps] = useState<ArmadilhaRegistro[]>([]);
  const [editais, setEditais] = useState<EditalRegistro[]>([]);
  const [editalConteudos, setEditalConteudos] = useState<EditalConteudo[]>([]);
  const [simulados, setSimulados] = useState<SimuladoRaioX[]>([]);
  const [simuladosQuestoes, setSimuladosQuestoes] = useState<SimuladoQuestao[]>([]);
  const [resolucoes, setResolucoes] = useState<ResolucaoRaioX[]>([]);
  const [revisoes, setRevisoes] = useState<RevisaoHistorico[]>([]);
  const [historico, setHistorico] = useState<HistoricoProcessamento[]>([]);

  // UI & Filter state
  const [selectedProvaIds, setSelectedProvaIds] = useState<string[]>([]);
  const [settings, setSettingsState] = useState<RaioXSettings>(loadSettings);
  const [favorites, setFavorites] = useState<string[]>(loadFavorites);

  const reloadAll = useCallback(async () => {
    const [
      c,
      p,
      docs,
      gabs,
      qs,
      discs,
      ass,
      subs,
      cls,
      traps,
      eds,
      edConts,
      sims,
      simQs,
      res,
      revs,
      hist,
    ] = await Promise.all([
      dbGetAll('concursos'),
      dbGetAll('provas'),
      dbGetAll('documentos'),
      dbGetAll('gabaritos'),
      dbGetAll('questoes'),
      dbGetAll('disciplinas'),
      dbGetAll('assuntos'),
      dbGetAll('subassuntos'),
      dbGetAll('questao_classificacoes'),
      dbGetAll('armadilhas'),
      dbGetAll('edital'),
      dbGetAll('edital_conteudos'),
      dbGetAll('simulados'),
      dbGetAll('simulados_questoes'),
      dbGetAll('resolucoes'),
      dbGetAll('revisoes'),
      dbGetAll('historico_processamento'),
    ]);

    let finalDiscs = discs;
    let finalAss = ass;
    let finalSubs = subs;

    if (discs.length === 0) {
      const seed = getInitialTaxonomy();
      await Promise.all([
        dbPutMany('disciplinas', seed.disciplinas),
        dbPutMany('assuntos', seed.assuntos),
        dbPutMany('subassuntos', seed.subassuntos),
      ]);
      finalDiscs = seed.disciplinas;
      finalAss = seed.assuntos;
      finalSubs = seed.subassuntos;
    }

    setConcursos(c.sort((a, b) => b.ano - a.ano));
    setProvas(p.sort((a, b) => b.ano - a.ano));
    setDocumentos(docs.sort((a, b) => b.uploadedAt - a.uploadedAt));
    setGabaritos(gabs);
    setQuestoes(qs.sort((a, b) => b.ano - a.ano || a.numero - b.numero));
    setDisciplinas(finalDiscs.sort((a, b) => a.ordem - b.ordem));
    setAssuntos(finalAss);
    setSubassuntos(finalSubs);
    setClassificacoes(cls);
    setManualTraps(traps);
    setEditais(eds.sort((a, b) => b.processadoEm - a.processadoEm));
    setEditalConteudos(edConts);
    setSimulados(sims.sort((a, b) => b.criadoEm - a.criadoEm));
    setSimuladosQuestoes(simQs);
    setResolucoes(res.sort((a, b) => b.timestamp - a.timestamp));
    setRevisoes(revs.sort((a, b) => b.timestamp - a.timestamp));
    setHistorico(hist.sort((a, b) => b.timestamp - a.timestamp));
  }, []);

  const logHistory = useCallback(async (entry: Omit<HistoricoProcessamento, 'id' | 'timestamp'>) => {
    const rec: HistoricoProcessamento = {
      ...entry,
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
    };
    await dbPut('historico_processamento', rec);
  }, []);

  const updateSettings = useCallback((patch: Partial<RaioXSettings>) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const toggleFavorite = useCallback((questaoId: string) => {
    setFavorites((prev) => {
      const next = prev.includes(questaoId)
        ? prev.filter((id) => id !== questaoId)
        : [...prev, questaoId];
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // ============================================================================
  // 1) CADASTRO DE PROVAS & UPLOAD DE DOCUMENTOS (FASES 1 & 2)
  // ============================================================================
  const createProva = useCallback(
    async (input: {
      nomeConcurso: string;
      ano: number;
      instituicao: string;
      bancaOriginal: string;
      cargo: string;
      tipoProva: string;
      formatoQuestoes: 'certo_errado' | 'multipla_escolha' | 'misto';
      quantidadeTotalQuestoes: number;
      observacoes?: string;
    }): Promise<Prova> => {
      const now = Date.now();
      const bancaNorm = /cespe|cebraspe/i.test(input.bancaOriginal)
        ? 'CEBRASPE'
        : input.bancaOriginal.toUpperCase();
      const slug = `${input.nomeConcurso.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${input.ano}-${now.toString(36).slice(-4)}`;
      const concursoId = `conc-${slug}`;
      const provaId = `prova-${slug}`;

      const concurso: Concurso = {
        id: concursoId,
        nome: input.nomeConcurso.trim(),
        ano: input.ano,
        instituicao: input.instituicao.trim() || 'Polícia Rodoviária Federal',
        bancaOriginal: input.bancaOriginal.trim() || 'CEBRASPE',
        bancaNormalizada: bancaNorm,
        cargo: input.cargo.trim() || 'Policial Rodoviário Federal',
        createdAt: now,
      };

      const prova: Prova = {
        id: provaId,
        concursoId,
        nomeConcurso: concurso.nome,
        ano: concurso.ano,
        instituicao: concurso.instituicao,
        bancaOriginal: concurso.bancaOriginal,
        bancaNormalizada: concurso.bancaNormalizada,
        cargo: concurso.cargo,
        tipoProva: input.tipoProva.trim() || 'Objetiva',
        formatoQuestoes: input.formatoQuestoes,
        quantidadeTotalQuestoes: Math.max(1, input.quantidadeTotalQuestoes),
        quantidadeExtraida: 0,
        status: 'cadastrada',
        observacoes: input.observacoes?.trim() || '',
        createdAt: now,
        updatedAt: now,
      };

      await dbPut('concursos', concurso);
      await dbPut('provas', prova);
      await logHistory({
        provaId,
        acao: 'upload',
        status: 'sucesso',
        detalhes: `Prova "${prova.nomeConcurso}" (${prova.bancaOriginal}) cadastrada.`,
        itensAfetados: 1,
      });
      await reloadAll();
      return prova;
    },
    [logHistory, reloadAll]
  );

  const deleteProva = useCallback(
    async (provaId: string) => {
      await deleteProvaCascade(provaId);
      setSelectedProvaIds((prev) => prev.filter((id) => id !== provaId));
      await reloadAll();
    },
    [reloadAll]
  );

  // Upload e processamento completo do caderno de prova (PDF/DOCX/TXT + OCR + Parser + Classificação + Validação)
  const uploadProvaDocument = useCallback(
    async (provaId: string, file: File, enableOcr = true) => {
      const prova = provas.find((p) => p.id === provaId);
      if (!prova) return;

      setProcessing({ active: true, progress: 5, message: `Processando ${file.name}...` });
      try {
        await dbPut('provas', { ...prova, status: 'processando', updatedAt: Date.now() });

        const extracted = await extractDocumentContent(file, {
          enableOcr,
          onProgress: (pct, msg) =>
            setProcessing({ active: true, progress: Math.min(60, pct), message: msg }),
        });

        const docId = `doc-prova-${provaId}-${Date.now()}`;
        const docRecord: DocumentoProva = {
          id: docId,
          provaId,
          tipo: 'prova',
          nomeArquivo: file.name,
          formato: extracted.formato,
          tamanhoBytes: file.size,
          hashConteudo: extracted.hashConteudo,
          blob: file,
          totalPaginas: extracted.totalPaginas,
          paginasTexto: extracted.paginasTexto,
          uploadedAt: Date.now(),
        };
        await dbPut('documentos', docRecord);

        setProcessing({ active: true, progress: 70, message: 'Segmentando questões da prova...' });
        const parsed = parseQuestionsFromPages(extracted.paginasTexto, {
          formatoHint: prova.formatoQuestoes,
          expectedCount: prova.quantidadeTotalQuestoes,
        });

        // Carrega existentes para preservar edições manuais em reprocessamento (Seção 4.5 & 19)
        const existingQs = (await dbGetAll('questoes')).filter((q) => q.provaId === provaId);
        const existingQMap = new Map(existingQs.map((q) => [q.id, q]));
        const existingCls = await dbGetAll('questao_classificacoes');
        const existingClsMap = new Map(existingCls.map((c) => [c.questaoId, c]));
        const provaGabs = (await dbGetAll('gabaritos')).filter((g) => g.provaId === provaId);
        const gabMap = new Map(provaGabs.map((g) => [g.numero, g]));

        setProcessing({ active: true, progress: 84, message: 'Classificando hierarquicamente (3 níveis)...' });
        const finalQs: QuestaoRaioX[] = [];
        const finalCls: QuestaoClassificacao[] = [];
        const now = Date.now();

        for (const draft of parsed.questoes) {
          const qId = `${provaId}::${draft.numero}`;
          const prevQ = existingQMap.get(qId);
          const gab = gabMap.get(draft.numero);

          const gabDef = prevQ?.revisadaManualmente
            ? prevQ.gabaritoDefinitivo
            : gab?.gabaritoDefinitivo || gab?.gabaritoPreliminar;
          const gabPre = gab?.gabaritoPreliminar;

          let situacao: QuestaoRaioX['situacao'] = 'pendente_gabarito';
          if (draft.incompleta) situacao = 'incompleta';
          else if (gab?.situacao === 'anulada' || gabDef === 'ANULADA') situacao = 'anulada';
          else if (gab?.situacao === 'alterada') situacao = 'alterada';
          else if (gabDef) situacao = 'valida';

          const baseQ: QuestaoRaioX = {
            id: qId,
            concursoId: prova.concursoId,
            provaId: prova.id,
            nomeConcurso: prova.nomeConcurso,
            ano: prova.ano,
            bancaOriginal: prova.bancaOriginal,
            bancaNormalizada: prova.bancaNormalizada,
            cargo: prova.cargo,
            numero: draft.numero,
            numeroLabel: draft.numeroLabel,
            formato: draft.formato,
            disciplinaId: prevQ?.disciplinaId ?? '',
            disciplinasSecundarias: prevQ?.disciplinasSecundarias ?? [],
            assuntoId: prevQ?.assuntoId ?? '',
            subassuntoId: prevQ?.subassuntoId ?? '',
            conteudoEspecifico: prevQ?.conteudoEspecifico ?? '',
            textoBase: draft.textoBase,
            comando: draft.comando,
            enunciadoOriginal: prevQ?.revisadaManualmente
              ? prevQ.enunciadoOriginal
              : draft.enunciadoOriginal,
            alternativas: draft.alternativas,
            gabaritoPreliminar: gabPre,
            gabaritoDefinitivo: gabDef,
            situacao: prevQ?.revisadaManualmente ? prevQ.situacao : situacao,
            paginaOrigem: draft.paginaOrigem,
            documentoId: docId,
            validadaParaEstatisticas: !draft.incompleta,
            revisadaManualmente: prevQ?.revisadaManualmente ?? false,
            profundidade: prevQ?.profundidade ?? [],
            dificuldadeEstimada: prevQ?.dificuldadeEstimada ?? 'media',
            dificuldadeManual: prevQ?.dificuldadeManual,
            armadilhasIds: prevQ?.armadilhasIds ?? [],
            dispositivosLegais: prevQ?.dispositivosLegais ?? [],
            alertaDesatualizacao: prevQ?.alertaDesatualizacao,
            explicacao: prevQ?.explicacao,
            origemQuestao: 'oficial',
            createdAt: prevQ?.createdAt ?? now,
            updatedAt: now,
          };

          const classified = applyClassificationPreservingManual(
            baseQ,
            existingClsMap.get(qId),
            { disciplinas, assuntos, subassuntos },
            draft.secaoDetectada
          );
          finalQs.push(classified.questao);
          finalCls.push(classified.classificacao);
        }

        await dbPutMany('questoes', finalQs);
        await dbPutMany('questao_classificacoes', finalCls);

        setProcessing({ active: true, progress: 94, message: 'Gerando relatório de qualidade da extração...' });
        const qualidade = buildExtractionQualityReport({
          documentoProva: docRecord,
          questoes: finalQs,
          gabaritos: provaGabs,
          questoesEsperadas: prova.quantidadeTotalQuestoes,
          avisosOcr: extracted.avisosOcr,
        });

        await dbPut('provas', {
          ...prova,
          documentoProvaId: docId,
          formatoQuestoes: parsed.formatoDetectado,
          quantidadeExtraida: finalQs.length,
          status: qualidade.aprovadaParaEstatisticas ? 'validada' : 'extraida',
          dataProcessamento: Date.now(),
          qualidade,
          updatedAt: Date.now(),
        });

        await logHistory({
          provaId,
          documentoId: docId,
          acao: extracted.paginasTexto.some((p) => p.usouOcr) ? 'ocr' : 'parse_questoes',
          status: finalQs.length > 0 ? 'sucesso' : 'alerta',
          detalhes: `Extraídas ${finalQs.length}/${prova.quantidadeTotalQuestoes} questões de "${file.name}" (Score qualidade: ${qualidade.scoreQualidade}/100).`,
          itensAfetados: finalQs.length,
        });

        await reloadAll();
        setStatusMessage(
          `Prova ${prova.nomeConcurso} processada: ${finalQs.length} questões extraídas (Score de qualidade: ${qualidade.scoreQualidade}/100).`
        );
      } catch (err) {
        await dbPut('provas', { ...prova, status: 'erro', updatedAt: Date.now() });
        await logHistory({
          provaId,
          acao: 'extracao_texto',
          status: 'erro',
          detalhes: `Erro ao processar "${file.name}": ${err instanceof Error ? err.message : String(err)}`,
          itensAfetados: 0,
        });
        await reloadAll();
      } finally {
        setProcessing({ active: false, progress: 0, message: '' });
      }
    },
    [provas, disciplinas, assuntos, subassuntos, logHistory, reloadAll]
  );

  // Associa gabarito (preliminar ou definitivo) a partir de arquivo ou texto colado
  const applyGabaritoEntries = useCallback(
    async (
      provaId: string,
      tipo: 'gabarito_preliminar' | 'gabarito_definitivo',
      rawText: string,
      docId?: string
    ) => {
      const prova = provas.find((p) => p.id === provaId);
      if (!prova) return 0;

      const parsed = parseGabaritoText(rawText, prova.formatoQuestoes);
      if (parsed.entries.length === 0) return 0;

      const existingGabs = (await dbGetAll('gabaritos')).filter((g) => g.provaId === provaId);
      const gabMap = new Map(existingGabs.map((g) => [g.numero, g]));
      const now = Date.now();

      for (const entry of parsed.entries) {
        const prev = gabMap.get(entry.numero);
        const pre = tipo === 'gabarito_preliminar' ? entry.gabarito : prev?.gabaritoPreliminar;
        const def = tipo === 'gabarito_definitivo' ? entry.gabarito : prev?.gabaritoDefinitivo;

        let situacao: GabaritoRegistro['situacao'] = 'valida';
        if (def === 'ANULADA' || pre === 'ANULADA') situacao = 'anulada';
        else if (pre && def && pre !== def) situacao = 'alterada';
        else if (!pre && !def) situacao = 'pendente';

        gabMap.set(entry.numero, {
          id: `${provaId}::${entry.numero}`,
          provaId,
          numero: entry.numero,
          gabaritoPreliminar: pre,
          gabaritoDefinitivo: def,
          situacao,
          documentoPreliminarId:
            tipo === 'gabarito_preliminar' ? docId : prev?.documentoPreliminarId,
          documentoDefinitivoId:
            tipo === 'gabarito_definitivo' ? docId : prev?.documentoDefinitivoId,
          updatedAt: now,
        });
      }

      const allGabs = Array.from(gabMap.values());
      await dbPutMany('gabaritos', allGabs);

      // Atualiza questões correspondentes preservando edições manuais de texto/classificação
      const provaQs = (await dbGetAll('questoes')).filter((q) => q.provaId === provaId);
      const updatedQs = provaQs.map((q) => {
        const g = gabMap.get(q.numero);
        if (!g) return q;
        const activeGab = g.gabaritoDefinitivo || g.gabaritoPreliminar;
        let sit = q.situacao;
        if (q.situacao !== 'incompleta') {
          if (g.situacao === 'anulada' || activeGab === 'ANULADA') sit = 'anulada';
          else if (g.situacao === 'alterada') sit = 'alterada';
          else if (activeGab) sit = 'valida';
        }
        return {
          ...q,
          gabaritoPreliminar: g.gabaritoPreliminar,
          gabaritoDefinitivo: g.gabaritoDefinitivo || g.gabaritoPreliminar,
          situacao: sit,
          updatedAt: now,
        };
      });
      await dbPutMany('questoes', updatedQs);

      const docProva = documentos.find((d) => d.id === prova.documentoProvaId);
      const qualidade = buildExtractionQualityReport({
        documentoProva: docProva,
        questoes: updatedQs,
        gabaritos: allGabs,
        questoesEsperadas: prova.quantidadeTotalQuestoes,
      });

      await dbPut('provas', {
        ...prova,
        documentoGabaritoPreliminarId:
          tipo === 'gabarito_preliminar' ? docId ?? prova.documentoGabaritoPreliminarId : prova.documentoGabaritoPreliminarId,
        documentoGabaritoDefinitivoId:
          tipo === 'gabarito_definitivo' ? docId ?? prova.documentoGabaritoDefinitivoId : prova.documentoGabaritoDefinitivoId,
        qualidade,
        updatedAt: now,
      });

      await logHistory({
        provaId,
        documentoId: docId,
        acao: 'associacao_gabarito',
        status: 'sucesso',
        detalhes: `Associados ${parsed.entries.length} itens de ${tipo === 'gabarito_definitivo' ? 'gabarito definitivo' : 'gabarito preliminar'} (${qualidade.questoesAnuladas} anuladas, ${qualidade.questoesAlteradas} alteradas).`,
        itensAfetados: parsed.entries.length,
      });

      await reloadAll();
      setStatusMessage(
        `Gabarito associado a ${prova.nomeConcurso}: ${parsed.entries.length} respostas vinculadas.`
      );
      return parsed.entries.length;
    },
    [provas, documentos, logHistory, reloadAll]
  );

  const uploadGabaritoDocument = useCallback(
    async (
      provaId: string,
      tipo: 'gabarito_preliminar' | 'gabarito_definitivo',
      file: File
    ) => {
      setProcessing({ active: true, progress: 15, message: `Extraindo gabarito ${file.name}...` });
      try {
        const extracted = await extractDocumentContent(file, {
          enableOcr: true,
          onProgress: (pct, msg) => setProcessing({ active: true, progress: pct, message: msg }),
        });
        const docId = `doc-${tipo}-${provaId}-${Date.now()}`;
        const docRecord: DocumentoProva = {
          id: docId,
          provaId,
          tipo,
          nomeArquivo: file.name,
          formato: extracted.formato,
          tamanhoBytes: file.size,
          hashConteudo: extracted.hashConteudo,
          blob: file,
          totalPaginas: extracted.totalPaginas,
          paginasTexto: extracted.paginasTexto,
          uploadedAt: Date.now(),
        };
        await dbPut('documentos', docRecord);
        const rawText = extracted.paginasTexto.map((p) => p.texto).join('\n');
        return await applyGabaritoEntries(provaId, tipo, rawText, docId);
      } finally {
        setProcessing({ active: false, progress: 0, message: '' });
      }
    },
    [applyGabaritoEntries]
  );

  // Importação completa das 5 provas oficiais PRF reais (2002–2019, 695/695 questões) + Edital Oficial PRF
  const importOfficialPrf5Exams = useCallback(async (opts?: { silent?: boolean }) => {
    setProcessing({
      active: true,
      progress: 10,
      message: 'Carregando as 5 provas oficiais PRF (2002–2019 — 695 questões)...',
    });
    try {
      localStorage.removeItem(USER_CLEARED_KEY);

      // Garante taxonomia oficial carregada mesmo no primeiro boot antes do setState
      let taxDiscs = await dbGetAll('disciplinas');
      let taxAss = await dbGetAll('assuntos');
      let taxSubs = await dbGetAll('subassuntos');
      if (taxDiscs.length === 0) {
        const seedTax = getInitialTaxonomy();
        await Promise.all([
          dbPutMany('disciplinas', seedTax.disciplinas),
          dbPutMany('assuntos', seedTax.assuntos),
          dbPutMany('subassuntos', seedTax.subassuntos),
        ]);
        taxDiscs = seedTax.disciplinas;
        taxAss = seedTax.assuntos;
        taxSubs = seedTax.subassuntos;
      }

      const mod = await import('../data/officialPrfSeed.json');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const seedExams = (mod.default ?? mod) as Array<any>;

      const existingQs = await dbGetAll('questoes');
      const existingQMap = new Map(existingQs.map((q) => [q.id, q]));
      const existingCls = await dbGetAll('questao_classificacoes');
      const existingClsMap = new Map(existingCls.map((c) => [c.questaoId, c]));
      const existingGabs = await dbGetAll('gabaritos');

      const now = Date.now();
      let totalImported = 0;

      for (let idx = 0; idx < seedExams.length; idx++) {
        const exam = seedExams[idx];
        setProcessing({
          active: true,
          progress: Math.round(((idx + 1) / seedExams.length) * 85),
          message: `Classificando e validando ${exam.nomeConcurso} (${exam.questoes.length} questões)...`,
        });

        const concurso: Concurso = {
          id: exam.concursoId,
          nome: exam.nomeConcurso,
          ano: exam.ano,
          instituicao: exam.instituicao,
          bancaOriginal: exam.bancaOriginal,
          bancaNormalizada: exam.bancaNormalizada,
          cargo: exam.cargo,
          createdAt: now,
        };
        await dbPut('concursos', concurso);

        const docId = `doc-seed-${exam.id}`;
        const docRecord: DocumentoProva = {
          id: docId,
          provaId: exam.id,
          tipo: 'prova',
          nomeArquivo: exam.fileName,
          formato: 'pdf',
          tamanhoBytes: 0,
          hashConteudo: `official-pdf-${exam.id}`,
          totalPaginas: exam.totalPages,
          paginasTexto: [],
          uploadedAt: now,
        };
        await dbPut('documentos', docRecord);

        const provaGabs = existingGabs.filter((g) => g.provaId === exam.id);
        const gabMap = new Map(provaGabs.map((g) => [g.numero, g]));

        const examQs: QuestaoRaioX[] = [];
        const examCls: QuestaoClassificacao[] = [];

        for (const rawQ of exam.questoes) {
          const qId = `${exam.id}::${rawQ.numero}`;
          const prevQ = existingQMap.get(qId);
          const gab = gabMap.get(rawQ.numero);
          const incompleta = !rawQ.enunciadoOriginal || rawQ.enunciadoOriginal.trim().length < 18;

          const gabDef = prevQ?.revisadaManualmente
            ? prevQ.gabaritoDefinitivo
            : gab?.gabaritoDefinitivo || gab?.gabaritoPreliminar;

          let situacao: QuestaoRaioX['situacao'] = 'pendente_gabarito';
          if (incompleta) situacao = 'incompleta';
          else if (gab?.situacao === 'anulada' || gabDef === 'ANULADA') situacao = 'anulada';
          else if (gab?.situacao === 'alterada') situacao = 'alterada';
          else if (gabDef) situacao = 'valida';

          const baseQ: QuestaoRaioX = {
            id: qId,
            concursoId: exam.concursoId,
            provaId: exam.id,
            nomeConcurso: exam.nomeConcurso,
            ano: exam.ano,
            bancaOriginal: exam.bancaOriginal,
            bancaNormalizada: exam.bancaNormalizada,
            cargo: exam.cargo,
            numero: rawQ.numero,
            numeroLabel: rawQ.numeroLabel || String(rawQ.numero),
            formato: rawQ.formato,
            disciplinaId: prevQ?.disciplinaId ?? '',
            disciplinasSecundarias: prevQ?.disciplinasSecundarias ?? [],
            assuntoId: prevQ?.assuntoId ?? '',
            subassuntoId: prevQ?.subassuntoId ?? '',
            conteudoEspecifico: prevQ?.conteudoEspecifico ?? '',
            textoBase: rawQ.textoBase,
            comando: rawQ.comando,
            enunciadoOriginal: prevQ?.revisadaManualmente
              ? prevQ.enunciadoOriginal
              : rawQ.enunciadoOriginal,
            alternativas: rawQ.alternativas,
            gabaritoPreliminar: gab?.gabaritoPreliminar,
            gabaritoDefinitivo: gabDef,
            situacao: prevQ?.revisadaManualmente ? prevQ.situacao : situacao,
            paginaOrigem: rawQ.paginaOrigem,
            documentoId: docId,
            validadaParaEstatisticas: !incompleta,
            revisadaManualmente: prevQ?.revisadaManualmente ?? false,
            profundidade: prevQ?.profundidade ?? [],
            dificuldadeEstimada: prevQ?.dificuldadeEstimada ?? 'media',
            dificuldadeManual: prevQ?.dificuldadeManual,
            armadilhasIds: prevQ?.armadilhasIds ?? [],
            dispositivosLegais: prevQ?.dispositivosLegais ?? [],
            alertaDesatualizacao: prevQ?.alertaDesatualizacao,
            explicacao: prevQ?.explicacao,
            origemQuestao: 'oficial',
            createdAt: prevQ?.createdAt ?? now,
            updatedAt: now,
          };

          const classified = applyClassificationPreservingManual(
            baseQ,
            existingClsMap.get(qId),
            { disciplinas: taxDiscs, assuntos: taxAss, subassuntos: taxSubs },
            rawQ.secaoDetectada
          );
          examQs.push(classified.questao);
          examCls.push(classified.classificacao);
        }

        await dbPutMany('questoes', examQs);
        await dbPutMany('questao_classificacoes', examCls);

        const qualidade = buildExtractionQualityReport({
          documentoProva: docRecord,
          questoes: examQs,
          gabaritos: provaGabs,
          questoesEsperadas: exam.quantidadeTotalQuestoes,
        });

        const prova: Prova = {
          id: exam.id,
          concursoId: exam.concursoId,
          nomeConcurso: exam.nomeConcurso,
          ano: exam.ano,
          instituicao: exam.instituicao,
          bancaOriginal: exam.bancaOriginal,
          bancaNormalizada: exam.bancaNormalizada,
          cargo: exam.cargo,
          tipoProva: exam.tipoProva,
          formatoQuestoes: exam.formatoQuestoes,
          quantidadeTotalQuestoes: exam.quantidadeTotalQuestoes,
          quantidadeExtraida: examQs.length,
          documentoProvaId: docId,
          status: 'validada',
          dataProcessamento: now,
          observacoes:
            'Extraída integralmente (100%) do caderno oficial PRF enviado. Você pode associar o PDF do gabarito oficial quando desejar em "Provas e Documentos".',
          qualidade,
          createdAt: now,
          updatedAt: now,
        };
        await dbPut('provas', prova);
        totalImported += examQs.length;
      }

      // Garante também o Edital Oficial PRF já carregado e cruzado automaticamente!
      const existingEditais = await dbGetAll('edital');
      if (existingEditais.length === 0) {
        const { edital, conteudos } = buildOfficialPrfEditalTemplate({
          disciplinas: taxDiscs,
          assuntos: taxAss,
          subassuntos: taxSubs,
        });
        await dbPut('edital', edital);
        await dbPutMany('edital_conteudos', conteudos);
      }

      localStorage.setItem(SEED_VERSION_KEY, CURRENT_SEED_VERSION);

      await logHistory({
        acao: 'importacao_seed',
        status: 'sucesso',
        detalhes: `5 provas oficiais PRF (2002, 2004, 2008, 2013, 2019) + Edital Oficial carregados integralmente: ${totalImported}/695 questões reais classificadas e validadas.`,
        itensAfetados: totalImported,
      });

      await reloadAll();
      if (!opts?.silent) {
        setStatusMessage(
          `5 provas oficiais PRF (2002–2019) carregadas integralmente: ${totalImported}/695 questões reais prontas!`
        );
      }
    } finally {
      setProcessing({ active: false, progress: 0, message: '' });
    }
  }, [logHistory, reloadAll]);

  // ============================================================================
  // 2) REVISÃO MANUAL DE QUESTÕES & TAXONOMIA DINÂMICA (SEÇÃO 4.3 & 4.5)
  // ============================================================================
  const updateQuestionReview = useCallback(
    async (
      questaoId: string,
      patch: {
        disciplinaId?: string;
        assuntoId?: string;
        subassuntoId?: string;
        gabaritoDefinitivo?: string;
        situacao?: QuestaoRaioX['situacao'];
        enunciadoOriginal?: string;
        dificuldadeManual?: DificuldadeNivel;
        profundidade?: ProfundidadeTipo[];
        dispositivosLegais?: string[];
        explicacao?: string;
      },
      motivo?: string
    ) => {
      const cur = questoes.find((q) => q.id === questaoId);
      if (!cur) return;

      const now = Date.now();
      const logs: RevisaoHistorico[] = [];
      const track = (campo: RevisaoHistorico['campo'], oldVal: unknown, newVal: unknown) => {
        const sOld = Array.isArray(oldVal) ? oldVal.join(', ') : String(oldVal ?? '');
        const sNew = Array.isArray(newVal) ? newVal.join(', ') : String(newVal ?? '');
        if (sOld !== sNew) {
          logs.push({
            id: `rev-${now}-${campo}-${Math.random().toString(36).slice(2, 6)}`,
            questaoId,
            campo,
            valorAnterior: sOld,
            valorNovo: sNew,
            motivo,
            timestamp: now,
          });
        }
      };

      if (patch.disciplinaId !== undefined) track('disciplinaId', cur.disciplinaId, patch.disciplinaId);
      if (patch.assuntoId !== undefined) track('assuntoId', cur.assuntoId, patch.assuntoId);
      if (patch.subassuntoId !== undefined) track('subassuntoId', cur.subassuntoId, patch.subassuntoId);
      if (patch.gabaritoDefinitivo !== undefined) track('gabaritoDefinitivo', cur.gabaritoDefinitivo, patch.gabaritoDefinitivo);
      if (patch.situacao !== undefined) track('situacao', cur.situacao, patch.situacao);
      if (patch.enunciadoOriginal !== undefined) track('enunciadoOriginal', cur.enunciadoOriginal, patch.enunciadoOriginal);
      if (patch.dificuldadeManual !== undefined) track('dificuldadeManual', cur.dificuldadeManual, patch.dificuldadeManual);
      if (patch.profundidade !== undefined) track('profundidade', cur.profundidade, patch.profundidade);
      if (patch.dispositivosLegais !== undefined) track('dispositivosLegais', cur.dispositivosLegais, patch.dispositivosLegais);

      const nextSub = subassuntos.find((s) => s.id === (patch.subassuntoId ?? cur.subassuntoId));
      const nextAss = assuntos.find((a) => a.id === (patch.assuntoId ?? cur.assuntoId));
      const nextSit =
        patch.situacao ??
        (patch.gabaritoDefinitivo && cur.situacao === 'pendente_gabarito' ? 'valida' : cur.situacao);

      const updated: QuestaoRaioX = {
        ...cur,
        ...patch,
        situacao: nextSit,
        validadaParaEstatisticas: nextSit !== 'incompleta',
        conteudoEspecifico: nextSub?.nome ?? nextAss?.nome ?? cur.conteudoEspecifico,
        revisadaManualmente: true,
        updatedAt: now,
      };

      const nextCls: QuestaoClassificacao = {
        id: questaoId,
        questaoId,
        disciplinaId: updated.disciplinaId,
        assuntoId: updated.assuntoId,
        subassuntoId: updated.subassuntoId,
        origem: 'manual',
        confianca: 100,
        justificativa: motivo?.trim() || 'Revisada e confirmada manualmente pelo estudante.',
        updatedAt: now,
      };

      await dbPut('questoes', updated);
      await dbPut('questao_classificacoes', nextCls);
      if (logs.length > 0) await dbPutMany('revisoes', logs);
      await reloadAll();
    },
    [questoes, assuntos, subassuntos, reloadAll]
  );

  const addAssunto = useCallback(
    async (disciplinaId: string, nome: string, palavrasChave: string[]) => {
      const id = `ass-custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      await dbPut('assuntos', {
        id,
        disciplinaId,
        nome: nome.trim(),
        palavrasChave: palavrasChave.filter(Boolean),
        criadoManualmente: true,
      });
      await reloadAll();
      return id;
    },
    [reloadAll]
  );

  const addSubassunto = useCallback(
    async (disciplinaId: string, assuntoId: string, nome: string, palavrasChave: string[]) => {
      const id = `sub-custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      await dbPut('subassuntos', {
        id,
        disciplinaId,
        assuntoId,
        nome: nome.trim(),
        palavrasChave: palavrasChave.filter(Boolean),
        criadoManualmente: true,
      });
      await reloadAll();
      return id;
    },
    [reloadAll]
  );

  // ============================================================================
  // 3) EDITAL (UPLOAD PDF OU ESTRUTURA OFICIAL PRF)
  // ============================================================================
  const uploadEditalDocument = useCallback(
    async (file: File, nome: string, ano: number) => {
      setProcessing({ active: true, progress: 15, message: `Extraindo edital ${file.name}...` });
      try {
        const extracted = await extractDocumentContent(file, {
          enableOcr: true,
          onProgress: (pct, msg) => setProcessing({ active: true, progress: pct, message: msg }),
        });

        const editalId = `edital-${Date.now()}`;
        const docId = `doc-edital-${Date.now()}`;
        await dbPut('documentos', {
          id: docId,
          editalId,
          tipo: 'edital',
          nomeArquivo: file.name,
          formato: extracted.formato,
          tamanhoBytes: file.size,
          hashConteudo: extracted.hashConteudo,
          blob: file,
          totalPaginas: extracted.totalPaginas,
          paginasTexto: extracted.paginasTexto,
          uploadedAt: Date.now(),
        });

        const rawText = extracted.paginasTexto.map((p) => p.texto).join('\n');
        const conteudos = parseEditalFromText({ editalId, rawText, disciplinas });

        const edital: EditalRegistro = {
          id: editalId,
          nome: nome.trim() || file.name,
          ano,
          orgao: 'Polícia Rodoviária Federal',
          banca: 'CEBRASPE',
          documentoId: docId,
          totalItensExtraidos: conteudos.length,
          processadoEm: Date.now(),
        };

        await dbPut('edital', edital);
        await dbPutMany('edital_conteudos', conteudos);
        await logHistory({
          editalId,
          documentoId: docId,
          acao: 'extracao_texto',
          status: conteudos.length > 0 ? 'sucesso' : 'alerta',
          detalhes: `Edital "${edital.nome}" processado com ${conteudos.length} itens programáticos extraídos.`,
          itensAfetados: conteudos.length,
        });

        await reloadAll();
        setStatusMessage(`Edital "${edital.nome}" carregado (${conteudos.length} tópicos mapeados).`);
      } finally {
        setProcessing({ active: false, progress: 0, message: '' });
      }
    },
    [disciplinas, logHistory, reloadAll]
  );

  const loadOfficialEditalTemplate = useCallback(async () => {
    const { edital, conteudos } = buildOfficialPrfEditalTemplate({
      disciplinas,
      assuntos,
      subassuntos,
    });
    await dbPut('edital', edital);
    await dbDeleteByIndex('edital_conteudos', 'by_edital', edital.id);
    await dbPutMany('edital_conteudos', conteudos);
    await reloadAll();
    setStatusMessage(`Estrutura do Edital Oficial PRF carregada (${conteudos.length} itens programáticos).`);
  }, [disciplinas, assuntos, subassuntos, reloadAll]);

  // ============================================================================
  // 4) RESOLUÇÕES, SIMULADOS, ARMADILHAS MANUAIS & BACKUP
  // ============================================================================
  const recordRaioXResolution = useCallback(
    async (questaoId: string, respostaSelecionada: string, acertou: boolean, tempoSegundos?: number) => {
      const rec: ResolucaoRaioX = {
        id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        questaoId,
        respostaSelecionada,
        acertou,
        tempoSegundos,
        timestamp: Date.now(),
      };
      await dbPut('resolucoes', rec);
      await reloadAll();
    },
    [reloadAll]
  );

  const createStrategicSimulado = useCallback(
    async (config: SimuladoGeneratorConfig) => {
      const { simulado, itens, aviso } = generateStrategicSimulado({
        config,
        provas,
        questoes,
        resolucoes,
      });
      if (itens.length > 0) {
        await dbPut('simulados', simulado);
        await dbPutMany('simulados_questoes', itens);
        await reloadAll();
      }
      return { simulado, itens, aviso };
    },
    [provas, questoes, resolucoes, reloadAll]
  );

  const finalizeSimulado = useCallback(
    async (simuladoId: string, answers: Record<string, string>) => {
      const sim = simulados.find((s) => s.id === simuladoId);
      if (!sim) return;
      const items = simuladosQuestoes.filter((sq) => sq.simuladoId === simuladoId);
      const qMap = new Map(questoes.map((q) => [q.id, q]));

      let acertos = 0;
      let erros = 0;
      let brancos = 0;
      const now = Date.now();
      const updatedItems: SimuladoQuestao[] = [];
      const newResolutions: ResolucaoRaioX[] = [];

      for (const item of items) {
        const q = qMap.get(item.questaoId);
        const resp = answers[item.questaoId];
        const gab = (q?.gabaritoDefinitivo || q?.gabaritoPreliminar || '').toUpperCase();

        if (!resp) {
          brancos++;
          updatedItems.push({ ...item, respostaUsuario: undefined, acertou: undefined });
        } else {
          const acertou = gab ? resp.toUpperCase() === gab : false;
          if (gab) {
            if (acertou) acertos++;
            else erros++;
            newResolutions.push({
              id: `res-sim-${now}-${item.ordem}`,
              questaoId: item.questaoId,
              respostaSelecionada: resp,
              acertou,
              timestamp: now,
            });
          }
          updatedItems.push({ ...item, respostaUsuario: resp, acertou: gab ? acertou : undefined });
        }
      }

      const notaLiquida = acertos - erros;
      await dbPut('simulados', {
        ...sim,
        acertos,
        erros,
        brancos,
        notaLiquida,
        finalizadoEm: now,
      });
      await dbPutMany('simulados_questoes', updatedItems);
      if (newResolutions.length > 0) await dbPutMany('resolucoes', newResolutions);
      await reloadAll();
    },
    [simulados, simuladosQuestoes, questoes, reloadAll]
  );

  const deleteSimulado = useCallback(
    async (simuladoId: string) => {
      await dbDelete('simulados', simuladoId);
      await dbDeleteByIndex('simulados_questoes', 'by_simulado', simuladoId);
      await reloadAll();
    },
    [reloadAll]
  );

  const addManualTrap = useCallback(
    async (input: { nome: string; descricao: string; disciplinaId: string; questaoIds: string[] }) => {
      const qMap = new Map(questoes.map((q) => [q.id, q]));
      const matched = input.questaoIds.map((id) => qMap.get(id)).filter((q): q is QuestaoRaioX => Boolean(q));
      const trap: ArmadilhaRegistro = {
        id: `trap-manual-${Date.now()}`,
        nome: input.nome.trim(),
        descricao: input.descricao.trim(),
        disciplinaId: input.disciplinaId,
        questoesIds: matched.map((q) => q.id),
        exemplos: matched.slice(0, 6).map((q) => ({
          questaoId: q.id,
          provaNome: q.nomeConcurso,
          ano: q.ano,
          numero: q.numero,
          trechoOriginal: q.enunciadoOriginal.slice(0, 240),
          gabarito: q.gabaritoDefinitivo || q.gabaritoPreliminar || 'Pendente',
          explicacao: input.descricao.trim(),
        })),
        ocorrencias: matched.length,
        concursosIds: Array.from(new Set(matched.map((q) => q.concursoId))),
        origem: 'manual',
        updatedAt: Date.now(),
      };
      await dbPut('armadilhas', trap);
      await reloadAll();
    },
    [questoes, reloadAll]
  );

  const doExportBackup = useCallback(async () => {
    const json = await exportRaioXBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `raiox_cebraspe_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const doImportBackup = useCallback(
    async (file: File) => {
      const text = await file.text();
      const ok = await importRaioXBackup(text);
      if (ok) {
        await logHistory({
          acao: 'backup_restore',
          status: 'sucesso',
          detalhes: `Backup restaurado a partir de "${file.name}".`,
          itensAfetados: 1,
        });
        await reloadAll();
        setStatusMessage('Backup do Raio-X restaurado com sucesso.');
      } else {
        setStatusMessage('Arquivo de backup inválido ou incompatível.');
      }
      return ok;
    },
    [logHistory, reloadAll]
  );

  const resetAllRaioX = useCallback(async () => {
    localStorage.setItem(USER_CLEARED_KEY, '1');
    localStorage.removeItem(SEED_VERSION_KEY);
    await dbClearAll();
    setSelectedProvaIds([]);
    await reloadAll();
    setStatusMessage('Base do Raio-X Cebraspe limpa com sucesso.');
  }, [reloadAll]);

  // Carregamento automático das 5 provas oficiais PRF (695 questões) + Edital Oficial na abertura
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await reloadAll();
        const userCleared = localStorage.getItem(USER_CLEARED_KEY) === '1';
        const seedVer = localStorage.getItem(SEED_VERSION_KEY);
        const existingProvas = await dbGetAll('provas');
        if (!cancelled && !userCleared && (existingProvas.length === 0 || seedVer !== CURRENT_SEED_VERSION)) {
          await importOfficialPrf5Exams({ silent: true });
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadAll, importOfficialPrf5Exams]);

  // ============================================================================
  // 5) DERIVADOS ANALÍTICOS REPRODUTÍVEIS (MEMOIZADOS)
  // ============================================================================
  const activeProvaFilter = selectedProvaIds.length > 0 ? selectedProvaIds : undefined;

  const activeProvas = useMemo(
    () => (activeProvaFilter ? provas.filter((p) => activeProvaFilter.includes(p.id)) : provas),
    [provas, activeProvaFilter]
  );

  const validatedQuestions = useMemo(
    () => filterOfficialValidatedQuestions(questoes, activeProvaFilter),
    [questoes, activeProvaFilter]
  );

  const activeEdital = editais[0] ?? null;

  const editalCross = useMemo(() => {
    if (!activeEdital) return [];
    const items = editalConteudos.filter((c) => c.editalId === activeEdital.id);
    return crossEditalWithHistoricalQuestions({
      conteudos: items,
      provas,
      questoes,
      disciplinas,
      assuntos,
      subassuntos,
      selectedProvaIds: activeProvaFilter,
    });
  }, [activeEdital, editalConteudos, provas, questoes, disciplinas, assuntos, subassuntos, activeProvaFilter]);

  const overview = useMemo(
    () =>
      computeOverviewMetrics({
        provas,
        questoes,
        editalConteudos: editalCross,
        selectedProvaIds: activeProvaFilter,
      }),
    [provas, questoes, editalCross, activeProvaFilter]
  );

  const disciplineStats = useMemo(
    () => computeDisciplineStats({ provas, questoes, disciplinas, selectedProvaIds: activeProvaFilter }),
    [provas, questoes, disciplinas, activeProvaFilter]
  );

  const topicStats = useMemo(
    () =>
      computeTopicRankings({
        provas,
        questoes,
        disciplinas,
        assuntos,
        subassuntos,
        selectedProvaIds: activeProvaFilter,
      }),
    [provas, questoes, disciplinas, assuntos, subassuntos, activeProvaFilter]
  );

  const examComparison = useMemo(
    () =>
      computeExamComparison({
        provas,
        questoes,
        disciplinas,
        assuntos,
        subassuntos,
        selectedProvaIds: activeProvaFilter,
      }),
    [provas, questoes, disciplinas, assuntos, subassuntos, activeProvaFilter]
  );

  const insights = useMemo(
    () =>
      generateAutomaticInsights({
        provas,
        questoes,
        disciplinas,
        assuntos,
        subassuntos,
        selectedProvaIds: activeProvaFilter,
      }),
    [provas, questoes, disciplinas, assuntos, subassuntos, activeProvaFilter]
  );

  const behavior = useMemo(
    () => analyzeBankBehavior({ questoes, selectedProvaIds: activeProvaFilter }),
    [questoes, activeProvaFilter]
  );

  const traps = useMemo(
    () =>
      buildAuditableTrapsCatalog({
        questoes,
        disciplinas,
        selectedProvaIds: activeProvaFilter,
        manualTraps,
      }),
    [questoes, disciplinas, activeProvaFilter, manualTraps]
  );

  const difficulty = useMemo(
    () =>
      analyzeDifficulty({
        questoes,
        disciplinas,
        resolucoes,
        minAmostraExigida: settings.minQuestoesConfiabilidade,
        selectedProvaIds: activeProvaFilter,
      }),
    [questoes, disciplinas, resolucoes, settings.minQuestoesConfiabilidade, activeProvaFilter]
  );

  const legislation = useMemo(
    () => analyzeLegislationAndJurisprudence({ questoes, selectedProvaIds: activeProvaFilter }),
    [questoes, activeProvaFilter]
  );

  const studyIntel = useMemo(
    () =>
      computeStudyIntelligence({
        provas,
        questoes,
        disciplinas,
        assuntos,
        resolucoes,
        mainPlatformAnswers: params?.mainPlatformAnswers,
        mainPlatformQuestions: params?.mainPlatformQuestions,
        minQuestoesConfiabilidade: settings.minQuestoesConfiabilidade,
        selectedProvaIds: activeProvaFilter,
      }),
    [
      provas,
      questoes,
      disciplinas,
      assuntos,
      resolucoes,
      params?.mainPlatformAnswers,
      params?.mainPlatformQuestions,
      settings.minQuestoesConfiabilidade,
      activeProvaFilter,
    ]
  );

  return {
    loading,
    processing,
    statusMessage,
    clearStatusMessage: () => setStatusMessage(null),
    // Entities
    concursos,
    provas,
    activeProvas,
    documentos,
    gabaritos,
    questoes,
    validatedQuestions,
    disciplinas,
    assuntos,
    subassuntos,
    classificacoes,
    editais,
    activeEdital,
    editalConteudos,
    simulados,
    simuladosQuestoes,
    resolucoes,
    revisoes,
    historico,
    // Filters & prefs
    selectedProvaIds,
    setSelectedProvaIds,
    settings,
    updateSettings,
    favorites,
    toggleFavorite,
    // Analytics
    overview,
    disciplineStats,
    topicStats,
    examComparison,
    insights,
    behavior,
    traps,
    difficulty,
    legislation,
    editalCross,
    studyIntel,
    // Actions
    createProva,
    deleteProva,
    uploadProvaDocument,
    uploadGabaritoDocument,
    applyGabaritoEntries,
    importOfficialPrf5Exams: () => importOfficialPrf5Exams(),
    updateQuestionReview,
    addAssunto,
    addSubassunto,
    uploadEditalDocument,
    loadOfficialEditalTemplate,
    recordRaioXResolution,
    createStrategicSimulado,
    finalizeSimulado,
    deleteSimulado,
    addManualTrap,
    doExportBackup,
    doImportBackup,
    resetAllRaioX,
  };
}

export type RaioXStore = ReturnType<typeof useRaioXStore>;
