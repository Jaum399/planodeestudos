/**
 * Catálogo de cursos/trilhas do Ordex (backend).
 *
 * Espelho de `frontend/src/utils/courseProfiles.ts`: disciplinas e tópicos
 * por curso escolhido pelo aluno (campo `area`, com inferência de `goal`).
 * Usado pelo plano diário, recomendações de IA e prompts para que cada
 * módulo trabalhe o conteúdo que o curso do aluno realmente exige.
 * Ao adicionar uma área no frontend, adicione aqui também.
 */

const COURSE_CATALOG = {
  "Faculdade": [
    {
      "name": "Metodologia de Estudo",
      "weight": 2,
      "topics": [
        "Leitura ativa",
        "Mapas mentais",
        "Técnica Pomodoro"
      ]
    },
    {
      "name": "Planejamento",
      "weight": 2,
      "topics": [
        "Cronograma semanal",
        "Priorização",
        "Metas SMART"
      ]
    },
    {
      "name": "Leitura Ativa",
      "weight": 1,
      "topics": [
        "Anotações Cornell",
        "Perguntas-guia",
        "Resumo próprio"
      ]
    },
    {
      "name": "Revisão Espaçada",
      "weight": 3,
      "topics": [
        "Curva do esquecimento",
        "Flashcards",
        "Revisão 1-7-30"
      ]
    },
    {
      "name": "Desempenho",
      "weight": 1,
      "topics": [
        "Análise de erros",
        "Taxa de acerto",
        "Ajuste de rota"
      ]
    },
    {
      "name": "Produtividade",
      "weight": 1,
      "topics": [
        "Foco profundo",
        "Gestão de energia",
        "Ambiente de estudo"
      ]
    }
  ],
  "Residência Médica": [
    {
      "name": "Clínica Médica",
      "weight": 3,
      "topics": [
        "Cardiologia",
        "Pneumologia",
        "Nefrologia",
        "Endocrinologia",
        "Infectologia"
      ]
    },
    {
      "name": "Cirurgia Geral",
      "weight": 3,
      "topics": [
        "Abdome agudo",
        "Trauma (ATLS)",
        "Pré e pós-operatório",
        "Hérnias"
      ]
    },
    {
      "name": "Pediatria",
      "weight": 3,
      "topics": [
        "Imunização",
        "Crescimento e desenvolvimento",
        "Neonatologia",
        "Infecções respiratórias"
      ]
    },
    {
      "name": "Ginecologia e Obstetrícia",
      "weight": 3,
      "topics": [
        "Pré-natal",
        "Sangramentos da gestação",
        "Câncer de colo e mama",
        "Climatério"
      ]
    },
    {
      "name": "Medicina Preventiva",
      "weight": 2,
      "topics": [
        "Epidemiologia",
        "SUS e políticas de saúde",
        "Bioestatística",
        "Atenção primária"
      ]
    }
  ],
  "Revalida": [
    {
      "name": "Clínica Médica",
      "weight": 3,
      "topics": [
        "Urgências clínicas",
        "Doenças crônicas",
        "Protocolos do SUS"
      ]
    },
    {
      "name": "Cirurgia",
      "weight": 2,
      "topics": [
        "Trauma",
        "Abdome agudo",
        "Procedimentos básicos"
      ]
    },
    {
      "name": "Pediatria",
      "weight": 2,
      "topics": [
        "Puericultura",
        "Calendário vacinal",
        "Urgências pediátricas"
      ]
    },
    {
      "name": "Ginecologia e Obstetrícia",
      "weight": 2,
      "topics": [
        "Pré-natal de risco habitual",
        "Parto e puerpério",
        "Planejamento familiar"
      ]
    },
    {
      "name": "Saúde Coletiva",
      "weight": 2,
      "topics": [
        "Estrutura do SUS",
        "Epidemiologia",
        "Vigilância em saúde"
      ]
    },
    {
      "name": "Habilidades Clínicas (OSCE)",
      "weight": 3,
      "topics": [
        "Anamnese estruturada",
        "Exame físico dirigido",
        "Comunicação e acolhimento"
      ]
    }
  ],
  "Medicina": [
    {
      "name": "Anatomia e Fisiologia",
      "weight": 3,
      "topics": [
        "Sistema cardiovascular",
        "Sistema nervoso",
        "Sistema respiratório",
        "Sistema renal"
      ]
    },
    {
      "name": "Farmacologia",
      "weight": 2,
      "topics": [
        "Mecanismos de ação",
        "Interações",
        "Prescrição segura"
      ]
    },
    {
      "name": "Clínica Médica",
      "weight": 3,
      "topics": [
        "Semiologia",
        "Cardiologia",
        "Pneumologia",
        "Infectologia"
      ]
    },
    {
      "name": "Cirurgia",
      "weight": 2,
      "topics": [
        "Técnica cirúrgica",
        "Abdome agudo",
        "Trauma"
      ]
    },
    {
      "name": "Pediatria",
      "weight": 2,
      "topics": [
        "Puericultura",
        "Imunização",
        "Neonatologia"
      ]
    },
    {
      "name": "Ginecologia e Obstetrícia",
      "weight": 2,
      "topics": [
        "Pré-natal",
        "Ginecologia geral",
        "Oncologia ginecológica"
      ]
    },
    {
      "name": "Psiquiatria e Neurologia",
      "weight": 1,
      "topics": [
        "Transtornos de humor",
        "AVC",
        "Cefaleias"
      ]
    }
  ],
  "OAB": [
    {
      "name": "Ética Profissional",
      "weight": 3,
      "topics": [
        "Estatuto da OAB",
        "Código de Ética",
        "Infrações e sanções"
      ]
    },
    {
      "name": "Direito Constitucional",
      "weight": 3,
      "topics": [
        "Direitos fundamentais",
        "Controle de constitucionalidade",
        "Organização do Estado"
      ]
    },
    {
      "name": "Direito Civil e Processo Civil",
      "weight": 3,
      "topics": [
        "Obrigações e contratos",
        "Responsabilidade civil",
        "Recursos"
      ]
    },
    {
      "name": "Direito Penal e Processo Penal",
      "weight": 2,
      "topics": [
        "Teoria do crime",
        "Crimes em espécie",
        "Prisões e nulidades"
      ]
    },
    {
      "name": "Direito Administrativo",
      "weight": 2,
      "topics": [
        "Atos administrativos",
        "Licitações",
        "Responsabilidade do Estado"
      ]
    },
    {
      "name": "Direito do Trabalho e Processo",
      "weight": 2,
      "topics": [
        "Contrato de trabalho",
        "Verbas rescisórias",
        "Reclamação trabalhista"
      ]
    },
    {
      "name": "Peça Prático-Profissional",
      "weight": 3,
      "topics": [
        "Estrutura da peça",
        "Fundamentação",
        "Pedidos e requerimentos"
      ]
    }
  ],
  "Magistratura": [
    {
      "name": "Direito Constitucional",
      "weight": 3,
      "topics": [
        "Controle de constitucionalidade",
        "Direitos fundamentais",
        "Processo legislativo"
      ]
    },
    {
      "name": "Direito Civil e Processo Civil",
      "weight": 3,
      "topics": [
        "Parte geral e obrigações",
        "Tutela provisória",
        "Execução e recursos"
      ]
    },
    {
      "name": "Direito Penal e Processo Penal",
      "weight": 3,
      "topics": [
        "Teoria do crime",
        "Lei de drogas e execução penal",
        "Provas e nulidades"
      ]
    },
    {
      "name": "Direito Administrativo e Tributário",
      "weight": 2,
      "topics": [
        "Licitações e contratos",
        "Improbidade",
        "Tributos em espécie"
      ]
    },
    {
      "name": "Sentença Cível e Penal",
      "weight": 3,
      "topics": [
        "Relatório e fundamentação",
        "Dosimetria da pena",
        "Dispositivo"
      ]
    },
    {
      "name": "Humanística",
      "weight": 1,
      "topics": [
        "Filosofia do Direito",
        "Sociologia jurídica",
        "Psicologia judiciária"
      ]
    }
  ],
  "Direito": [
    {
      "name": "Constitucional",
      "weight": 3,
      "topics": [
        "Direitos fundamentais",
        "Organização do Estado",
        "Controle de constitucionalidade"
      ]
    },
    {
      "name": "Administrativo",
      "weight": 2,
      "topics": [
        "Atos e poderes",
        "Licitações",
        "Servidores públicos"
      ]
    },
    {
      "name": "Civil",
      "weight": 3,
      "topics": [
        "Parte geral",
        "Obrigações e contratos",
        "Família e sucessões"
      ]
    },
    {
      "name": "Processo Civil",
      "weight": 2,
      "topics": [
        "Petição inicial",
        "Tutela provisória",
        "Recursos"
      ]
    },
    {
      "name": "Penal",
      "weight": 2,
      "topics": [
        "Teoria do crime",
        "Penas",
        "Crimes em espécie"
      ]
    },
    {
      "name": "Processo Penal",
      "weight": 2,
      "topics": [
        "Inquérito",
        "Prisões",
        "Nulidades"
      ]
    },
    {
      "name": "Ética",
      "weight": 1,
      "topics": [
        "Estatuto da OAB",
        "Código de Ética"
      ]
    },
    {
      "name": "Tributário e Trabalho",
      "weight": 1,
      "topics": [
        "Tributos em espécie",
        "Contrato de trabalho"
      ]
    }
  ],
  "ENEM & Vestibulares": [
    {
      "name": "Matemática",
      "weight": 3,
      "topics": [
        "Funções",
        "Geometria",
        "Probabilidade e estatística",
        "Razão e proporção"
      ]
    },
    {
      "name": "Linguagens e Português",
      "weight": 3,
      "topics": [
        "Interpretação de texto",
        "Literatura",
        "Gramática aplicada"
      ]
    },
    {
      "name": "Redação",
      "weight": 3,
      "topics": [
        "Estrutura dissertativa",
        "Repertório sociocultural",
        "Proposta de intervenção"
      ]
    },
    {
      "name": "Ciências da Natureza",
      "weight": 2,
      "topics": [
        "Biologia celular e ecologia",
        "Física mecânica e eletricidade",
        "Química orgânica e estequiometria"
      ]
    },
    {
      "name": "Ciências Humanas",
      "weight": 2,
      "topics": [
        "História do Brasil",
        "Geografia física e humana",
        "Filosofia e sociologia"
      ]
    },
    {
      "name": "Inglês ou Espanhol",
      "weight": 1,
      "topics": [
        "Interpretação",
        "Vocabulário em contexto"
      ]
    }
  ],
  "Concursos Públicos": [
    {
      "name": "Português",
      "weight": 3,
      "topics": [
        "Interpretação",
        "Sintaxe",
        "Crase e pontuação"
      ]
    },
    {
      "name": "Raciocínio Lógico",
      "weight": 2,
      "topics": [
        "Proposições",
        "Sequências",
        "Probabilidade"
      ]
    },
    {
      "name": "Informática",
      "weight": 2,
      "topics": [
        "Sistemas operacionais",
        "Redes e segurança",
        "Planilhas"
      ]
    },
    {
      "name": "Direito Constitucional e Administrativo",
      "weight": 3,
      "topics": [
        "Direitos fundamentais",
        "Atos administrativos",
        "Licitações"
      ]
    },
    {
      "name": "Legislação Específica",
      "weight": 3,
      "topics": [
        "Lei do órgão",
        "Regime jurídico",
        "Normas do cargo"
      ]
    },
    {
      "name": "Atualidades e Ética",
      "weight": 1,
      "topics": [
        "Ética no serviço público",
        "Temas atuais"
      ]
    }
  ],
  "Militares": [
    {
      "name": "Matemática",
      "weight": 3,
      "topics": [
        "Funções",
        "Trigonometria",
        "Geometria analítica",
        "Probabilidade"
      ]
    },
    {
      "name": "Português e Redação",
      "weight": 3,
      "topics": [
        "Gramática",
        "Interpretação",
        "Redação dissertativa"
      ]
    },
    {
      "name": "Física",
      "weight": 2,
      "topics": [
        "Mecânica",
        "Eletricidade",
        "Termodinâmica"
      ]
    },
    {
      "name": "Química e Biologia",
      "weight": 2,
      "topics": [
        "Química geral e orgânica",
        "Citologia e genética"
      ]
    },
    {
      "name": "História e Geografia",
      "weight": 2,
      "topics": [
        "História do Brasil",
        "Geopolítica",
        "Geografia do Brasil"
      ]
    },
    {
      "name": "Inglês",
      "weight": 1,
      "topics": [
        "Interpretação",
        "Gramática básica"
      ]
    }
  ],
  "Engenharia": [
    {
      "name": "Cálculo",
      "weight": 3,
      "topics": [
        "Limites e derivadas",
        "Integrais",
        "Equações diferenciais"
      ]
    },
    {
      "name": "Física",
      "weight": 3,
      "topics": [
        "Mecânica",
        "Eletricidade e magnetismo",
        "Termodinâmica"
      ]
    },
    {
      "name": "Álgebra Linear e Geometria",
      "weight": 2,
      "topics": [
        "Matrizes e sistemas",
        "Vetores",
        "Espaços vetoriais"
      ]
    },
    {
      "name": "Resistência dos Materiais e Mecânica",
      "weight": 2,
      "topics": [
        "Tensão e deformação",
        "Estática",
        "Dinâmica"
      ]
    },
    {
      "name": "Programação e Eletrônica",
      "weight": 2,
      "topics": [
        "Lógica e algoritmos",
        "Circuitos",
        "Sinais"
      ]
    },
    {
      "name": "Probabilidade e Estatística",
      "weight": 1,
      "topics": [
        "Distribuições",
        "Inferência",
        "Regressão"
      ]
    }
  ],
  "Pós-Graduação": [
    {
      "name": "Metodologia Científica",
      "weight": 3,
      "topics": [
        "Desenho de pesquisa",
        "Ética em pesquisa",
        "Revisão sistemática"
      ]
    },
    {
      "name": "Estatística Aplicada",
      "weight": 2,
      "topics": [
        "Testes de hipótese",
        "Regressão",
        "Tamanho amostral"
      ]
    },
    {
      "name": "Escrita Acadêmica",
      "weight": 3,
      "topics": [
        "Estrutura do artigo",
        "Normas ABNT/APA",
        "Submissão e revisão por pares"
      ]
    },
    {
      "name": "Leitura Crítica",
      "weight": 2,
      "topics": [
        "Fichamento",
        "Síntese de evidências",
        "Gestão de referências"
      ]
    }
  ],
  "Línguas": [
    {
      "name": "Vocabulário",
      "weight": 3,
      "topics": [
        "Palavras de alta frequência",
        "Expressões idiomáticas",
        "Flashcards em contexto"
      ]
    },
    {
      "name": "Gramática",
      "weight": 2,
      "topics": [
        "Tempos verbais",
        "Estruturas condicionais",
        "Preposições"
      ]
    },
    {
      "name": "Compreensão Auditiva",
      "weight": 3,
      "topics": [
        "Podcasts e séries",
        "Ditado",
        "Shadowing"
      ]
    },
    {
      "name": "Conversação e Pronúncia",
      "weight": 3,
      "topics": [
        "Fluência oral",
        "Sons difíceis",
        "Situações reais"
      ]
    },
    {
      "name": "Leitura e Escrita",
      "weight": 2,
      "topics": [
        "Textos graduados",
        "Redação curta",
        "E-mails e mensagens"
      ]
    }
  ]
};

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Ordem importa: trilhas específicas antes das áreas gerais. */
const MATCHERS = [
  [/revalida/, 'Revalida'],
  [/residencia/, 'Residência Médica'],
  [/magistratura|juiz|juiza/, 'Magistratura'],
  [/\boab\b|exame de ordem/, 'OAB'],
  [/medicina|medico|medica|\bmed\b/, 'Medicina'],
  [/direito|juridic|delegado|procurador|promotor/, 'Direito'],
  [/enem|vestibular/, 'ENEM & Vestibulares'],
  [/militar|esa|espcex|eear|afa|marinha|exercito|aeronautica/, 'Militares'],
  [/concurso|servidor|edital/, 'Concursos Públicos'],
  [/engenharia|engenheiro/, 'Engenharia'],
  [/pos-graduacao|pos graduacao|mestrado|doutorado|especializacao/, 'Pós-Graduação'],
  [/lingua|idioma|ingles|espanhol|frances|alemao/, 'Línguas'],
  [/faculdade|graduacao|universidade/, 'Faculdade'],
];

function inferAreaFromGoal(goal) {
  const text = normalize(goal);
  if (!text) return '';
  for (const [pattern, area] of MATCHERS) {
    if (pattern.test(text)) return area;
  }
  return '';
}

/**
 * Resolve o curso do aluno. Retorna sempre um perfil utilizável:
 * `{ area, recognized, subjects: [{name, weight, topics}] }`.
 * `recognized=false` indica fallback genérico (curso não informado).
 */
function resolveCourse(area, goal) {
  const raw = String(area || '').trim() || inferAreaFromGoal(goal);
  const normalized = normalize(raw);
  let resolved = null;
  if (normalized) {
    resolved =
      Object.keys(COURSE_CATALOG).find((key) => normalize(key) === normalized) ||
      (MATCHERS.find(([pattern]) => pattern.test(normalized)) || [])[1] ||
      null;
  }
  const finalArea = resolved || 'Faculdade';
  return {
    area: finalArea,
    recognized: Boolean(resolved),
    subjects: COURSE_CATALOG[finalArea] || [],
  };
}

function subjectNames(course) {
  return (course?.subjects || []).map((s) => s.name);
}

/** Tópicos prioritários (disciplinas de maior peso primeiro). */
function priorityTopics(course, limit = 6) {
  return [...(course?.subjects || [])]
    .sort((a, b) => b.weight - a.weight)
    .flatMap((s) => s.topics.map((topic) => ({ subject: s.name, topic })))
    .slice(0, limit);
}

/** Tópicos de uma disciplina específica do curso, se existir. */
function topicsForSubject(course, subject) {
  const target = normalize(subject);
  if (!target) return [];
  const found = (course?.subjects || []).find(
    (s) => normalize(s.name) === target || normalize(s.name).includes(target) || target.includes(normalize(s.name)),
  );
  return found ? found.topics : [];
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Regex para filtrar registros (questões, flashcards, cronograma) pelas
 * disciplinas do curso — em vez do nome da área, que quase nunca é o
 * `subject` gravado. Retorna null quando não há curso reconhecido,
 * para o chamador não filtrar nada (fallback seguro).
 */
function subjectFilterRegex(course) {
  if (!course?.recognized) return null;
  const names = subjectNames(course).filter(Boolean);
  if (!names.length) return null;
  return new RegExp(names.map(escapeRegExp).join('|'), 'i');
}

module.exports = {
  COURSE_CATALOG,
  resolveCourse,
  subjectNames,
  priorityTopics,
  topicsForSubject,
  subjectFilterRegex,
};
