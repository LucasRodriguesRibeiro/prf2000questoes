// ============================================================================
// RAIO-X CEBRASPE — MODELO DE DADOS RELACIONAL (20 ENTIDADES)
// ============================================================================

export type RaioXSection =
  | 'visao-geral'
  | 'provas-documentos'
  | 'banco-questoes'
  | 'analise-disciplina'
  | 'ranking-assuntos'
  | 'padroes-banca'
  | 'armadilhas'
  | 'dificuldade'
  | 'legislacao'
  | 'cruzamento-edital'
  | 'simulados-estrategicos'
  | 'meu-desempenho'
  | 'relatorios';

export type ProvaStatus = 'cadastrada' | 'processando' | 'extraida' | 'validada' | 'erro';
export type DocumentoTipo = 'prova' | 'gabarito_preliminar' | 'gabarito_definitivo' | 'edital';
export type DocumentoFormato = 'pdf' | 'docx' | 'txt';
export type QuestaoSituacao =
  | 'valida'
  | 'anulada'
  | 'alterada'
  | 'incompleta'
  | 'pendente_gabarito';

export type ProfundidadeTipo =
  | 'conhecimento_conceitual'
  | 'memorizacao_legislacao'
  | 'interpretacao_texto_legal'
  | 'aplicacao_pratica'
  | 'situacao_hipotetica'
  | 'jurisprudencia'
  | 'doutrina'
  | 'calculo_raciocinio'
  | 'interdisciplinar';

export type DificuldadeNivel = 'facil' | 'media' | 'dificil';
export type PrioridadeEdital = 'muito_alta' | 'alta' | 'media' | 'cobertura';
export type ClassificacaoOrigem = 'heuristica' | 'ia' | 'manual';

export const PROFUNDIDADE_LABELS: Record<ProfundidadeTipo, string> = {
  conhecimento_conceitual: 'Conhecimento conceitual',
  memorizacao_legislacao: 'Memorização de legislação',
  interpretacao_texto_legal: 'Interpretação de texto legal',
  aplicacao_pratica: 'Aplicação prática',
  situacao_hipotetica: 'Análise de situações hipotéticas',
  jurisprudencia: 'Jurisprudência',
  doutrina: 'Doutrina',
  calculo_raciocinio: 'Cálculo ou raciocínio',
  interdisciplinar: 'Conhecimento interdisciplinar',
};

export const DIFICULDADE_LABELS: Record<DificuldadeNivel, string> = {
  facil: 'Fácil',
  media: 'Média',
  dificil: 'Difícil',
};

export const PRIORIDADE_LABELS: Record<PrioridadeEdital, string> = {
  muito_alta: 'Prioridade Muito Alta',
  alta: 'Prioridade Alta',
  media: 'Prioridade Média',
  cobertura: 'Prioridade de Cobertura',
};

// 1. concursos
export interface Concurso {
  id: string;
  nome: string; // ex: "PRF 2019"
  ano: number;
  instituicao: string; // ex: "Polícia Rodoviária Federal (DPRF / MJSP)"
  bancaOriginal: string; // preserva nomenclatura histórica (ex: "CESPE/UnB", "CESPE | CEBRASPE")
  bancaNormalizada: string; // ex: "CEBRASPE"
  cargo: string; // ex: "Policial Rodoviário Federal"
  createdAt: number;
}

// Relatório de qualidade da extração (Seção 3.3)
export interface RelatorioQualidadeExtracao {
  totalPaginas: number;
  paginasProcessadas: number;
  paginasSemTexto: number[];
  paginasComOcr: number[];
  possiveisErrosOcr: string[];
  questoesEsperadas: number;
  questoesExtraidas: number;
  questoesIncompletas: number[];
  numeracaoFaltante: number[];
  numeracaoDuplicada: number[];
  gabaritoAssociado: boolean;
  gabaritoDivergencias: number;
  questoesAnuladas: number;
  questoesAlteradas: number;
  scoreQualidade: number; // 0..100
  aprovadaParaEstatisticas: boolean;
  alertas: string[];
  geradoEm: number;
}

// 2. provas
export interface Prova {
  id: string;
  concursoId: string;
  nomeConcurso: string;
  ano: number;
  instituicao: string;
  bancaOriginal: string;
  bancaNormalizada: string;
  cargo: string;
  tipoProva: string; // ex: "Objetiva (Certo/Errado)", "Objetiva (Múltipla Escolha)"
  formatoQuestoes: 'certo_errado' | 'multipla_escolha' | 'misto';
  quantidadeTotalQuestoes: number;
  quantidadeExtraida: number;
  documentoProvaId?: string;
  documentoGabaritoPreliminarId?: string;
  documentoGabaritoDefinitivoId?: string;
  status: ProvaStatus;
  dataProcessamento?: number;
  observacoes: string;
  qualidade?: RelatorioQualidadeExtracao;
  createdAt: number;
  updatedAt: number;
}

// 3. documentos
export interface DocumentoProva {
  id: string;
  provaId?: string; // undefined quando for edital
  editalId?: string;
  tipo: DocumentoTipo;
  nomeArquivo: string;
  formato: DocumentoFormato;
  tamanhoBytes: number;
  hashConteudo: string;
  blob?: Blob;
  totalPaginas: number;
  paginasTexto: Array<{
    pagina: number;
    texto: string;
    usouOcr: boolean;
    confiancaOcr?: number;
    caracteres: number;
  }>;
  uploadedAt: number;
}

// 4. gabaritos
export interface GabaritoRegistro {
  id: string; // `${provaId}::${numero}`
  provaId: string;
  numero: number;
  gabaritoPreliminar?: string; // 'CERTO' | 'ERRADO' | 'A'..'E' | 'ANULADA'
  gabaritoDefinitivo?: string;
  situacao: 'valida' | 'anulada' | 'alterada' | 'pendente';
  documentoPreliminarId?: string;
  documentoDefinitivoId?: string;
  updatedAt: number;
}

// 5. disciplinas
export interface DisciplinaRaioX {
  id: string;
  nome: string;
  bloco: 'Bloco I' | 'Bloco II' | 'Bloco III';
  oficialEdital: boolean;
  ordem: number;
}

// 6. assuntos
export interface AssuntoRaioX {
  id: string;
  disciplinaId: string;
  nome: string;
  palavrasChave: string[];
  criadoManualmente?: boolean;
}

// 7. subassuntos
export interface SubassuntoRaioX {
  id: string;
  disciplinaId: string;
  assuntoId: string;
  nome: string;
  palavrasChave: string[];
  criadoManualmente?: boolean;
}

export interface AlternativaRaioX {
  letra: string;
  texto: string;
}

// 8. questoes
export interface QuestaoRaioX {
  id: string; // determinístico: `${provaId}::${numero}` (evita duplicação!)
  concursoId: string;
  provaId: string;
  nomeConcurso: string;
  ano: number;
  bancaOriginal: string;
  bancaNormalizada: string;
  cargo: string;
  numero: number;
  numeroLabel: string; // ex: "1", "1.1" (para PRF 2002 blocos 1-40 x 5)
  formato: 'certo_errado' | 'multipla_escolha';
  disciplinaId: string;
  disciplinasSecundarias: string[]; // interdisciplinaridade SEM duplicar na contagem geral
  assuntoId: string;
  subassuntoId: string;
  conteudoEspecifico: string;
  textoBase?: string;
  comando?: string;
  enunciadoOriginal: string; // preservado fielmente sem alteração
  alternativas?: AlternativaRaioX[];
  gabaritoPreliminar?: string;
  gabaritoDefinitivo?: string;
  situacao: QuestaoSituacao;
  paginaOrigem: number;
  documentoId?: string;
  validadaParaEstatisticas: boolean; // false se incompleta — nunca entra silenciosamente
  revisadaManualmente: boolean;
  profundidade: ProfundidadeTipo[];
  dificuldadeEstimada: DificuldadeNivel;
  dificuldadeManual?: DificuldadeNivel;
  armadilhasIds: string[];
  dispositivosLegais: string[]; // referências reais encontradas
  alertaDesatualizacao?: {
    potencialmenteDesatualizada: boolean;
    motivo: string;
    verificadaEm?: number;
  };
  explicacao?: string;
  origemQuestao: 'oficial' | 'inedita_ia'; // nunca misturar sem identificação clara!
  createdAt: number;
  updatedAt: number;
}

// 9. questao_classificacoes
export interface QuestaoClassificacao {
  id: string; // igual ao questaoId
  questaoId: string;
  disciplinaId: string;
  assuntoId: string;
  subassuntoId: string;
  origem: ClassificacaoOrigem;
  confianca: number; // 0..100
  justificativa: string;
  updatedAt: number;
}

// 10. padroes_cobranca
export interface PadraoCobranca {
  id: string;
  categoria: 'enunciado' | 'certo_errado' | 'expressao' | 'estrutura';
  nome: string;
  descricao: string;
  ocorrencias: number;
  percentual: number;
  questoesIds: string[];
  concursosIds: string[];
  calculadoEm: number;
}

// 11. armadilhas
export interface ArmadilhaRegistro {
  id: string;
  nome: string;
  descricao: string;
  disciplinaId: string;
  assuntoId?: string;
  questoesIds: string[];
  exemplos: Array<{
    questaoId: string;
    provaNome: string;
    ano: number;
    numero: number;
    trechoOriginal: string;
    gabarito: string;
    explicacao: string;
  }>;
  ocorrencias: number;
  concursosIds: string[];
  origem: ClassificacaoOrigem;
  updatedAt: number;
}

// 12. dispositivos_legais
export interface DispositivoLegalRegistro {
  id: string;
  legislacao: string; // ex: "Código de Trânsito Brasileiro (Lei 9.503/1997)"
  dispositivo: string; // ex: "Art. 165"
  tipo: 'artigo' | 'sumula' | 'resolucao' | 'decreto' | 'lei';
  questoesIds: string[];
  concursosIds: string[];
  statusVigencia: 'vigente' | 'alterado_posteriormente' | 'verificar';
  notaAtualizacao?: string;
  validadoManualmente: boolean;
  updatedAt: number;
}

// 13. edital
export interface EditalRegistro {
  id: string;
  nome: string;
  ano: number;
  orgao: string;
  banca: string;
  documentoId?: string;
  totalItensExtraidos: number;
  processadoEm: number;
}

// 14. edital_conteudos
export interface EditalConteudo {
  id: string;
  editalId: string;
  disciplinaId: string;
  bloco: 'Bloco I' | 'Bloco II' | 'Bloco III';
  codigoItem: string; // ex: "1.2"
  assunto: string;
  subassunto?: string;
  textoOriginal: string;
  pesoInformado?: number;
  questoesHistoricasIds: string[];
  concursosPresentesIds: string[];
  ultimaAparicaoAno?: number;
  prioridade: PrioridadeEdital;
  justificativaPrioridade: string;
}

// 15. analises
export interface AnaliseRegistro {
  id: string;
  escopo: 'geral' | 'disciplina' | 'comportamento' | 'edital';
  referenciaId?: string; // ex: disciplinaId
  concursosConsideradosIds: string[];
  totalQuestoesBase: number;
  fatosEstatisticos: string[];
  padroesObservados: string[];
  interpretacaoIA: string[];
  hipoteses: string[];
  recomendacoes: string[];
  questoesEvidenciaIds: string[];
  origem: ClassificacaoOrigem;
  geradaEm: number;
}

// 16. simulados
export interface SimuladoRaioX {
  id: string;
  titulo: string;
  modo:
    | 'disciplina'
    | 'assunto'
    | 'completo'
    | 'espelho_prova'
    | 'recorrentes'
    | 'dificeis'
    | 'revisao_erros';
  provaReferenciaId?: string;
  contemQuestoesIneditas: boolean;
  totalQuestoes: number;
  acertos?: number;
  erros?: number;
  brancos?: number;
  notaLiquida?: number;
  finalizadoEm?: number;
  criadoEm: number;
}

// 17. simulados_questoes
export interface SimuladoQuestao {
  id: string; // `${simuladoId}::${ordem}`
  simuladoId: string;
  questaoId: string;
  ordem: number;
  respostaUsuario?: string;
  acertou?: boolean;
}

// 18. resolucoes
export interface ResolucaoRaioX {
  id: string;
  questaoId: string;
  respostaSelecionada: string;
  acertou: boolean;
  tempoSegundos?: number;
  favorita?: boolean;
  anotacao?: string;
  timestamp: number;
}

// 19. revisoes (histórico de alterações manuais — Seção 4.5)
export interface RevisaoHistorico {
  id: string;
  questaoId: string;
  campo:
    | 'disciplinaId'
    | 'assuntoId'
    | 'subassuntoId'
    | 'gabaritoDefinitivo'
    | 'situacao'
    | 'enunciadoOriginal'
    | 'dificuldadeManual'
    | 'profundidade'
    | 'dispositivosLegais';
  valorAnterior: string;
  valorNovo: string;
  motivo?: string;
  timestamp: number;
}

// 20. historico_processamento
export interface HistoricoProcessamento {
  id: string;
  provaId?: string;
  editalId?: string;
  documentoId?: string;
  acao:
    | 'upload'
    | 'extracao_texto'
    | 'ocr'
    | 'parse_questoes'
    | 'associacao_gabarito'
    | 'classificacao'
    | 'validacao'
    | 'reprocessamento'
    | 'importacao_seed'
    | 'backup_restore';
  status: 'sucesso' | 'alerta' | 'erro';
  detalhes: string;
  itensAfetados: number;
  timestamp: number;
}

// Configurações locais do módulo (sem expor segredos)
export interface RaioXSettings {
  minQuestoesConfiabilidade: number; // padrão 5 (Seção 12)
  aiProvider: 'none' | 'gemini' | 'openai';
  aiApiKey?: string;
  aiModel?: string;
}

export const STORE_NAMES = [
  'concursos',
  'provas',
  'documentos',
  'gabaritos',
  'questoes',
  'disciplinas',
  'assuntos',
  'subassuntos',
  'questao_classificacoes',
  'padroes_cobranca',
  'armadilhas',
  'dispositivos_legais',
  'edital',
  'edital_conteudos',
  'analises',
  'simulados',
  'simulados_questoes',
  'resolucoes',
  'revisoes',
  'historico_processamento',
] as const;

export type StoreName = (typeof STORE_NAMES)[number];
