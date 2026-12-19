const axios = require('axios');
const { fetchGrounding, formatGroundingBlock } = require('./contentSources');
const { resolveCourse, subjectNames } = require('../config/courseCatalog');

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const MODEL_ID = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const MAX_RETRIES = 3;
const TIMEOUT_MS = 30000;

function isAvailable() {
  return Boolean(process.env.GOOGLE_GEMINI_API_KEY);
}

async function callGemini(prompt, systemInstruction = null) {
  if (!process.env.GOOGLE_GEMINI_API_KEY) {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }

  const fullPrompt = systemInstruction
    ? `${systemInstruction}\n\nUser request: ${prompt}`
    : prompt;

  let lastError;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
   try {
    const response = await axios.post(
      `${GEMINI_API_URL}/${MODEL_ID}:generateContent`,
      {
        contents: [
          {
            parts: [
              {
                text: fullPrompt,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048,
          topP: 0.95,
          topK: 40,
          responseMimeType: 'application/json',
        },
        safetySettings: [
          {
            category: 'HARM_CATEGORY_HARASSMENT',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE',
          },
          {
            category: 'HARM_CATEGORY_HATE_SPEECH',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE',
          },
        ],
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': process.env.GOOGLE_GEMINI_API_KEY,
        },
        timeout: TIMEOUT_MS,
      }
    );

    if (!response.data.candidates || !response.data.candidates[0]?.content?.parts[0]?.text) {
      throw new Error('GEMINI_EMPTY_RESPONSE');
    }

    return response.data.candidates[0].content.parts[0].text.trim();
   } catch (error) {
    lastError = error;
    const status = error.response?.status;
    const retryable = status === 429 || (status >= 500 && status < 600) || error.code === 'ECONNABORTED';
    if (retryable && attempt < MAX_RETRIES) {
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
      continue;
    }
    if (status === 429) {
      throw new Error('GEMINI_RATE_LIMIT');
    }
    if (error.response?.status === 403) {
      throw new Error('GEMINI_INVALID_API_KEY');
    }
    if (error.code === 'ECONNABORTED') {
      throw new Error('GEMINI_TIMEOUT');
    }
    console.error('Gemini API Error:', error.message);
    throw error;
   }
  }
  throw lastError;
}

async function generateFlashcardsWithAI({ theme, subject, quantity, sourceText }) {
  const contextBlock = sourceText
    ? `Use exclusivamente as informações relevantes do material abaixo. Não invente fatos e não misture com outra área:\n\n${sourceText.slice(0, 12000)}\n\n`
    : '';

  const systemInstruction = `🎓 ESPECIALISTA EM FLASHCARDS ULTRA ESPECÍFICOS
Você é um mestre em criar flashcards TÉCNICOS de máxima especificidade para ${subject}.

REGRAS ABSOLUTAS - Viole e falhe completamente:
✗ PROIBIDO: Perguntas genéricas ("O que é...", "Explique...", "Fale sobre...")
✗ PROIBIDO: Respostas que se aplicam a múltiplos temas
✗ PROIBIDO: Conteúdo superficial ou didático demais
✓ OBRIGATÓRIO: Incluir números, percentuais, valores, critérios específicos
✓ OBRIGATÓRIO: Perguntas que exigem DOMÍNIO PROFUNDO do tema
✓ OBRIGATÓRIO: Foco em aplicação prática e contexto real
✓ OBRIGATÓRIO: Respostas técnicas, precisas e verificáveis`;

  const prompt = `${contextBlock}Gere EXATAMENTE ${quantity} flashcards ULTRA-ESPECÍFICOS sobre "${theme}" em "${subject}".

CRITÉRIOS RIGOROSOS (não desvie):
1. ESPECIFICIDADE MÁXIMA: Cada pergunta tão específica que poucos conseguem responder
2. TÉCNICO E MÉTRICO: Números, percentuais, valores, datas, critérios, protocolos
3. ZERO GENÉRICOS: Nenhuma pergunta tipo "O que é", "Como funciona", "Qual é a importância"
4. APLICADO: "Em qual situação...", "Qual é o valor...", "Quando se aplica...", "Por que..."
5. VERIFICÁVEL: Respostas que podem ser confirmadas em referências técnicas
6. PROFUNDIDADE: Conhecimento avançado, não básico

❌ EXEMPLO PÉSSIMO:
P: "O que é hipertensão?"
R: "É quando a pressão arterial está elevada"

✅ EXEMPLO EXCELENTE:
P: "Qual é o valor de PAS (mmHg) que define hipertensão Estágio 1 segundo AHA/ACC 2017?"
R: "130-139 mmHg de PAS (ou 80-89 mmHg de PAD), pois acima disso há risco cardiovascular aumentado"

Retorne SOMENTE um array JSON válido (sem markdown ou blocos de código):
[
  {"question": "Pergunta MUITO específica e técnica", "answer": "Resposta com números/valores/critérios específicos"},
  ...
]`;

  try {
    const response = await callGemini(prompt, systemInstruction);
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error('INVALID_JSON_RESPONSE');
    }
    return JSON.parse(jsonMatch[0]);
  } catch (error) {
    console.error('Error generating flashcards:', error.message);
    throw error;
  }
}

async function transcribeVideoWithAI({ mimeType, dataUrl }) {
  if (!isAvailable()) throw new Error('GEMINI_NOT_CONFIGURED');
  const base64Data = String(dataUrl || '').split(',')[1] || '';
  if (!base64Data || !/^video\//i.test(String(mimeType || ''))) {
    throw new Error('VIDEO_DATA_INVALID');
  }

  const response = await axios.post(
    `${GEMINI_API_URL}/${MODEL_ID}:generateContent`,
    {
      contents: [{ parts: [
        { text: 'Transcreva este vídeo em português brasileiro. Preserve os termos técnicos, fórmulas e nomes próprios. Retorne somente a transcrição, sem comentários.' },
        { inline_data: { mime_type: mimeType, data: base64Data } },
      ] }],
      generationConfig: { temperature: 0.1, maxOutputTokens: 8192 },
    },
    {
      params: { key: process.env.GOOGLE_GEMINI_API_KEY },
      headers: { 'Content-Type': 'application/json' },
      timeout: TIMEOUT_MS,
      maxContentLength: 8 * 1024 * 1024,
      maxBodyLength: 8 * 1024 * 1024,
    },
  );

  const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
  if (text.length < 40) throw new Error('VIDEO_TRANSCRIPTION_EMPTY');
  return text;
}

async function generateSummaryWithAI({ content, length = 'medium', language = 'pt-BR' }) {
  const lengthGuide = {
    short: '2-3 parágrafos',
    medium: '4-6 parágrafos',
    long: '8-12 parágrafos',
  };

  const systemInstruction = `Você é um especialista em criar resumos educacionais de ALTA QUALIDADE.
Resumos devem ser claros, concisos, com estrutura lógica e destacando conceitos-chave.`;

  const prompt = `Crie um resumo de ${lengthGuide[length] || lengthGuide.medium} para:

"${content.slice(0, 4000)}"

Mantenha informações importantes, use **negrito** para conceitos-chave.`;

  try {
    return await callGemini(prompt, systemInstruction);
  } catch (error) {
    console.error('Error generating summary:', error.message);
    throw error;
  }
}

async function generateJarvisResponse({
  userMessage, user, track, trackHint, smartContext, mapData, history, flow, grounding,
}) {
  const firstName = String(user?.name || 'aluno').split(' ')[0];
  const course = resolveCourse(user?.area, user?.goal);
  // Grounding por módulo: trechos reais das fontes do curso do aluno.
  const effectiveGrounding = grounding || await fetchGrounding({
    area: user?.area, goal: user?.goal, query: userMessage,
  }).catch(() => null);

  const systemInstruction = `Você é o Tigas, assistente de estudos do Ordex, especialista no curso do aluno.
PERFIL:
- Nome: ${firstName}
- Curso/módulo: ${course.area}${course.recognized ? '' : ' (curso ainda não definido — pergunte qual ele prepara)'}
- Disciplinas do curso: ${subjectNames(course).join(', ')}
- Objetivo: ${user?.goal || '(não definido)'}
- Meta: ${user?.weekly_goal_hours || 20}h/semana${track ? `\n- Trilha: ${track} → ${trackHint || ''}` : ''}

REGRAS:
- Responda a dúvida concreta com conteúdo do curso dele, não com texto genérico igual para todos.
- Não recomende conteúdo de outras áreas sem ele pedir.
- Direto e motivador, em português brasileiro, personalizando pelo nome.
- Termine com uma ação concreta ou pergunta de engajamento.
- Não ofereça criar lembretes/flashcards/tarefas (são comandos do app).`;

  const contextParts = [];
  if (smartContext?.dueFlashcards > 0) contextParts.push(`${smartContext.dueFlashcards} flashcards pendentes`);
  if (smartContext?.todoCount > 0) contextParts.push(`${smartContext.todoCount} tarefas ativas`);
  if (smartContext?.weakest && smartContext.weakest.total >= 4) {
    contextParts.push(`matéria mais fraca: ${smartContext.weakest.subject} (${smartContext.weakest.accuracy}%)`);
  }
  if (mapData?.nodes?.length > 0) {
    const pct = Math.round((mapData.nodes.filter((n) => n.completed).length / mapData.nodes.length) * 100);
    contextParts.push(`mapa ${pct}% (${mapData.total_xp || 0} XP)`);
  }
  const historyBlock = (history || []).slice(-8)
    .map((h) => `${h.role === 'user' ? 'Aluno' : 'Tigas'}: ${h.content}`).join('\n');

  const prompt = [
    formatGroundingBlock(effectiveGrounding),
    contextParts.length ? `CONTEXTO DO ALUNO: ${contextParts.join('; ')}` : '',
    historyBlock ? `HISTÓRICO RECENTE:\n${historyBlock}` : '',
    flow ? `TOM: ${flow}` : '',
    `Aluno: "${userMessage}"`,
    'Responda de forma acessível e específica para o curso dele, citando as fontes [n] quando usar os trechos.',
  ].filter(Boolean).join('\n\n');

  try {
    return await callGemini(prompt, systemInstruction);
  } catch (error) {
    console.error('Error generating Jarvis response:', error.message);
    throw error;
  }
}

async function generateQuizWithAI({ topic, subject, difficulty = 'medium', quantity = 5 }) {
  const difficultyMap = {
    easy: 'fácil (básica, conceitual)',
    medium: 'média (aplicada, casos clínicos simples)',
    hard: 'difícil (análise crítica, casos complexos)',
  };

  const systemInstruction = `Você é especialista em criar questões de múltipla escolha de ALTA QUALIDADE.
Questões devem ter uma única resposta correta clara, distractores plausíveis, e explicação detalhada.`;

  const prompt = `Gere ${quantity} questões de múltipla escolha nível ${difficultyMap[difficulty]} sobre "${topic}" em ${subject}.

Retorne SOMENTE JSON (sem markdown):
[
  {
    "question": "Texto da questão",
    "options": [
      {"label": "A", "text": "opção A"},
      {"label": "B", "text": "opção B"},
      {"label": "C", "text": "opção C"},
      {"label": "D", "text": "opção D"},
      {"label": "E", "text": "opção E"}
    ],
    "correctAnswer": "A",
    "explanation": "Explicação clara"
  }
]`;

  try {
    const response = await callGemini(prompt, systemInstruction);
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error('INVALID_JSON_RESPONSE');
    }
    return JSON.parse(jsonMatch[0]);
  } catch (error) {
    console.error('Error generating quiz:', error.message);
    throw error;
  }
}

async function generateStudyPlanWithAI({ goal, currentLevel, timeAvailable, subject }) {
  const systemInstruction = `Você é especialista em educação e planejamento de estudo.
Planos devem ser realistas, progressivos e motivadores.`;

  const prompt = `Crie um plano de estudo com:
- Objetivo: ${goal}
- Nível atual: ${currentLevel}
- Tempo: ${timeAvailable}
- Matéria: ${subject}

Inclua: semanas, tópicos em ordem, recursos recomendados, marcos de progresso, dicas de motivação.`;

  try {
    return await callGemini(prompt, systemInstruction);
  } catch (error) {
    console.error('Error generating study plan:', error.message);
    throw error;
  }
}

async function callGeminiWithImage(imageBase64, prompt, mimeType = 'image/jpeg') {
  if (!process.env.GOOGLE_GEMINI_API_KEY) {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }

  try {
    const response = await axios.post(
      `${GEMINI_API_URL}/${MODEL_ID}:generateContent`,
      {
        contents: [
          {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: imageBase64,
                },
              },
              {
                text: prompt,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048,
          topP: 0.95,
          topK: 40,
        },
        safetySettings: [
          {
            category: 'HARM_CATEGORY_HARASSMENT',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE',
          },
          {
            category: 'HARM_CATEGORY_HATE_SPEECH',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE',
          },
        ],
      },
      {
        params: {
          key: process.env.GOOGLE_GEMINI_API_KEY,
        },
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: TIMEOUT_MS,
      }
    );

    if (!response.data.candidates || !response.data.candidates[0]?.content?.parts[0]?.text) {
      throw new Error('GEMINI_EMPTY_RESPONSE');
    }

    return response.data.candidates[0].content.parts[0].text.trim();
  } catch (error) {
    if (error.response?.status === 429) {
      throw new Error('GEMINI_RATE_LIMIT');
    }
    if (error.response?.status === 403) {
      throw new Error('GEMINI_INVALID_API_KEY');
    }
    if (error.code === 'ECONNABORTED') {
      throw new Error('GEMINI_TIMEOUT');
    }
    console.error('Gemini Vision Error:', error.message);
    throw error;
  }
}

async function analyzeImageForFlashcards(imageBase64, subject = 'Geral', mimeType = 'image/jpeg') {
  const prompt = `🎓 GERE FLASHCARDS TÉCNICOS E ESPECÍFICOS A PARTIR DESTA IMAGEM

Disciplina/Contexto: ${subject}

REGRAS OBRIGATÓRIAS:
✗ NUNCA: Perguntas genéricas tipo "O que é...", "Explique..."
✗ NUNCA: Respostas superficiais ou que se aplicam a múltiplos temas
✓ OBRIGATÓRIO: Se há números, fórmulas, valores ou critérios → INCLUA NAS RESPOSTAS
✓ OBRIGATÓRIO: Cada pergunta deve ser específica e técnica
✓ OBRIGATÓRIO: Perguntas aplicadas quando possível ("Como...", "Qual é...", "Quando...")
✓ OBRIGATÓRIO: 3-7 flashcards de ALTA QUALIDADE (não quantidade, qualidade)

EXEMPLOS:
❌ PÉSSIMO: P: "O que mostra este diagrama?" R: "Mostra o ciclo de vida"
✅ EXCELENTE: P: "Qual é a duração da fase S em células de mamífero?" R: "6-8 horas do ciclo celular total de 24 horas"

Se a imagem contém:
- EQUAÇÕES: Pergunte sobre valores numéricos, aplicações práticas, situações onde se usa
- DIAGRAMAS: Pergunte sobre relações específicas, fluxo de energia/informação, critérios de decisão
- GRÁFICOS: Pergunte sobre valores específicos, interpretação de dados, limites críticos
- FÓRMULAS: Pergunte sobre quando usar, o que cada termo significa, aplicações práticas

Retorne SOMENTE um array JSON válido, sem markdown:
[
  {"question": "Pergunta MUITO ESPECÍFICA e técnica", "answer": "Resposta com números/valores/critérios específicos"},
  ...
]`;

  try {
    const response = await callGeminiWithImage(imageBase64, prompt, mimeType);
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error('INVALID_JSON_RESPONSE');
    }
    return JSON.parse(jsonMatch[0]);
  } catch (error) {
    console.error('Error analyzing image for flashcards:', error.message);
    throw error;
  }
}

async function explainImageContent(imageBase64, mimeType = 'image/jpeg') {
  const prompt = `Explique o conteúdo desta imagem de forma educacional e clara.
Identifique os conceitos principais, sua relevância educacional, e sugira como estudá-los.
Mantenha a resposta entre 200-400 palavras.`;

  try {
    return await callGeminiWithImage(imageBase64, prompt, mimeType);
  } catch (error) {
    console.error('Error explaining image:', error.message);
    throw error;
  }
}

async function generateMockExamWithAI({ topic, subject, difficulty = 'medium', questionCount = 10 }) {
  const difficultyDesc = {
    easy: 'fácil (conceitual, definições)',
    medium: 'média (aplicação prática, interpretação)',
    hard: 'difícil (análise crítica, síntese, casos complexos)',
  };

  const systemInstruction = `Você é especialista em criar provas e exames de ALTA QUALIDADE para estudantes de medicina.
Cada questão deve ter uma única resposta correta clara, alternativas plausíveis, e explicação detalhada.
As questões devem seguir o padrão ENEM/concursos médicos.`;

  const prompt = `Gere ${questionCount} questões de múltipla escolha nível ${difficultyDesc[difficulty] || difficultyDesc.medium} sobre "${topic}" em ${subject}.

Formato OBRIGATÓRIO - Retorne SOMENTE JSON (sem markdown, sem \`\`\`, sem texto adicional):
{
  "title": "Simulado: ${topic}",
  "subject": "${subject}",
  "difficulty": "${difficulty}",
  "questions": [
    {
      "id": "q1",
      "text": "Texto da questão 1 aqui",
      "options": [
        {"letter": "A", "text": "opção A"},
        {"letter": "B", "text": "opção B"},
        {"letter": "C", "text": "opção C"},
        {"letter": "D", "text": "opção D"},
        {"letter": "E", "text": "opção E"}
      ],
      "correctAnswer": "A",
      "explanation": "Explicação clara e concisa"
    }
  ]
}`;

  try {
    const response = await callGemini(prompt, systemInstruction);
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('INVALID_JSON_RESPONSE');
    }
    return JSON.parse(jsonMatch[0]);
  } catch (error) {
    console.error('Error generating mock exam:', error.message);
    throw error;
  }
}

async function generateMnemonicsWithAI({ term, context = '', subject = 'Geral' }) {
  const systemInstruction = `Você é especialista em criar técnicas de memorização, mnemônicos e associações criativas.
Mnemônicos devem ser memoráveis, criativas e cientificamente baseadas em técnicas de aprendizado.`;

  const prompt = `Crie 3-5 mnemônicos e técnicas de memorização DIFERENTES e CRIATIVAS para lembrar de "${term}" em ${subject}.
${context ? `Contexto: ${context}` : ''}

Para cada técnica, inclua:
- Nome/Tipo: (ex: ACRÔNIMO, HISTÓRIA, IMAGEM MENTAL, etc)
- Descrição: explicação da técnica
- Exemplo: como aplicar
- Eficácia: por que funciona

Mantenha a resposta prática e fácil de aplicar durante o estudo.`;

  try {
    return await callGemini(prompt, systemInstruction);
  } catch (error) {
    console.error('Error generating mnemonics:', error.message);
    throw error;
  }
}

async function analyzeStudyWeaknesses({ userId, recentPerformance = [] }) {
  const systemInstruction = `Você é especialista em análise de desempenho educacional e recomendações personalizadas.
Identifique padrões, fraquezas e oportunidades de melhoria.`;

  const performanceData = recentPerformance.length > 0
    ? `Desempenho recente: ${JSON.stringify(recentPerformance)}`
    : 'Sem dados de desempenho disponível. Forneça dicas gerais.';

  const prompt = `Analise o desempenho do usuário e forneça:
1. Tópicos principais com dificuldade
2. Padrões de erro identificados
3. 3-5 recomendações específicas para melhorar
4. Sequência sugerida de estudo

${performanceData}

Seja específico, motivador e prático nas recomendações.`;

  try {
    return await callGemini(prompt, systemInstruction);
  } catch (error) {
    console.error('Error analyzing weaknesses:', error.message);
    throw error;
  }
}


// Utilitários usados por aiRecommendations (antes importados mas inexistentes).
const TIMEOUTS = { recommendation: 30000, flashcards: 30000, chat: 30000 };
class QualityMetrics {
  constructor(kind) { this.kind = kind; this.parseSuccess = false; this.responseLength = 0; }
  record() { /* métrica interna; sem efeito colateral */ }
}
function parseJsonResponse(raw) {
  const text = String(raw || '').replace(/```json|```/g, '').trim();
  try { return JSON.parse(text); } catch { /* tenta extrair objeto/array */ }
  const match = text.match(/[[{][\s\S]*[\]}]/);
  if (!match) throw new Error('INVALID_JSON_RESPONSE');
  return JSON.parse(match[0]);
}

module.exports = {
  isAvailable,
  callGemini,
  callGeminiWithImage,
  generateFlashcardsWithAI,
  transcribeVideoWithAI,
  generateSummaryWithAI,
  generateJarvisResponse,
  generateQuizWithAI,
  generateStudyPlanWithAI,
  analyzeImageForFlashcards,
  explainImageContent,
  generateMockExamWithAI,
  generateMnemonicsWithAI,
  analyzeStudyWeaknesses,
  TIMEOUTS,
  QualityMetrics,
  parseJsonResponse,
};
