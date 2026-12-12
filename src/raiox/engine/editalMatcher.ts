import type {
  AssuntoRaioX,
  DisciplinaRaioX,
  EditalConteudo,
  EditalRegistro,
  PrioridadeEdital,
  Prova,
  QuestaoRaioX,
  SubassuntoRaioX,
} from '../types';
import { filterOfficialValidatedQuestions, round2 } from './statsEngine';

export interface EditalCrossRow extends EditalConteudo {
  disciplinaNome: string;
  frequenciaAbsoluta: number;
  frequenciaRelativaDisciplinaPct: number;
  recorrenciaConcursosStr: string;
  recorrenciaPct: number;
  profundidadePredominante: string;
  possuiAlertaLegislativo: boolean;
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOPWORDS = new Set([
  'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'nas', 'nos', 'para', 'por',
  'com', 'sem', 'sobre', 'entre', 'ate', 'como', 'que', 'aos', 'seu', 'sua', 'seus',
  'suas', 'uma', 'um', 'uns', 'umas', 'pelo', 'pela', 'pelos', 'pelas', 'ou', 'a', 'o',
  'as', 'os', 'ao', 'nocoes', 'conceito', 'principais', 'gerais', 'geral',
]);

function extractMeaningfulTokens(text: string): string[] {
  return normalize(text)
    .split(' ')
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
}

function detectDisciplineFromHeading(line: string, disciplinas: DisciplinaRaioX[]): DisciplinaRaioX | null {
  const n = normalize(line);
  if (n.length > 95) return null;
  const aliases: Array<[RegExp, string]> = [
    [/lingua portuguesa|portugues/, 'lingua-portuguesa'],
    [/raciocinio logico|matematica/, 'raciocinio-logico-matematica'],
    [/informatica/, 'informatica'],
    [/fisica/, 'fisica'],
    [/etica|cidadania/, 'etica-e-cidadania'],
    [/geopolitica|atualidades/, 'geopolitica'],
    [/legislacao de transito|transito|ctb/, 'legislacao-de-transito'],
    [/direito administrativo/, 'direito-administrativo'],
    [/direito constitucional/, 'direito-constitucional'],
    [/direito processual penal|processo penal/, 'direito-processual-penal'],
    [/direito penal/, 'direito-penal'],
    [/legislacao especial/, 'legislacao-especial'],
    [/direitos humanos/, 'direitos-humanos'],
  ];
  for (const [rx, id] of aliases) {
    if (rx.test(n)) {
      return disciplinas.find((d) => d.id === id) ?? null;
    }
  }
  return null;
}

// Extrai hierarquia de itens programáticos a partir do texto de um Edital PDF/DOCX/TXT
export function parseEditalFromText(params: {
  editalId: string;
  rawText: string;
  disciplinas: DisciplinaRaioX[];
}): EditalConteudo[] {
  const { editalId, rawText, disciplinas } = params;
  const lines = rawText
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const items: EditalConteudo[] = [];
  let currentDisc: DisciplinaRaioX | null = null;
  let seq = 0;

  for (const line of lines) {
    const maybeDisc = detectDisciplineFromHeading(line, disciplinas);
    if (maybeDisc && !/^\d+\.\d+/.test(line)) {
      currentDisc = maybeDisc;
      continue;
    }

    if (!currentDisc) continue;

    // Captura itens numerados do conteúdo programático (ex: "1 Compreensão...", "1.2 Tipologia...", "3.1.1 ...")
    const itemMatch = line.match(/^(\d{1,2}(?:\.\d{1,2}){0,2})\s*[.)\-–]?\s+(.{6,})$/);
    if (itemMatch) {
      seq++;
      const codigo = itemMatch[1];
      const texto = itemMatch[2].replace(/\s+/g, ' ').trim();
      const isSub = codigo.includes('.');
      const dotCut = texto.split(/[.;:]/)[0]?.trim() || texto;
      items.push({
        id: `${editalId}::${currentDisc.id}::${codigo}::${seq}`,
        editalId,
        disciplinaId: currentDisc.id,
        bloco: currentDisc.bloco,
        codigoItem: codigo,
        assunto: isSub ? dotCut.slice(0, 110) : dotCut.slice(0, 110),
        subassunto: isSub ? texto.slice(0, 140) : undefined,
        textoOriginal: texto,
        questoesHistoricasIds: [],
        concursosPresentesIds: [],
        prioridade: 'cobertura',
        justificativaPrioridade: 'Aguardando cruzamento histórico.',
      });
    }
  }

  return items;
}

// Gera estrutura do Edital Oficial PRF (Cebraspe) a partir da taxonomia oficial quando usuário quiser iniciar rapidamente
export function buildOfficialPrfEditalTemplate(params: {
  disciplinas: DisciplinaRaioX[];
  assuntos: AssuntoRaioX[];
  subassuntos: SubassuntoRaioX[];
}): { edital: EditalRegistro; conteudos: EditalConteudo[] } {
  const editalId = 'edital-prf-oficial-vigente';
  const conteudos: EditalConteudo[] = [];

  for (const disc of params.disciplinas) {
    const discAssuntos = params.assuntos.filter((a) => a.disciplinaId === disc.id);
    discAssuntos.forEach((assunto, aIdx) => {
      const subs = params.subassuntos.filter((s) => s.assuntoId === assunto.id);
      if (subs.length === 0) {
        conteudos.push({
          id: `${editalId}::${assunto.id}`,
          editalId,
          disciplinaId: disc.id,
          bloco: disc.bloco,
          codigoItem: `${aIdx + 1}`,
          assunto: assunto.nome,
          textoOriginal: `${assunto.nome} (${assunto.palavrasChave.slice(0, 6).join(', ')})`,
          questoesHistoricasIds: [],
          concursosPresentesIds: [],
          prioridade: 'cobertura',
          justificativaPrioridade: '',
        });
      } else {
        subs.forEach((sub, sIdx) => {
          conteudos.push({
            id: `${editalId}::${sub.id}`,
            editalId,
            disciplinaId: disc.id,
            bloco: disc.bloco,
            codigoItem: `${aIdx + 1}.${sIdx + 1}`,
            assunto: assunto.nome,
            subassunto: sub.nome,
            textoOriginal: `${assunto.nome}: ${sub.nome}`,
            questoesHistoricasIds: [],
            concursosPresentesIds: [],
            prioridade: 'cobertura',
            justificativaPrioridade: '',
          });
        });
      }
    });
  }

  const edital: EditalRegistro = {
    id: editalId,
    nome: 'Edital Oficial PRF — Estrutura Programática Cebraspe (Blocos I, II e III)',
    ano: 2021,
    orgao: 'Polícia Rodoviária Federal (MJSP)',
    banca: 'CEBRASPE',
    totalItensExtraidos: conteudos.length,
    processadoEm: Date.now(),
  };

  return { edital, conteudos };
}

// Seção 10 — Cruzamento rigoroso do Edital com Questões Históricas (4 níveis de prioridade)
export function crossEditalWithHistoricalQuestions(params: {
  conteudos: EditalConteudo[];
  provas: Prova[];
  questoes: QuestaoRaioX[];
  disciplinas: DisciplinaRaioX[];
  assuntos: AssuntoRaioX[];
  subassuntos: SubassuntoRaioX[];
  selectedProvaIds?: string[];
}): EditalCrossRow[] {
  const { conteudos, provas, questoes, disciplinas, assuntos, subassuntos, selectedProvaIds } = params;
  const allowed = selectedProvaIds && selectedProvaIds.length > 0 ? new Set(selectedProvaIds) : null;
  const activeProvas = provas.filter((p) => !allowed || allowed.has(p.id));
  const totalConcursos = activeProvas.length;
  const latestYear = activeProvas.length > 0 ? Math.max(...activeProvas.map((p) => p.ano)) : 0;

  const validadas = filterOfficialValidatedQuestions(questoes, selectedProvaIds);
  const discMap = new Map(disciplinas.map((d) => [d.id, d]));
  const assuntoMap = new Map(assuntos.map((a) => [a.id, a]));
  const subMap = new Map(subassuntos.map((s) => [s.id, s]));

  const totalPorDisc = new Map<string, number>();
  for (const q of validadas) {
    totalPorDisc.set(q.disciplinaId, (totalPorDisc.get(q.disciplinaId) ?? 0) + 1);
  }

  return conteudos.map((item) => {
    const discQs = validadas.filter(
      (q) => q.disciplinaId === item.disciplinaId || q.disciplinasSecundarias.includes(item.disciplinaId)
    );

    const itemTokens = extractMeaningfulTokens(
      `${item.assunto} ${item.subassunto || ''} ${item.textoOriginal}`
    );

    // Vincula questões históricas por correspondência exata de taxonomia OU sobreposição semântica relevante
    const matched = discQs.filter((q) => {
      const qSub = subMap.get(q.subassuntoId);
      const qAss = assuntoMap.get(q.assuntoId);
      if (qSub && item.id.endsWith(`::${qSub.id}`)) return true;
      if (qAss && item.id.endsWith(`::${qAss.id}`)) return true;

      if (item.subassunto && qSub && normalize(qSub.nome) === normalize(item.subassunto)) return true;
      if (!item.subassunto && qAss && normalize(qAss.nome) === normalize(item.assunto)) return true;

      if (itemTokens.length === 0) return false;
      const haystack = normalize(
        `${qAss?.nome || ''} ${qSub?.nome || ''} ${q.enunciadoOriginal}`
      );
      let hits = 0;
      for (const tk of itemTokens) {
        if (haystack.includes(tk)) hits++;
      }
      const threshold = Math.min(2, itemTokens.length);
      return hits >= threshold && hits / itemTokens.length >= 0.35;
    });

    const concursosPresentesIds = Array.from(new Set(matched.map((q) => q.concursoId)));
    const ultimaAparicaoAno =
      matched.length > 0 ? Math.max(...matched.map((q) => q.ano)) : undefined;
    const recorrenciaPct =
      totalConcursos > 0 ? round2((concursosPresentesIds.length / totalConcursos) * 100) : 0;
    const discTotal = totalPorDisc.get(item.disciplinaId) ?? 0;
    const freqRelDisc = discTotal > 0 ? round2((matched.length / discTotal) * 100) : 0;
    const possuiAlertaLegislativo = matched.some(
      (q) => q.alertaDesatualizacao?.potencialmenteDesatualizada
    );

    // Profundidade predominante
    const depthCounts = new Map<string, number>();
    for (const q of matched) {
      for (const d of q.profundidade) {
        depthCounts.set(d, (depthCounts.get(d) ?? 0) + 1);
      }
    }
    const topDepth = Array.from(depthCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';

    // Cálculo multifatorial da prioridade estratégica (NUNCA apenas quantidade bruta!)
    // Considera: recorrência entre concursos, distribuição recente, peso estrutural do bloco (Bloco II CTB tem peso elevado na PRF), alerta legislativo e tamanho da amostra
    let score = 0;
    score += (recorrenciaPct / 100) * 40; // até 40 pts por recorrência entre concursos
    score += Math.min(25, matched.length * 1.8); // até 25 pts por volume
    if (ultimaAparicaoAno && latestYear && ultimaAparicaoAno >= latestYear - 2) score += 15; // recência
    if (item.bloco === 'Bloco II' || item.disciplinaId === 'lingua-portuguesa') score += 10; // peso estrutural na PRF
    if (possuiAlertaLegislativo) score += 6; // mudança legislativa eleva risco de cobrança atualizada

    let prioridade: PrioridadeEdital = 'cobertura';
    let justificativaPrioridade = '';

    if (matched.length === 0) {
      prioridade = 'cobertura';
      justificativaPrioridade =
        'Previsto no edital sem ocorrência registrada nos concursos analisados. NÃO é dispensável: estudar em nível de cobertura completa do edital.';
    } else if (score >= 62 && concursosPresentesIds.length >= Math.min(2, totalConcursos)) {
      prioridade = 'muito_alta';
      justificativaPrioridade = `Forte recorrência (${concursosPresentesIds.length}/${totalConcursos} concursos), ${matched.length} questões encontradas${ultimaAparicaoAno ? ` e cobrança até ${ultimaAparicaoAno}` : ''}.`;
    } else if (score >= 38) {
      prioridade = 'alta';
      justificativaPrioridade = `Incidência consistente (${matched.length} questões em ${concursosPresentesIds.length}/${totalConcursos} concursos)${possuiAlertaLegislativo ? ' com atenção a atualização legislativa' : ''}.`;
    } else if (score >= 18) {
      prioridade = 'media';
      justificativaPrioridade = `Incidência intermediária ou evidência histórica limitada (${matched.length} questão(ões) em ${concursosPresentesIds.length}/${totalConcursos} concursos).`;
    } else {
      prioridade = 'cobertura';
      justificativaPrioridade = `Baixa evidência histórica (${matched.length} ocorrência em ${totalConcursos} provas). Manter no ciclo de cobertura integral do edital.`;
    }

    return {
      ...item,
      questoesHistoricasIds: matched.map((q) => q.id),
      concursosPresentesIds,
      ultimaAparicaoAno,
      prioridade,
      justificativaPrioridade,
      disciplinaNome: discMap.get(item.disciplinaId)?.nome ?? item.disciplinaId,
      frequenciaAbsoluta: matched.length,
      frequenciaRelativaDisciplinaPct: freqRelDisc,
      recorrenciaConcursosStr: `${concursosPresentesIds.length} de ${totalConcursos}`,
      recorrenciaPct,
      profundidadePredominante: topDepth,
      possuiAlertaLegislativo,
    };
  });
}
