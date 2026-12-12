import type {
  DocumentoProva,
  GabaritoRegistro,
  QuestaoRaioX,
  RelatorioQualidadeExtracao,
} from '../types';

// Seção 3.3 — Validação rigorosa dos documentos antes da consolidação estatística
export function buildExtractionQualityReport(params: {
  documentoProva?: DocumentoProva;
  questoes: QuestaoRaioX[];
  gabaritos: GabaritoRegistro[];
  questoesEsperadas: number;
  avisosOcr?: string[];
}): RelatorioQualidadeExtracao {
  const { documentoProva, questoes, gabaritos, questoesEsperadas, avisosOcr = [] } = params;

  const paginasTexto = documentoProva?.paginasTexto ?? [];
  const totalPaginas = documentoProva?.totalPaginas ?? Math.max(1, ...questoes.map((q) => q.paginaOrigem), 1);
  const paginasProcessadas = paginasTexto.length || totalPaginas;

  const paginasSemTexto = paginasTexto
    .filter((p) => p.caracteres < 20)
    .map((p) => p.pagina);

  const paginasComOcr = paginasTexto.filter((p) => p.usouOcr).map((p) => p.pagina);

  const possiveisErrosOcr: string[] = [...avisosOcr];
  for (const p of paginasTexto) {
    if (p.usouOcr && (p.confiancaOcr ?? 100) < 80) {
      const msg = `Página ${p.pagina}: OCR com confiança ${p.confiancaOcr ?? 0}%`;
      if (!possiveisErrosOcr.includes(msg)) possiveisErrosOcr.push(msg);
    }
    // Heurística para artefatos de OCR (ex: excesso de símbolos estranhos)
    const weirdChars = (p.texto.match(/[|~^`¬§¤¦¨]/g) || []).length;
    if (weirdChars >= 8) {
      possiveisErrosOcr.push(`Página ${p.pagina}: alta incidência de caracteres atípicos (${weirdChars}).`);
    }
  }

  // Checagem de numeração
  const numCounts = new Map<number, number>();
  for (const q of questoes) {
    numCounts.set(q.numero, (numCounts.get(q.numero) ?? 0) + 1);
  }
  const numeracaoDuplicada = Array.from(numCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([num]) => num)
    .sort((a, b) => a - b);

  const maxNum = Math.max(questoesEsperadas, ...questoes.map((q) => q.numero), 0);
  const numeracaoFaltante: number[] = [];
  for (let n = 1; n <= maxNum; n++) {
    if (!numCounts.has(n)) numeracaoFaltante.push(n);
  }

  const questoesIncompletas = questoes
    .filter((q) => q.situacao === 'incompleta' || !q.validadaParaEstatisticas)
    .map((q) => q.numero)
    .sort((a, b) => a - b);

  const gabByNum = new Map(gabaritos.map((g) => [g.numero, g]));
  const gabaritoAssociado = gabaritos.length > 0;
  let gabaritoDivergencias = 0;
  let questoesAnuladas = 0;
  let questoesAlteradas = 0;

  for (const q of questoes) {
    const g = gabByNum.get(q.numero);
    if (q.situacao === 'anulada' || g?.situacao === 'anulada') questoesAnuladas++;
    if (q.situacao === 'alterada' || g?.situacao === 'alterada') questoesAlteradas++;
    if (g && g.gabaritoPreliminar && g.gabaritoDefinitivo && g.gabaritoPreliminar !== g.gabaritoDefinitivo) {
      gabaritoDivergencias++;
    }
  }

  // Verifica se há gabaritos sem questão correspondente
  const qNums = new Set(questoes.map((q) => q.numero));
  const gabSemQuestao = gabaritos.filter((g) => !qNums.has(g.numero)).length;

  const alertas: string[] = [];
  if (paginasSemTexto.length > 0) {
    alertas.push(`${paginasSemTexto.length} página(s) sem texto extraído: ${paginasSemTexto.join(', ')}.`);
  }
  if (questoesIncompletas.length > 0) {
    alertas.push(
      `${questoesIncompletas.length} questão(ões) incompleta(s) bloqueada(s) das estatísticas até revisão manual.`
    );
  }
  if (numeracaoFaltante.length > 0) {
    const preview = numeracaoFaltante.slice(0, 12).join(', ');
    alertas.push(
      `Numeração faltante (${numeracaoFaltante.length} itens): ${preview}${numeracaoFaltante.length > 12 ? '...' : ''}.`
    );
  }
  if (numeracaoDuplicada.length > 0) {
    alertas.push(`Numeração duplicada detectada: ${numeracaoDuplicada.join(', ')}.`);
  }
  if (!gabaritoAssociado) {
    alertas.push(
      'Gabarito ainda não associado: estatísticas de disciplina/assunto e estilo funcionam, mas análises de taxa Certo/Errado aguardam o gabarito.'
    );
  }
  if (gabSemQuestao > 0) {
    alertas.push(`${gabSemQuestao} item(ns) no gabarito não possuem questão extraída correspondente.`);
  }
  if (questoesAnuladas > 0) {
    alertas.push(`${questoesAnuladas} questão(ões) anulada(s) identificada(s).`);
  }
  if (questoesAlteradas > 0) {
    alertas.push(`${questoesAlteradas} questão(ões) com gabarito alterado entre preliminar e definitivo.`);
  }

  // Score ponderado de qualidade (0..100)
  const expected = Math.max(1, questoesEsperadas);
  const ratioExtracted = Math.min(1, questoes.length / expected);
  const ratioComplete =
    questoes.length > 0 ? (questoes.length - questoesIncompletas.length) / questoes.length : 0;
  let score = Math.round(ratioExtracted * 60 + ratioComplete * 30 + (gabaritoAssociado ? 10 : 0));
  if (numeracaoDuplicada.length > 0) score = Math.max(0, score - 10);
  if (possiveisErrosOcr.length > 0) score = Math.max(0, score - Math.min(15, possiveisErrosOcr.length * 3));

  const aprovadaParaEstatisticas =
    questoes.length > 0 && questoes.some((q) => q.validadaParaEstatisticas);

  return {
    totalPaginas,
    paginasProcessadas,
    paginasSemTexto,
    paginasComOcr,
    possiveisErrosOcr,
    questoesEsperadas,
    questoesExtraidas: questoes.length,
    questoesIncompletas,
    numeracaoFaltante,
    numeracaoDuplicada,
    gabaritoAssociado,
    gabaritoDivergencias,
    questoesAnuladas,
    questoesAlteradas,
    scoreQualidade: score,
    aprovadaParaEstatisticas,
    alertas,
    geradoEm: Date.now(),
  };
}
