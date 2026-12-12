import type { DisciplinaRaioX, AssuntoRaioX, SubassuntoRaioX } from '../types';

// Taxonomia oficial de 3 níveis baseada estritamente no Edital da PRF (Blocos I, II e III)
// Nível 1: Disciplina | Nível 2: Assunto | Nível 3: Subassunto

interface RawSub {
  id: string;
  nome: string;
  kw: string[];
}

interface RawAssunto {
  id: string;
  nome: string;
  kw: string[];
  subs: RawSub[];
}

interface RawDisc {
  id: string;
  nome: string;
  bloco: 'Bloco I' | 'Bloco II' | 'Bloco III';
  ordem: number;
  assuntos: RawAssunto[];
}

const PRF_TAXONOMY: RawDisc[] = [
  {
    id: 'lingua-portuguesa',
    nome: 'Língua Portuguesa',
    bloco: 'Bloco I',
    ordem: 1,
    assuntos: [
      {
        id: 'lp-compreensao',
        nome: 'Compreensão e Interpretação de Textos',
        kw: ['infere-se', 'depreende-se', 'conclui-se', 'texto', 'autor', 'ideia', 'argumentação', 'sentido', 'subentende-se', 'objetivo do texto', 'parágrafo'],
        subs: [
          { id: 'lp-comp-inferencia', nome: 'Inferência e Ideias Implícitas', kw: ['infere-se', 'depreende-se', 'subentende-se', 'conclui-se'] },
          { id: 'lp-comp-tipologia', nome: 'Tipologia e Gêneros Textuais', kw: ['dissertativo', 'narrativo', 'descritivo', 'gênero', 'função poética', 'charge', 'subjetividade'] },
          { id: 'lp-comp-vocabulario', nome: 'Semântica e Vocabulário Contextual', kw: ['substituída por', 'sentido de', 'sinônimo', 'conotativo', 'associada à ideia'] },
        ],
      },
      {
        id: 'lp-coesao-reescrita',
        nome: 'Coesão, Coerência e Reescritura',
        kw: ['reescrito', 'reescrita', 'refere-se', 'retoma', 'coesão', 'coerência', 'pronome', 'remete', 'conjunção', 'locução'],
        subs: [
          { id: 'lp-coesao-ref', nome: 'Coesão Referencial (Pronomes e Elipses)', kw: ['refere-se', 'retoma', 'remete', 'formas pronominais', 'vocábulo “um”', 'pronome'] },
          { id: 'lp-coesao-seq', nome: 'Coesão Sequencial e Conectivos', kw: ['conjunção', 'expressão', 'ideia de causa', 'comparação', 'oposição', 'condição', 'finalidade'] },
          { id: 'lp-reescritura', nome: 'Reescritura de Frases e Parágrafos', kw: ['reescrito', 'sem prejuízo', 'correção gramatical', 'mantidos os sentidos'] },
        ],
      },
      {
        id: 'lp-sintaxe',
        nome: 'Sintaxe, Pontuação e Concordância',
        kw: ['vírgula', 'vírgulas', 'sujeito', 'oração', 'período', 'concordância', 'crase', 'regência', 'colocação pronominal', 'deslocado', 'partícula “se”'],
        subs: [
          { id: 'lp-pontuacao', nome: 'Emprego dos Sinais de Pontuação', kw: ['vírgula', 'vírgulas', 'ponto final', 'isolado por', 'demarcada'] },
          { id: 'lp-crase-regencia', nome: 'Regência e Emprego do Sinal de Crase', kw: ['crase', 'preposição', 'regência', 'à ', 'às '] },
          { id: 'lp-colocacao', nome: 'Colocação Pronominal e Vozes Verbais', kw: ['deslocado', 'próclise', 'ênclise', 'voz', 'passiva', 'partícula “se”', 'sujeito indeterminado'] },
          { id: 'lp-concordancia', nome: 'Concordância Verbal e Nominal', kw: ['flexão de número', 'plural', 'singular', 'sujeito da forma verbal', 'concordância'] },
        ],
      },
      {
        id: 'lp-morfologia-ortografia',
        nome: 'Morfologia, Ortografia e Redação Oficial',
        kw: ['acento', 'acentuação', 'ortografia', 'prefixo', 'tempo verbal', 'modo verbal', 'comunicações oficiais', 'ofício', 'fecho', 'vossa senhoria', 'pronome de tratamento'],
        subs: [
          { id: 'lp-ortografia', nome: 'Ortografia e Acentuação Gráfica', kw: ['acento', 'acentuação', 'grafia', 'prefixo'] },
          { id: 'lp-verbos', nome: 'Tempos e Modos Verbais', kw: ['forma verbal', 'tempo verbal', 'modo verbal', 'gerúndio', 'pretérito'] },
          { id: 'lp-redacao-oficial', nome: 'Manual de Redação da Presidência', kw: ['comunicações oficiais', 'padrão ofício', 'exposição de motivos', 'vocativo', 'vossa senhoria'] },
        ],
      },
    ],
  },
  {
    id: 'raciocinio-logico-matematica',
    nome: 'Raciocínio Lógico-Matemático',
    bloco: 'Bloco I',
    ordem: 2,
    assuntos: [
      {
        id: 'rlm-funcoes-sequencias',
        nome: 'Funções, Gráficos e Sequências (PA/PG)',
        kw: ['função', 'sequência', 'progressão aritmética', 'progressão geométrica', 'termo', 'f(x)', 'modelo linear', 'equação', 'quadrática', 'exponencial', 'inclinação'],
        subs: [
          { id: 'rlm-funcoes', nome: 'Função Afim, Quadrática e Exponencial', kw: ['função afim', 'modelo linear', 'f(x)', 'exponencial', 'quadrática', 'gráfico'] },
          { id: 'rlm-papg', nome: 'Sequências Numéricas, PA e PG', kw: ['sequência', 'progressão aritmética', 'progressão geométrica', 'n-ésimo termo', 'razão'] },
        ],
      },
      {
        id: 'rlm-prob-est',
        nome: 'Probabilidade, Estatística e Contagem',
        kw: ['probabilidade', 'chance', 'média aritmética', 'mediana', 'desvio-padrão', 'moda', 'análise combinatória', 'maneiras', 'formas diferentes', 'fatorial'],
        subs: [
          { id: 'rlm-prob', nome: 'Probabilidade e Probabilidade Condicional', kw: ['probabilidade', 'chance', 'aleatoriamente'] },
          { id: 'rlm-estatistica', nome: 'Estatística Descritiva (Média, Mediana, Desvio)', kw: ['média', 'mediana', 'desvio-padrão', 'moda'] },
          { id: 'rlm-combinatoria', nome: 'Análise Combinatória e Contagem', kw: ['formas diferentes', 'acomodadas', '16!', 'arranjo', 'combinação'] },
        ],
      },
      {
        id: 'rlm-aritmetica-geometria',
        nome: 'Porcentagem, Regra de Três, Sistemas e Geometria',
        kw: ['porcentagem', '%', 'regra de três', 'proporcional', 'equipe', 'operários', 'triângulo', 'área', 'cilindro', 'cone', 'cubos', 'vista frontal', 'vista superior', 'montante', 'juros', 'taxa'],
        subs: [
          { id: 'rlm-porcentagem', nome: 'Porcentagem, Razão e Regra de Três', kw: ['%', 'operários', 'regra de três', 'proporcional', 'taxa', 'decréscimo', 'aumento'] },
          { id: 'rlm-geometria', nome: 'Geometria Plana, Espacial e Visão Espacial', kw: ['triângulo', 'área', 'cilindro', 'cone', 'cubos', 'vista frontal', 'vista superior', 'escala', 'trapézio'] },
          { id: 'rlm-sistemas', nome: 'Equações e Sistemas Lineares', kw: ['casas populares', 'escolas', 'postos de saúde', 'multas', 'celas'] },
        ],
      },
      {
        id: 'rlm-logica',
        nome: 'Estruturas Lógicas e Proposições',
        kw: ['proposição', 'se então', 'vogais', 'negação', 'equivalência', 'tautologia', 'tabela', 'verdadeira', 'condutores'],
        subs: [
          { id: 'rlm-proposicoes', nome: 'Proposições, Equivalências e Condicional', kw: ['proposição', 'se ', 'então', 'verdadeira'] },
          { id: 'rlm-associacao', nome: 'Associação Lógica e Dedução', kw: ['tabela', 'autuados', 'placas', 'retirar a tinta'] },
        ],
      },
    ],
  },
  {
    id: 'informatica',
    nome: 'Informática',
    bloco: 'Bloco I',
    ordem: 3,
    assuntos: [
      {
        id: 'inf-seguranca',
        nome: 'Segurança da Informação, Malware e Criptografia',
        kw: ['vírus', 'worm', 'spyware', 'anti-spyware', 'phishing', 'pharming', 'spam', 'hoax', 'firewall', 'criptografia', 'assinatura digital', 'certificado', 'sniffer', 'backdoor', 'dns cache'],
        subs: [
          { id: 'inf-malware', nome: 'Pragas Virtuais (Vírus, Worms, Spyware, Phishing)', kw: ['vírus', 'worm', 'spyware', 'phishing', 'pharming', 'spam', 'hoax', 'backdoor'] },
          { id: 'inf-protecao', nome: 'Criptografia, Firewall e Certificação Digital', kw: ['criptografia', 'assinatura digital', 'certificado', 'firewall'] },
        ],
      },
      {
        id: 'inf-redes-cloud',
        nome: 'Redes, Internet, Navegadores e Nuvem',
        kw: ['navegador', 'chrome', 'firefox', 'edge', 'internet explorer', 'protocolo', 'ftp', 'smtp', 'nntp', 'nuvem', 'saas', 'cloud', 'acesso remoto', 'pacotes', 'qualidade de serviço', 'cookies', 'e-mail', 'correio eletrônico', 'outlook', 'thunderbird', 'webmail', 'url'],
        subs: [
          { id: 'inf-protocolos', nome: 'Protocolos, Redes e Acesso Remoto', kw: ['protocolo', 'ftp', 'smtp', 'pacotes', 'acesso remoto', 'tcp/ip', 'adsl', 'dial-up'] },
          { id: 'inf-nuvem', nome: 'Computação em Nuvem (SaaS, PaaS, IaaS)', kw: ['nuvem', 'saas', 'cloud'] },
          { id: 'inf-navegadores-email', nome: 'Navegadores e Correio Eletrônico', kw: ['chrome', 'firefox', 'internet explorer', 'cookies', 'outlook', 'thunderbird', 'webmail', 'correio eletrônico'] },
        ],
      },
      {
        id: 'inf-escritorio-so',
        nome: 'Sistemas Operacionais, Hardware e Suítes de Escritório',
        kw: ['word', 'excel', 'broffice', 'writer', 'calc', 'impress', 'windows', 'linux', 'software livre', 'copyleft', 'ram', 'pentium', 'risc', 'cisc', 'teclado', 'lixeira', 'planilha', 'célula'],
        subs: [
          { id: 'inf-suites', nome: 'Editores de Texto, Planilhas e Apresentações', kw: ['word', 'excel', 'writer', 'calc', 'impress', 'planilha', 'célula', 'parágrafo'] },
          { id: 'inf-so-hw', nome: 'Windows, Linux, Software Livre e Hardware', kw: ['windows', 'linux', 'software livre', 'ram', 'microprocessador', 'plug and play', 'menu iniciar'] },
        ],
      },
    ],
  },
  {
    id: 'fisica',
    nome: 'Física',
    bloco: 'Bloco I',
    ordem: 4,
    assuntos: [
      {
        id: 'fis-cinematica-dinamica',
        nome: 'Cinemática, Dinâmica e Leis de Newton',
        kw: ['projétil', 'velocidade', 'aceleração', 'centrípeta', 'atrito', 'curva', 'derrapar', 'gravidade', 'm/s', 'km/h', 'força resultante', 'movimento harmônico', 'período'],
        subs: [
          { id: 'fis-cinematica', nome: 'Cinemática e Lançamento de Projéteis', kw: ['projétil', 'alvo', 'direção horizontal', 'trajetória'] },
          { id: 'fis-dinamica', nome: 'Dinâmica, Atrito e Movimento Circular', kw: ['centrípeta', 'atrito', 'derrapar', 'curva circular', 'força resultante'] },
        ],
      },
      {
        id: 'fis-energia-colisoes',
        nome: 'Trabalho, Energia, Impulso e Colisões',
        kw: ['trabalho', 'energia cinética', 'energia potencial', 'energia mecânica', 'quantidade de movimento', 'colisão', 'colida', 'frenagem', 'joule', ' j '],
        subs: [
          { id: 'fis-energia', nome: 'Trabalho e Conservação de Energia', kw: ['trabalho', 'energia cinética', 'energia potencial', 'energia mecânica', 'frenagem'] },
          { id: 'fis-colisoes', nome: 'Conservação da Quantidade de Movimento e Colisões', kw: ['quantidade de movimento', 'colisão', 'colida', 'bala de revólver'] },
        ],
      },
      {
        id: 'fis-ondulatoria',
        nome: 'Ondulatória, MHS e Efeito Doppler',
        kw: ['doppler', 'frequência', 'sirene', 'som', 'hz', 'harmônico simples', 'oscile'],
        subs: [
          { id: 'fis-doppler', nome: 'Efeito Doppler e Acústica', kw: ['doppler', 'sirene', 'frequência', 'hz', 'som'] },
          { id: 'fis-mhs', nome: 'Movimento Harmônico Simples (MHS)', kw: ['harmônico simples', 'oscile', 'período'] },
        ],
      },
    ],
  },
  {
    id: 'etica-e-cidadania',
    nome: 'Ética e Cidadania',
    bloco: 'Bloco I',
    ordem: 5,
    assuntos: [
      {
        id: 'et-codigo-etica',
        nome: 'Código de Ética do Servidor (Decreto nº 1.171/1994)',
        kw: ['ética', 'moralidade', 'comissão de ética', 'censura', 'servidor público', 'embriagado', 'filas', 'desumanidade', 'primados maiores', 'publicidade de ato', 'honesto e desonesto', 'desviar outro servidor'],
        subs: [
          { id: 'et-principios', nome: 'Ética, Moralidade e Primados Maiores', kw: ['moralidade', 'bem e o mal', 'primados maiores', 'honesto e desonesto', 'publicidade'] },
          { id: 'et-deveres-vedacoes', nome: 'Deveres, Vedações e Comissão de Ética (Censura)', kw: ['comissão de ética', 'censura', 'embriagado', 'filas', 'desviar outro servidor', 'registros'] },
        ],
      },
      {
        id: 'et-cidadania-historia',
        nome: 'Cidadania, Práticas Policiais e História da PRF',
        kw: ['história da prf', 'grandes eventos esportivos', 'atividades educativas', 'pluralismo jurídico', 'cidadania', 'disparos de arma de fogo para o alto', 'bloqueio', 'manifestação'],
        subs: [
          { id: 'et-historia-prf', nome: 'História e Atuação Institucional da PRF', kw: ['história da prf', 'grandes eventos', 'atividades educativas'] },
          { id: 'et-espaco-publico', nome: 'Práticas Policiais, Uso da Força e Cidadania', kw: ['pluralismo jurídico', 'cidadania', 'disparos', 'manifestantes', 'bloqueio'] },
        ],
      },
    ],
  },
  {
    id: 'geopolitica',
    nome: 'Geopolítica Brasileira e Atualidades',
    bloco: 'Bloco I',
    ordem: 6,
    assuntos: [
      {
        id: 'geo-transportes-territorio',
        nome: 'Infraestrutura, Transportes e Território',
        kw: ['modal rodoviário', 'frete', 'rede rodoviária', 'ferroviário', 'interoceânica', 'milton santos', 'território', 'globalização', 'malha rodoviária'],
        subs: [
          { id: 'geo-modais', nome: 'Modais de Transporte e Integração Rodoviária', kw: ['modal rodoviário', 'frete', 'ferrovias', 'interoceânica', 'malha rodoviária'] },
          { id: 'geo-globalizacao', nome: 'Globalização, Território em Rede e Economia', kw: ['globalização', 'pib', 'setor de serviços', 'agropecuário', 'milton santos', 'zona franca', 'suframa'] },
        ],
      },
      {
        id: 'geo-urbanizacao-social',
        nome: 'Urbanização, Demografia, Meio Ambiente e Política Externa',
        kw: ['urbanização', 'êxodo rural', 'centro-oeste', 'amazônia', 'hidrelétricas', 'desenvolvimento sustentável', 'carajás', 'ongs', 'reforma agrária', 'onu', 'alca', 'omc', 'dengue', 'era vargas', 'regime militar', 'violência'],
        subs: [
          { id: 'geo-regioes', nome: 'Urbanização, Migrações e Regiões Brasileiras', kw: ['urbanização', 'êxodo rural', 'centro-oeste', 'brasília', 'zona franca', 'carajás'] },
          { id: 'geo-meio-ambiente', nome: 'Meio Ambiente, Energia e Conflitos Agrários', kw: ['amazônia', 'desmatamento', 'florestas', 'hidrelétricas', 'ongs', 'reforma agrária', 'crise energética'] },
          { id: 'geo-historia-relacoes', nome: 'História Contemporânea e Política Externa', kw: ['onu', 'alca', 'omc', 'era vargas', 'regime militar', 'narcotráfico', 'colômbia'] },
        ],
      },
    ],
  },
  {
    id: 'legislacao-de-transito',
    nome: 'Legislação de Trânsito (CTB e Resoluções CONTRAN)',
    bloco: 'Bloco II',
    ordem: 7,
    assuntos: [
      {
        id: 'ctb-crimes',
        nome: 'Crimes de Trânsito (Arts. 291 a 312)',
        kw: ['crime de trânsito', 'disputa automobilística', 'racha', 'atropelou', 'lesão corporal culposa', 'homicídio culposo', 'prestou socorro', 'omissão de socorro', 'violar a suspensão', 'perigo de dano', 'velocidade incompatível', 'embriaguez', 'alcoolemia', 'bafômetro', 'etilômetro', 'modificar o estado do lugar'],
        subs: [
          { id: 'ctb-crimes-gerais', nome: 'Disposições Gerais, Agravantes e Ação Penal', kw: ['agravadas', 'aumentadas até a metade', 'juizados especiais', 'flagrante', 'fiança', 'medida cautelar'] },
          { id: 'ctb-crimes-especie', nome: 'Crimes em Espécie (Art. 302 a 312)', kw: ['racha', 'atropelou', 'socorro', 'embriaguez', 'perigo de dano', 'velocidade incompatível', 'sem habilitação'] },
        ],
      },
      {
        id: 'ctb-infracoes-penalidades',
        nome: 'Infrações, Penalidades, Medidas Administrativas e Processo',
        kw: ['infração', 'gravíssima', 'grave', 'média', 'leve', 'multa', 'retenção', 'remoção', 'recolhimento', 'apreensão', 'suspensão do direito de dirigir', 'cassação', 'notificação', 'auto de infração', 'pontuação', 'reciclagem', 'jari', 'cinto de segurança', 'ultrapassar pelo acostamento'],
        subs: [
          { id: 'ctb-penalidades', nome: 'Penalidades e Medidas Administrativas', kw: ['multa', 'retenção', 'remoção', 'recolhimento', 'suspensão', 'cassação', 'reciclagem', 'pontuação'] },
          { id: 'ctb-infracoes', nome: 'Infrações em Espécie (Arts. 161 a 255)', kw: ['cinto', 'acostamento', 'estacionou', 'fumaça', 'calçado', 'fones', 'descalço', 'combustível', 'lacre'] },
          { id: 'ctb-processo-adm', nome: 'Auto de Infração, Notificação e Recursos', kw: ['notificação', 'auto de infração', 'defesa da autuação', 'jari', 'licenciado no exterior'] },
        ],
      },
      {
        id: 'ctb-circulacao-sinalizacao',
        nome: 'Normas de Circulação, Velocidade e Sinalização',
        kw: ['velocidade máxima', 'rodovias de pista dupla', 'sinalização', 'semáforo', 'prevalência', 'placa', 'regulamentação', 'advertência', 'indicação', 'faixa de pedestres', 'rotatória', 'preferência', 'conversão', 'ultrapassagem', 'lado direito', 'bicicleta', 'ciclista', 'pedestre', 'animais', 'tração animal', 'apito', 'silvos'],
        subs: [
          { id: 'ctb-circulacao', nome: 'Regras Gerais de Circulação, Preferência e Velocidade', kw: ['velocidade máxima', 'preferência', 'rotatória', 'conversão', 'faixa da direita', 'lado direito', 'ambulância'] },
          { id: 'ctb-sinalizacao', nome: 'Sinalização Vertical, Horizontal e Prevalência', kw: ['prevalência', 'sinalização', 'placa', 'regulamentação', 'advertência', 'linha de retenção', 'apito'] },
        ],
      },
      {
        id: 'ctb-snt-prf-habilitacao',
        nome: 'SNT, Competências da PRF, Veículos e Habilitação (CNH)',
        kw: ['sistema nacional de trânsito', 'snt', 'contran', 'denatran', 'dnit', 'competências da prf', 'cnh', 'habilitação', 'permissão para dirigir', 'categoria', 'escolares', 'crv', 'crlv', 'licenciamento', 'registro', 'placa de representação', 'veículo de coleção', 'tara', 'caminhonete'],
        subs: [
          { id: 'ctb-snt', nome: 'Sistema Nacional de Trânsito e Competência da PRF', kw: ['sistema nacional de trânsito', 'snt', 'contran', 'denatran', 'dnit', 'competência da prf', 'receitas oriundas das multas'] },
          { id: 'ctb-habilitacao', nome: 'Habilitação, Categorias e Condutor de Escolares', kw: ['cnh', 'permissão para dirigir', 'categoria', 'escolares', 'exames de aptidão'] },
          { id: 'ctb-veiculos', nome: 'Classificação, Registro, Licenciamento e Placas', kw: ['crv', 'crlv', 'licenciamento', 'placa', 'veículo novo', 'tara', 'modificações de veículos', 'baixa'] },
        ],
      },
      {
        id: 'ctb-resolucoes',
        nome: 'Resoluções do CONTRAN (Fiscalização, Cargas, Crianças, Motos)',
        kw: ['resolução', 'resoluções do contran', 'película', 'transmitância luminosa', 'medidor de velocidade', 'portátil', 'bicicletas', 'cegonha', 'ctv', 'disco-diagrama', 'registrador', 'amarração de cargas', 'baú', 'tubos', 'capacete', 'viseira', 'quadriciclo', 'galões de água', 'crianças', 'banco dianteiro', 'triângulo', 'pára-choque', 'pesagem', 'balança', 'não metrológico'],
        subs: [
          { id: 'ctb-res-fiscalizacao', nome: 'Fiscalização de Velocidade, Alcoolemia e Películas', kw: ['película', 'transmitância', 'medidor de velocidade', 'etilômetro', 'não metrológico'] },
          { id: 'ctb-res-cargas', nome: 'Transporte de Cargas, Amarração, Pesos, CTV e Tacógrafo', kw: ['amarração', 'cegonha', 'ctv', 'disco-diagrama', 'tubos', 'baú', 'pesagem', 'pára-choque', 'bicicletas'] },
          { id: 'ctb-res-motos-criancas', nome: 'Transporte de Crianças, Motos, Capacetes e Equipamentos', kw: ['crianças', 'banco dianteiro', 'capacete', 'viseira', 'quadriciclo', 'galões', 'triângulo', 'encosto de cabeça'] },
        ],
      },
    ],
  },
  {
    id: 'direito-administrativo',
    nome: 'Direito Administrativo',
    bloco: 'Bloco III',
    ordem: 8,
    assuntos: [
      {
        id: 'da-organizacao-atos-poderes',
        nome: 'Organização Administrativa, Atos e Poderes',
        kw: ['ato administrativo', 'vício de motivo', 'revogá-lo', 'anulação', 'poder de polícia', 'abuso de poder', 'excesso de poder', 'desvio de finalidade', 'administração direta', 'sociedade de economia mista', 'delegação', 'recurso administrativo', 'bens públicos', 'bem de uso especial'],
        subs: [
          { id: 'da-atos', nome: 'Atos Administrativos (Elementos, Vícios e Extinção)', kw: ['ato administrativo', 'vício de motivo', 'revogá-lo', 'delegação'] },
          { id: 'da-poderes', nome: 'Poderes Administrativos e Abuso de Poder', kw: ['poder de polícia', 'abuso de poder', 'excesso de poder', 'desvio de finalidade'] },
          { id: 'da-organizacao-bens', nome: 'Organização Administrativa e Bens Públicos', kw: ['administração direta', 'tribunal de contas', 'bem de uso especial', 'dominical'] },
        ],
      },
      {
        id: 'da-agentes-improbidade',
        nome: 'Agentes Públicos (Lei 8.112/1990), Carreira PRF e Improbidade',
        kw: ['8.112', 'servidor público', 'responsabilidade administrativa', 'demissão', 'reintegrado', 'readaptado', 'remoção', 'vacância', 'nomeação', 'provimento', 'servidor inativo', 'improbidade', '9.654', 'carreira de prf', 'mandato eletivo'],
        subs: [
          { id: 'da-8112', nome: 'Regime Jurídico Único (Lei nº 8.112/1990)', kw: ['8.112', 'demissão', 'reintegrado', 'readaptado', 'remoção', 'vacância', 'provimento', 'pena disciplinar'] },
          { id: 'da-improbidade', nome: 'Improbidade Administrativa e Controle', kw: ['improbidade', 'enriquecimento ilícito', 'controle contábil', 'tcu'] },
          { id: 'da-carreira-prf', nome: 'Regime da Carreira PRF (Lei nº 9.654/1998)', kw: ['9.654', 'carreira de prf', 'patrulheiro rodoviário', 'escolta', 'porte de arma'] },
        ],
      },
      {
        id: 'da-responsabilidade',
        nome: 'Responsabilidade Civil do Estado',
        kw: ['responsabilidade civil do estado', 'risco administrativo', 'objetiva', 'subjetiva', 'prestadoras de serviço público', 'ressarcir os danos', 'descarga elétrica', 'sociedade de economia mista'],
        subs: [
          { id: 'da-resp-objetiva', nome: 'Teoria do Risco Administrativo e Ação Regressiva', kw: ['risco administrativo', 'objetiva', 'dolo ou culpa', 'excludente', 'regressiv'] },
        ],
      },
    ],
  },
  {
    id: 'direito-constitucional',
    nome: 'Direito Constitucional',
    bloco: 'Bloco III',
    ordem: 9,
    assuntos: [
      {
        id: 'dc-direitos-fundamentais',
        nome: 'Direitos e Garantias Fundamentais (Art. 5º ao 17)',
        kw: ['iminente perigo público', 'propriedade particular', 'preso', 'silêncio', 'identificação dos agentes', 'brasileiros naturalizados', 'extraditado', 'assistência jurídica', 'direito de petição', 'isonômico', 'vida', 'uterina', 'domicílio', 'candidatar-se', 'inatividade', 'diplomação'],
        subs: [
          { id: 'dc-art5', nome: 'Direitos e Deveres Individuais e Coletivos (Art. 5º)', kw: ['perigo público', 'propriedade', 'silêncio', 'extraditado', 'petição', 'assistência jurídica', 'isonômico', 'vida'] },
          { id: 'dc-nacionalidade-politicos', nome: 'Nacionalidade e Direitos Políticos', kw: ['naturalizados', 'candidatar-se', 'diplomação', 'mandato eletivo', 'direitos políticos'] },
        ],
      },
      {
        id: 'dc-seguranca-estado',
        nome: 'Defesa do Estado, Segurança Pública (Art. 144) e Organização',
        kw: ['segurança pública', 'segurança viária', 'patrulhamento ostensivo', 'ferrovias federais', 'órgão transitório', 'forças auxiliares', 'distrito federal', 'competência legislativa concorrente', 'freios e contrapesos', 'eficácia limitada', 'independência e harmonia', 'relações internacionais', 'indulto', 'stj', 'stf', 'entidade familiar', 'teto remuneratório'],
        subs: [
          { id: 'dc-art144', nome: 'Segurança Pública e PRF na Constituição (Art. 144)', kw: ['segurança pública', 'segurança viária', 'patrulhamento ostensivo', 'ferrovias federais', 'forças auxiliares'] },
          { id: 'dc-principios-poderes', nome: 'Princípios Fundamentais, Aplicabilidade e Poderes', kw: ['freios e contrapesos', 'eficácia limitada', 'independência e harmonia', 'relações internacionais', 'indulto', 'stj', 'stf', 'distrito federal', 'concorrente'] },
        ],
      },
    ],
  },
  {
    id: 'direito-penal',
    nome: 'Direito Penal',
    bloco: 'Bloco III',
    ordem: 10,
    assuntos: [
      {
        id: 'dp-principios-teoria',
        nome: 'Princípios Penais, Aplicação da Lei e Teoria do Crime',
        kw: ['art. 1.º do código penal', 'legalidade', 'analogia', 'medida provisória', 'subsidiariedade', 'extra-atividade', 'embriaguez', 'imputabilidade', 'tipicidade', 'antijuridicidade', 'culpabilidade', 'concurso de pessoas', 'teoria monista', 'homicídio tentado', 'erro de tipo', 'erro de proibição', 'exercício regular de direito', 'estrito cumprimento'],
        subs: [
          { id: 'dp-principios', nome: 'Princípio da Legalidade, Analogia e Lei Penal no Tempo', kw: ['legalidade', 'analogia', 'medida provisória', 'extra-atividade', 'subsidiariedade'] },
          { id: 'dp-teoria-crime', nome: 'Fato Típico, Ilicitude, Culpabilidade, Erro e Iter Criminis', kw: ['tipicidade', 'antijuridicidade', 'culpabilidade', 'tentado', 'erro de tipo', 'embriaguez', 'concurso de pessoas', 'excludente'] },
        ],
      },
      {
        id: 'dp-crimes-especie',
        nome: 'Crimes em Espécie (Administração, Patrimônio e Pessoa)',
        kw: ['descaminho', 'contrabando', 'peculato', 'concussão', 'corrupção passiva', 'corrupção ativa', 'desacato', 'roubo', 'furto', 'estelionato', 'latrocínio', 'extorsão', 'tráfico de pessoas', 'hediondo', 'lesões corporais'],
        subs: [
          { id: 'dp-crimes-adm', nome: 'Crimes contra a Administração Pública', kw: ['descaminho', 'peculato', 'concussão', 'corrupção', 'desacato'] },
          { id: 'dp-crimes-patrimonio', nome: 'Crimes contra o Patrimônio e a Pessoa', kw: ['roubo', 'furto', 'estelionato', 'latrocínio', 'extorsão', 'tráfico de pessoas'] },
        ],
      },
    ],
  },
  {
    id: 'direito-processual-penal',
    nome: 'Direito Processual Penal',
    bloco: 'Bloco III',
    ordem: 11,
    assuntos: [
      {
        id: 'dpp-ip-acao',
        nome: 'Inquérito Policial, Ação Penal e Competência',
        kw: ['inquérito policial', 'ação penal', 'denúncia', 'representação', 'arquivamento', 'justiça federal', 'contravenção penal', 'processo penal', 'aplicação analógica', 'nemo tenetur', 'crime de responsabilidade'],
        subs: [
          { id: 'dpp-ip', nome: 'Inquérito Policial e Investigação Criminal', kw: ['inquérito', 'arquivamento', 'requisição do mp', 'reconstituição'] },
          { id: 'dpp-acao-comp', nome: 'Ação Penal e Competência', kw: ['ação penal', 'denúncia', 'representação', 'justiça federal', 'desistir da ação'] },
        ],
      },
      {
        id: 'dpp-prisao-provas',
        nome: 'Prisão em Flagrante, Cautelares, Habeas Corpus e Provas',
        kw: ['flagrante', 'auto de prisão em flagrante', 'oitiva', 'interrogatório', 'prisão preventiva', 'prisão domiciliar', 'prisão temporária', 'habeas corpus', 'busca e apreensão', 'boleia', 'meios ilícitos', 'menoridade', 'prova documental', 'entrada forçada'],
        subs: [
          { id: 'dpp-flagrante', nome: 'Prisão em Flagrante e Demais Prisões', kw: ['flagrante', 'preventiva', 'domiciliar', 'temporária', 'habeas corpus'] },
          { id: 'dpp-provas', nome: 'Provas, Busca e Apreensão e Inviolabilidade Domiciliar', kw: ['busca e apreensão', 'boleia', 'meios ilícitos', 'prova documental', 'entrada forçada'] },
        ],
      },
    ],
  },
  {
    id: 'legislacao-especial',
    nome: 'Legislação Especial',
    bloco: 'Bloco III',
    ordem: 12,
    assuntos: [
      {
        id: 'le-desarmamento-drogas',
        nome: 'Estatuto do Desarmamento e Lei de Drogas',
        kw: ['desarmamento', 'munições', 'porte de arma', 'drogas', 'entorpecente', 'tráfico ilícito', 'crack', 'cocaína', 'consumindo drogas', 'injete'],
        subs: [
          { id: 'le-desarmamento', nome: 'Estatuto do Desarmamento (Lei nº 10.826/2003)', kw: ['desarmamento', 'munições', 'porte de arma'] },
          { id: 'le-drogas', nome: 'Lei de Drogas (Lei nº 11.343/2006)', kw: ['drogas', 'entorpecente', 'tráfico', 'crack', 'cocaína'] },
        ],
      },
      {
        id: 'le-eca-ambiente-outras',
        nome: 'ECA, Crimes Ambientais, Abuso, Tortura, Maria da Penha e JECRIM',
        kw: ['eca', 'criança e do adolescente', 'exploração sexual', 'meio ambiente', 'fauna', 'flora', 'preservação permanente', 'abuso de autoridade', 'tortura', 'maria da penha', 'juizados especiais', 'estatuto do idoso', 'preconceito de raça', 'organização criminosa', 'infiltre', 'contravenções penais', 'uniforme de prf', 'política nacional de enfrentamento ao tráfico de pessoas'],
        subs: [
          { id: 'le-eca-idoso-mulher', nome: 'ECA, Lei Maria da Penha e Estatuto do Idoso', kw: ['adolescente', 'exploração sexual', 'maria da penha', 'idoso'] },
          { id: 'le-ambiental-outras', nome: 'Crimes Ambientais, Abuso, Tortura, Racismo e JECRIM', kw: ['fauna', 'flora', 'abuso de autoridade', 'tortura', 'raça', 'organização criminosa', 'juizados especiais', 'contravenção'] },
        ],
      },
    ],
  },
  {
    id: 'direitos-humanos',
    nome: 'Direitos Humanos',
    bloco: 'Bloco III',
    ordem: 13,
    assuntos: [
      {
        id: 'dh-teoria-sistema',
        nome: 'Teoria Geral, Afirmação Histórica e Sistemas de Proteção',
        kw: ['direitos humanos', 'convenção americana', 'tratados internacionais', 'três quintos', 'hierarquia constitucional', 'primeira geração', 'teoria positivista', 'direito internacional humanitário', 'refugiados', 'política nacional de direitos humanos', 'carta internacional', 'responsabilizado por violação'],
        subs: [
          { id: 'dh-teoria', nome: 'Teoria Geral, Gerações e Responsabilidade do Estado', kw: ['primeira geração', 'positivista', 'momento histórico', 'violam direitos humanos', 'convenção americana', 'responsabilizado'] },
          { id: 'dh-tratados', nome: 'Tratados Internacionais, Status Constitucional e PNDH', kw: ['tratados internacionais', 'três quintos', 'hierarquia constitucional', 'política nacional de direitos humanos', 'carta internacional'] },
        ],
      },
    ],
  },
];

export function getInitialTaxonomy(): {
  disciplinas: DisciplinaRaioX[];
  assuntos: AssuntoRaioX[];
  subassuntos: SubassuntoRaioX[];
} {
  const disciplinas: DisciplinaRaioX[] = [];
  const assuntos: AssuntoRaioX[] = [];
  const subassuntos: SubassuntoRaioX[] = [];

  for (const d of PRF_TAXONOMY) {
    disciplinas.push({
      id: d.id,
      nome: d.nome,
      bloco: d.bloco,
      oficialEdital: true,
      ordem: d.ordem,
    });
    for (const a of d.assuntos) {
      assuntos.push({
        id: a.id,
        disciplinaId: d.id,
        nome: a.nome,
        palavrasChave: a.kw,
      });
      for (const s of a.subs) {
        subassuntos.push({
          id: s.id,
          disciplinaId: d.id,
          assuntoId: a.id,
          nome: s.nome,
          palavrasChave: s.kw,
        });
      }
    }
  }

  return { disciplinas, assuntos, subassuntos };
}
