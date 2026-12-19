import { inferAreaFromGoal } from './formAutomation';

/**
 * Catálogo de cursos/trilhas do Ordex.
 *
 * Fonte única no frontend para adaptar dashboard, banco de questões, aulas,
 * simulados e sugestões de plano ao curso escolhido pelo aluno (campo
 * `area` do perfil, com inferência a partir de `goal` como fallback).
 * O backend mantém o espelho em `backend/src/config/courseCatalog.js`;
 * ao adicionar uma área aqui, adicione lá também.
 */

export type CourseSubject = {
  name: string;
  /** Peso relativo na prova/rotina (1 = apoio, 3 = núcleo). */
  weight: 1 | 2 | 3;
  topics: string[];
};

export type CourseProfile = {
  area: string;
  title: string;
  subtitle: string;
  dashboardFocus: string;
  questionBankTitle: string;
  questionBankDescription: string;
  lessonsTitle: string;
  lessonsDescription: string;
  subjects: string[];
  curriculum: CourseSubject[];
  /** O que a avaliação do curso realmente cobra. */
  examFocus: string;
  /** Ciclo de estudo recomendado, em ordem. */
  studyCycle: string[];
  highlights: string[];
};

type ProfileSeed = Omit<CourseProfile, 'subjects'>;

function profile(seed: ProfileSeed): CourseProfile {
  return { ...seed, subjects: seed.curriculum.map((s) => s.name) };
}

const DEFAULT_PROFILE = profile({
  area: 'Faculdade',
  title: 'Faculdade',
  subtitle: 'Trilhas, questões e aulas organizadas para a sua área de formação.',
  dashboardFocus: 'Monte uma rotina que combine teoria, prática e revisão.',
  questionBankTitle: 'Banco de Questões da sua área',
  questionBankDescription: 'Use filtros por disciplina para treinar com foco no seu curso.',
  lessonsTitle: 'Aulas por área',
  lessonsDescription: 'Assista às aulas mais relevantes para o seu objetivo atual.',
  examFocus: 'Provas da disciplina, trabalhos e avaliações contínuas do semestre.',
  studyCycle: ['Teoria guiada', 'Exercícios', 'Revisão espaçada', 'Simulado curto'],
  curriculum: [
    { name: 'Metodologia de Estudo', weight: 2, topics: ['Leitura ativa', 'Mapas mentais', 'Técnica Pomodoro'] },
    { name: 'Planejamento', weight: 2, topics: ['Cronograma semanal', 'Priorização', 'Metas SMART'] },
    { name: 'Leitura Ativa', weight: 1, topics: ['Anotações Cornell', 'Perguntas-guia', 'Resumo próprio'] },
    { name: 'Revisão Espaçada', weight: 3, topics: ['Curva do esquecimento', 'Flashcards', 'Revisão 1-7-30'] },
    { name: 'Desempenho', weight: 1, topics: ['Análise de erros', 'Taxa de acerto', 'Ajuste de rota'] },
    { name: 'Produtividade', weight: 1, topics: ['Foco profundo', 'Gestão de energia', 'Ambiente de estudo'] },
  ],
  highlights: [
    'Questões alinhadas ao curso escolhido',
    'Aulas organizadas por prioridade',
    'Revisão e acompanhamento centralizados',
  ],
});

const COURSE_PROFILES: CourseProfile[] = [
  profile({
    area: 'Residência Médica',
    title: 'Residência Médica',
    subtitle: 'Grandes áreas da prova de residência com questões comentadas e revisão de alto rendimento.',
    dashboardFocus: 'Priorize Clínica, Cirurgia, Pediatria, GO e Preventiva por peso de prova.',
    questionBankTitle: 'Banco de Questões de Residência',
    questionBankDescription: 'Questões no padrão das bancas de residência, por grande área.',
    lessonsTitle: 'Aulas para Residência',
    lessonsDescription: 'Revisões objetivas dos temas mais cobrados nas provas.',
    examFocus: 'Questões objetivas das cinco grandes áreas, com ênfase em condutas e diretrizes atuais.',
    studyCycle: ['Questões por área', 'Correção comentada', 'Flashcards de condutas', 'Simulado cronometrado'],
    curriculum: [
      { name: 'Clínica Médica', weight: 3, topics: ['Cardiologia', 'Pneumologia', 'Nefrologia', 'Endocrinologia', 'Infectologia'] },
      { name: 'Cirurgia Geral', weight: 3, topics: ['Abdome agudo', 'Trauma (ATLS)', 'Pré e pós-operatório', 'Hérnias'] },
      { name: 'Pediatria', weight: 3, topics: ['Imunização', 'Crescimento e desenvolvimento', 'Neonatologia', 'Infecções respiratórias'] },
      { name: 'Ginecologia e Obstetrícia', weight: 3, topics: ['Pré-natal', 'Sangramentos da gestação', 'Câncer de colo e mama', 'Climatério'] },
      { name: 'Medicina Preventiva', weight: 2, topics: ['Epidemiologia', 'SUS e políticas de saúde', 'Bioestatística', 'Atenção primária'] },
    ],
    highlights: ['Questões por grande área da prova', 'Condutas e diretrizes atualizadas', 'Simulados no padrão das bancas'],
  }),
  profile({
    area: 'Revalida',
    title: 'Revalida',
    subtitle: 'Preparação para a revalidação do diploma médico: teoria objetiva e prova prática (OSCE).',
    dashboardFocus: 'Combine questões das grandes áreas com treino de estações práticas.',
    questionBankTitle: 'Banco de Questões do Revalida',
    questionBankDescription: 'Questões no padrão INEP e roteiros de estações práticas.',
    lessonsTitle: 'Aulas para o Revalida',
    lessonsDescription: 'Revisão das grandes áreas e técnica de prova prática.',
    examFocus: 'Prova teórica objetiva e prova de habilidades clínicas (estações OSCE).',
    studyCycle: ['Questões INEP', 'Roteiros de estação', 'Treino oral cronometrado', 'Revisão de protocolos do SUS'],
    curriculum: [
      { name: 'Clínica Médica', weight: 3, topics: ['Urgências clínicas', 'Doenças crônicas', 'Protocolos do SUS'] },
      { name: 'Cirurgia', weight: 2, topics: ['Trauma', 'Abdome agudo', 'Procedimentos básicos'] },
      { name: 'Pediatria', weight: 2, topics: ['Puericultura', 'Calendário vacinal', 'Urgências pediátricas'] },
      { name: 'Ginecologia e Obstetrícia', weight: 2, topics: ['Pré-natal de risco habitual', 'Parto e puerpério', 'Planejamento familiar'] },
      { name: 'Saúde Coletiva', weight: 2, topics: ['Estrutura do SUS', 'Epidemiologia', 'Vigilância em saúde'] },
      { name: 'Habilidades Clínicas (OSCE)', weight: 3, topics: ['Anamnese estruturada', 'Exame físico dirigido', 'Comunicação e acolhimento'] },
    ],
    highlights: ['Teoria no padrão INEP', 'Treino de estações práticas', 'Protocolos e diretrizes do SUS'],
  }),
  profile({
    area: 'Medicina',
    title: 'Medicina',
    subtitle: 'Ciclo básico, clínico e internato com foco em retenção e prova prática.',
    dashboardFocus: 'Priorize questões clínicas, revisão espaçada e aulas de raciocínio médico.',
    questionBankTitle: 'Banco de Questões de Medicina',
    questionBankDescription: 'Treine por fase e disciplina com foco em clínica, cirurgia e internato.',
    lessonsTitle: 'Aulas de Medicina',
    lessonsDescription: 'Trilhas para base, raciocínio clínico e preparação para provas e internato.',
    examFocus: 'Provas teóricas por disciplina, avaliações práticas (OSCE) e progressão por ciclo.',
    studyCycle: ['Teoria do ciclo', 'Questões clínicas', 'Flashcards de retenção', 'Discussão de casos'],
    curriculum: [
      { name: 'Anatomia e Fisiologia', weight: 3, topics: ['Sistema cardiovascular', 'Sistema nervoso', 'Sistema respiratório', 'Sistema renal'] },
      { name: 'Farmacologia', weight: 2, topics: ['Mecanismos de ação', 'Interações', 'Prescrição segura'] },
      { name: 'Clínica Médica', weight: 3, topics: ['Semiologia', 'Cardiologia', 'Pneumologia', 'Infectologia'] },
      { name: 'Cirurgia', weight: 2, topics: ['Técnica cirúrgica', 'Abdome agudo', 'Trauma'] },
      { name: 'Pediatria', weight: 2, topics: ['Puericultura', 'Imunização', 'Neonatologia'] },
      { name: 'Ginecologia e Obstetrícia', weight: 2, topics: ['Pré-natal', 'Ginecologia geral', 'Oncologia ginecológica'] },
      { name: 'Psiquiatria e Neurologia', weight: 1, topics: ['Transtornos de humor', 'AVC', 'Cefaleias'] },
    ],
    highlights: [
      'Questões por fase clínica e internato',
      'Aulas para consolidar base e raciocínio',
      'Flashcards e revisão para retenção longa',
    ],
  }),
  profile({
    area: 'OAB',
    title: 'OAB',
    subtitle: '1ª fase objetiva e 2ª fase prático-profissional com treino de peças e questões.',
    dashboardFocus: 'Alterne lei seca, questões da FGV e treino de peça na área escolhida.',
    questionBankTitle: 'Banco de Questões da OAB',
    questionBankDescription: 'Questões no padrão FGV, com peso maior para Ética e disciplinas nucleares.',
    lessonsTitle: 'Aulas para a OAB',
    lessonsDescription: 'Revisão objetiva para a 1ª fase e técnica de peça para a 2ª.',
    examFocus: '1ª fase: 80 questões objetivas. 2ª fase: peça prático-profissional e 4 questões discursivas.',
    studyCycle: ['Lei seca', 'Questões FGV', 'Ética diária', 'Peça cronometrada'],
    curriculum: [
      { name: 'Ética Profissional', weight: 3, topics: ['Estatuto da OAB', 'Código de Ética', 'Infrações e sanções'] },
      { name: 'Direito Constitucional', weight: 3, topics: ['Direitos fundamentais', 'Controle de constitucionalidade', 'Organização do Estado'] },
      { name: 'Direito Civil e Processo Civil', weight: 3, topics: ['Obrigações e contratos', 'Responsabilidade civil', 'Recursos'] },
      { name: 'Direito Penal e Processo Penal', weight: 2, topics: ['Teoria do crime', 'Crimes em espécie', 'Prisões e nulidades'] },
      { name: 'Direito Administrativo', weight: 2, topics: ['Atos administrativos', 'Licitações', 'Responsabilidade do Estado'] },
      { name: 'Direito do Trabalho e Processo', weight: 2, topics: ['Contrato de trabalho', 'Verbas rescisórias', 'Reclamação trabalhista'] },
      { name: 'Peça Prático-Profissional', weight: 3, topics: ['Estrutura da peça', 'Fundamentação', 'Pedidos e requerimentos'] },
    ],
    highlights: ['Ética com peso máximo de prova', 'Questões no padrão FGV', 'Treino de peça para a 2ª fase'],
  }),
  profile({
    area: 'Magistratura',
    title: 'Magistratura',
    subtitle: 'Preparação completa: objetiva, discursiva, sentença e prova oral.',
    dashboardFocus: 'Base doutrinária forte, jurisprudência atualizada e treino de sentença.',
    questionBankTitle: 'Banco de Questões de Magistratura',
    questionBankDescription: 'Questões de alto nível e temas discursivos por disciplina.',
    lessonsTitle: 'Aulas para Magistratura',
    lessonsDescription: 'Aprofundamento teórico e técnica de sentença cível e penal.',
    examFocus: 'Provas objetiva, discursiva, de sentença e oral, além de títulos.',
    studyCycle: ['Doutrina e lei seca', 'Jurisprudência STF/STJ', 'Questões de banca', 'Sentença cronometrada'],
    curriculum: [
      { name: 'Direito Constitucional', weight: 3, topics: ['Controle de constitucionalidade', 'Direitos fundamentais', 'Processo legislativo'] },
      { name: 'Direito Civil e Processo Civil', weight: 3, topics: ['Parte geral e obrigações', 'Tutela provisória', 'Execução e recursos'] },
      { name: 'Direito Penal e Processo Penal', weight: 3, topics: ['Teoria do crime', 'Lei de drogas e execução penal', 'Provas e nulidades'] },
      { name: 'Direito Administrativo e Tributário', weight: 2, topics: ['Licitações e contratos', 'Improbidade', 'Tributos em espécie'] },
      { name: 'Sentença Cível e Penal', weight: 3, topics: ['Relatório e fundamentação', 'Dosimetria da pena', 'Dispositivo'] },
      { name: 'Humanística', weight: 1, topics: ['Filosofia do Direito', 'Sociologia jurídica', 'Psicologia judiciária'] },
    ],
    highlights: ['Treino de sentença desde cedo', 'Jurisprudência atualizada', 'Preparação para todas as fases'],
  }),
  profile({
    area: 'Direito',
    title: 'Direito',
    subtitle: 'Estudo orientado para teoria, jurisprudência e resolução de questões objetivas.',
    dashboardFocus: 'Combine leitura de lei seca, revisões curtas e prática de questões comentadas.',
    questionBankTitle: 'Banco de Questões de Direito',
    questionBankDescription: 'Questões de Constitucional, Civil, Penal e áreas mais cobradas.',
    lessonsTitle: 'Aulas de Direito',
    lessonsDescription: 'Aulas para revisão da teoria e preparação para provas e OAB.',
    examFocus: 'Provas da graduação, OAB e concursos jurídicos.',
    studyCycle: ['Lei seca', 'Doutrina resumida', 'Questões comentadas', 'Revisão de jurisprudência'],
    curriculum: [
      { name: 'Constitucional', weight: 3, topics: ['Direitos fundamentais', 'Organização do Estado', 'Controle de constitucionalidade'] },
      { name: 'Administrativo', weight: 2, topics: ['Atos e poderes', 'Licitações', 'Servidores públicos'] },
      { name: 'Civil', weight: 3, topics: ['Parte geral', 'Obrigações e contratos', 'Família e sucessões'] },
      { name: 'Processo Civil', weight: 2, topics: ['Petição inicial', 'Tutela provisória', 'Recursos'] },
      { name: 'Penal', weight: 2, topics: ['Teoria do crime', 'Penas', 'Crimes em espécie'] },
      { name: 'Processo Penal', weight: 2, topics: ['Inquérito', 'Prisões', 'Nulidades'] },
      { name: 'Ética', weight: 1, topics: ['Estatuto da OAB', 'Código de Ética'] },
      { name: 'Tributário e Trabalho', weight: 1, topics: ['Tributos em espécie', 'Contrato de trabalho'] },
    ],
    highlights: [
      'Questões de teoria e jurisprudência',
      'Aulas focadas em peças e fundamentos',
      'Revisões para OAB, concursos e faculdade',
    ],
  }),
  profile({
    area: 'ENEM & Vestibulares',
    title: 'ENEM & Vestibulares',
    subtitle: 'Conteúdo por disciplina, redação e simulados para vestibulares e ENEM.',
    dashboardFocus: 'Distribua o estudo entre matérias, redação e simulados cronometrados.',
    questionBankTitle: 'Banco de Questões do ENEM',
    questionBankDescription: 'Treine com disciplinas gerais, interpretação e resolução de provas.',
    lessonsTitle: 'Aulas para Vestibular',
    lessonsDescription: 'Videoaulas para reforçar teoria, revisão e prática com foco em prova.',
    examFocus: 'Provas por área do conhecimento e redação dissertativo-argumentativa (ENEM).',
    studyCycle: ['Teoria por área', 'Questões de provas anteriores', 'Redação semanal', 'Simulado completo'],
    curriculum: [
      { name: 'Matemática', weight: 3, topics: ['Funções', 'Geometria', 'Probabilidade e estatística', 'Razão e proporção'] },
      { name: 'Linguagens e Português', weight: 3, topics: ['Interpretação de texto', 'Literatura', 'Gramática aplicada'] },
      { name: 'Redação', weight: 3, topics: ['Estrutura dissertativa', 'Repertório sociocultural', 'Proposta de intervenção'] },
      { name: 'Ciências da Natureza', weight: 2, topics: ['Biologia celular e ecologia', 'Física mecânica e eletricidade', 'Química orgânica e estequiometria'] },
      { name: 'Ciências Humanas', weight: 2, topics: ['História do Brasil', 'Geografia física e humana', 'Filosofia e sociologia'] },
      { name: 'Inglês ou Espanhol', weight: 1, topics: ['Interpretação', 'Vocabulário em contexto'] },
    ],
    highlights: [
      'Questões por disciplina e simulado',
      'Aulas para reforço e redação',
      'Rotina de revisão com foco em prova',
    ],
  }),
  profile({
    area: 'Concursos Públicos',
    title: 'Concursos Públicos',
    subtitle: 'Organização por edital, bloco de matérias e revisões para alta concorrência.',
    dashboardFocus: 'Acompanhe blocos de conteúdo, priorize pesos do edital e revisão ativa.',
    questionBankTitle: 'Banco de Questões de Concursos',
    questionBankDescription: 'Treine Português, RLM, Direito e matérias específicas do edital.',
    lessonsTitle: 'Aulas para Concursos',
    lessonsDescription: 'Aulas objetivas para base, resolução e revisão orientada ao edital.',
    examFocus: 'Prova objetiva por edital, com pesos e disciplinas específicas do cargo.',
    studyCycle: ['Edital verticalizado', 'Questões da banca', 'Revisão de erros', 'Simulado por bloco'],
    curriculum: [
      { name: 'Português', weight: 3, topics: ['Interpretação', 'Sintaxe', 'Crase e pontuação'] },
      { name: 'Raciocínio Lógico', weight: 2, topics: ['Proposições', 'Sequências', 'Probabilidade'] },
      { name: 'Informática', weight: 2, topics: ['Sistemas operacionais', 'Redes e segurança', 'Planilhas'] },
      { name: 'Direito Constitucional e Administrativo', weight: 3, topics: ['Direitos fundamentais', 'Atos administrativos', 'Licitações'] },
      { name: 'Legislação Específica', weight: 3, topics: ['Lei do órgão', 'Regime jurídico', 'Normas do cargo'] },
      { name: 'Atualidades e Ética', weight: 1, topics: ['Ética no serviço público', 'Temas atuais'] },
    ],
    highlights: [
      'Questões alinhadas ao edital atual',
      'Aulas curtas e diretas por bloco',
      'Revisão contínua para retenção',
    ],
  }),
  profile({
    area: 'Militares',
    title: 'Concursos Militares',
    subtitle: 'Preparação para ESA, EsPCEx, EEAR, AFA e demais escolas militares.',
    dashboardFocus: 'Base forte de exatas e português, com simulados no padrão da banca.',
    questionBankTitle: 'Banco de Questões Militares',
    questionBankDescription: 'Questões de Matemática, Português, Física e História no padrão militar.',
    lessonsTitle: 'Aulas para Concursos Militares',
    lessonsDescription: 'Teoria e resolução focadas nos editais das escolas militares.',
    examFocus: 'Prova objetiva, inspeção de saúde, teste físico (TAF) e avaliação psicológica.',
    studyCycle: ['Teoria de exatas', 'Questões de provas anteriores', 'Redação', 'Preparação física (TAF)'],
    curriculum: [
      { name: 'Matemática', weight: 3, topics: ['Funções', 'Trigonometria', 'Geometria analítica', 'Probabilidade'] },
      { name: 'Português e Redação', weight: 3, topics: ['Gramática', 'Interpretação', 'Redação dissertativa'] },
      { name: 'Física', weight: 2, topics: ['Mecânica', 'Eletricidade', 'Termodinâmica'] },
      { name: 'Química e Biologia', weight: 2, topics: ['Química geral e orgânica', 'Citologia e genética'] },
      { name: 'História e Geografia', weight: 2, topics: ['História do Brasil', 'Geopolítica', 'Geografia do Brasil'] },
      { name: 'Inglês', weight: 1, topics: ['Interpretação', 'Gramática básica'] },
    ],
    highlights: ['Padrão das bancas militares', 'Redação e TAF no plano', 'Simulados cronometrados'],
  }),
  profile({
    area: 'Engenharia',
    title: 'Engenharia',
    subtitle: 'Base matemática, física aplicada e resolução de problemas com consistência.',
    dashboardFocus: 'Junte teoria, cálculo e lista de exercícios para ganhar velocidade.',
    questionBankTitle: 'Banco de Questões de Engenharia',
    questionBankDescription: 'Pratique cálculos, física e raciocínio aplicado por tema.',
    lessonsTitle: 'Aulas de Engenharia',
    lessonsDescription: 'Aulas para consolidar cálculo, física e tópicos específicos da área.',
    examFocus: 'Provas de cálculo e disciplinas aplicadas, listas e projetos.',
    studyCycle: ['Teoria e demonstrações', 'Lista de exercícios', 'Revisão de erros', 'Projeto aplicado'],
    curriculum: [
      { name: 'Cálculo', weight: 3, topics: ['Limites e derivadas', 'Integrais', 'Equações diferenciais'] },
      { name: 'Física', weight: 3, topics: ['Mecânica', 'Eletricidade e magnetismo', 'Termodinâmica'] },
      { name: 'Álgebra Linear e Geometria', weight: 2, topics: ['Matrizes e sistemas', 'Vetores', 'Espaços vetoriais'] },
      { name: 'Resistência dos Materiais e Mecânica', weight: 2, topics: ['Tensão e deformação', 'Estática', 'Dinâmica'] },
      { name: 'Programação e Eletrônica', weight: 2, topics: ['Lógica e algoritmos', 'Circuitos', 'Sinais'] },
      { name: 'Probabilidade e Estatística', weight: 1, topics: ['Distribuições', 'Inferência', 'Regressão'] },
    ],
    highlights: [
      'Questões com foco em cálculo e aplicação',
      'Aulas de base e tópicos avançados',
      'Rotina para exercícios e revisão técnica',
    ],
  }),
  profile({
    area: 'Pós-Graduação',
    title: 'Pós-Graduação',
    subtitle: 'Pesquisa, escrita acadêmica e preparação para qualificação e defesa.',
    dashboardFocus: 'Avance na revisão de literatura, método e escrita com marcos semanais.',
    questionBankTitle: 'Treino Acadêmico',
    questionBankDescription: 'Questões e exercícios de método, estatística e escrita científica.',
    lessonsTitle: 'Aulas de Pesquisa e Escrita',
    lessonsDescription: 'Método científico, análise de dados e comunicação acadêmica.',
    examFocus: 'Qualificação, defesa de dissertação/tese e produção científica.',
    studyCycle: ['Revisão de literatura', 'Coleta e análise', 'Escrita semanal', 'Preparação para banca'],
    curriculum: [
      { name: 'Metodologia Científica', weight: 3, topics: ['Desenho de pesquisa', 'Ética em pesquisa', 'Revisão sistemática'] },
      { name: 'Estatística Aplicada', weight: 2, topics: ['Testes de hipótese', 'Regressão', 'Tamanho amostral'] },
      { name: 'Escrita Acadêmica', weight: 3, topics: ['Estrutura do artigo', 'Normas ABNT/APA', 'Submissão e revisão por pares'] },
      { name: 'Leitura Crítica', weight: 2, topics: ['Fichamento', 'Síntese de evidências', 'Gestão de referências'] },
    ],
    highlights: ['Marcos de pesquisa semanais', 'Escrita com metas claras', 'Preparação para qualificação e defesa'],
  }),
  profile({
    area: 'Línguas',
    title: 'Línguas',
    subtitle: 'Fluência com vocabulário ativo, escuta diária e prática de conversação.',
    dashboardFocus: 'Pouco todos os dias: escuta, fala e revisão de vocabulário.',
    questionBankTitle: 'Treino de Idiomas',
    questionBankDescription: 'Exercícios de gramática, vocabulário e compreensão.',
    lessonsTitle: 'Aulas de Idiomas',
    lessonsDescription: 'Trilhas por nível (A1–C2) com foco em uso real.',
    examFocus: 'Proficiência (TOEFL, IELTS, DELE etc.) ou fluência para trabalho e viagem.',
    studyCycle: ['Escuta ativa', 'Vocabulário espaçado', 'Conversação', 'Leitura e escrita'],
    curriculum: [
      { name: 'Vocabulário', weight: 3, topics: ['Palavras de alta frequência', 'Expressões idiomáticas', 'Flashcards em contexto'] },
      { name: 'Gramática', weight: 2, topics: ['Tempos verbais', 'Estruturas condicionais', 'Preposições'] },
      { name: 'Compreensão Auditiva', weight: 3, topics: ['Podcasts e séries', 'Ditado', 'Shadowing'] },
      { name: 'Conversação e Pronúncia', weight: 3, topics: ['Fluência oral', 'Sons difíceis', 'Situações reais'] },
      { name: 'Leitura e Escrita', weight: 2, topics: ['Textos graduados', 'Redação curta', 'E-mails e mensagens'] },
    ],
    highlights: ['Nível A1–C2 acompanhado', 'Vocabulário com revisão espaçada', 'Prática diária de escuta e fala'],
  }),
];

function normalizeArea(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Ordem importa: trilhas específicas antes das áreas gerais. */
const MATCHERS: Array<[RegExp, string]> = [
  [/revalida/, 'Revalida'],
  [/residencia|residência/, 'Residência Médica'],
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

function matchProfile(area: string): CourseProfile | undefined {
  const normalized = normalizeArea(area);
  if (!normalized) return undefined;
  const exact = COURSE_PROFILES.find((p) => normalizeArea(p.area) === normalized);
  if (exact) return exact;
  for (const [pattern, areaName] of MATCHERS) {
    if (pattern.test(normalized)) {
      return COURSE_PROFILES.find((p) => p.area === areaName);
    }
  }
  return undefined;
}

export function getCourseProfile(area?: string, goal?: string): CourseProfile {
  const resolvedArea = area?.trim() || inferAreaFromGoal(goal || '') || '';
  return matchProfile(resolvedArea) || DEFAULT_PROFILE;
}

/** true quando o curso foi reconhecido (não caiu no perfil genérico). */
export function hasRecognizedCourse(area?: string, goal?: string): boolean {
  const resolvedArea = area?.trim() || inferAreaFromGoal(goal || '') || '';
  return Boolean(matchProfile(resolvedArea));
}

export function getQuestionSubjects(area?: string, goal?: string) {
  return getCourseProfile(area, goal).subjects;
}

/** Tópicos prioritários do curso, ordenados pelo peso da disciplina. */
export function getCourseTopics(area?: string, goal?: string, limit = 8): string[] {
  const profile = getCourseProfile(area, goal);
  return [...profile.curriculum]
    .sort((a, b) => b.weight - a.weight)
    .flatMap((subject) => subject.topics.map((topic) => `${subject.name}: ${topic}`))
    .slice(0, limit);
}

export type WeeklyPlanSuggestion = {
  day: string;
  subject: string;
  focus: string;
  minutes: number;
};

/**
 * Sugestão de semana a partir do currículo do curso e da meta de horas.
 * Distribui o tempo proporcionalmente ao peso de cada disciplina.
 */
export function buildWeeklyPlanSuggestions(
  area?: string,
  goal?: string,
  weeklyHours = 10,
): WeeklyPlanSuggestion[] {
  const profile = getCourseProfile(area, goal);
  const days = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const totalMinutes = Math.max(60, Math.round((weeklyHours || 10) * 60));
  const ordered = [...profile.curriculum].sort((a, b) => b.weight - a.weight);
  const totalWeight = ordered.reduce((sum, s) => sum + s.weight, 0) || 1;

  return ordered.slice(0, days.length).map((subject, index) => ({
    day: days[index],
    subject: subject.name,
    focus: subject.topics[0] || profile.studyCycle[0],
    minutes: Math.max(25, Math.round((totalMinutes * subject.weight) / totalWeight / 5) * 5),
  }));
}

export const COURSE_AREAS = COURSE_PROFILES.map((p) => p.area);
