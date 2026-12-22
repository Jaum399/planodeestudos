const path = require('path');
const dotenv = require('dotenv');

[
  path.resolve(__dirname, '../.env'),
  path.resolve(__dirname, '../../.env.local'),
  path.resolve(__dirname, '../../.env'),
].forEach((envPath) => {
  dotenv.config({ path: envPath, override: false });
});

const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const plannerRoutes = require('./routes/planner');
const flashcardsRoutes = require('./routes/flashcards');
const flashcardDecksRoutes = require('./routes/flashcardDecks');
const scheduleRoutes = require('./routes/schedule');
const analyticsRoutes = require('./routes/analytics');
const paymentRoutes = require('./routes/payment');
const jarvisRoutes = require('./routes/jarvis');
const mindmapRoutes = require('./routes/mindmap');
const notificationRoutes = require('./routes/notifications');
const reminderSessionRoutes = require('./routes/reminderSession');
const questionBankRoutes = require('./routes/questionBank');
const studyToolsRoutes = require('./routes/studyTools');
const pdfRoutes = require('./routes/pdfs');
const publicRoutes = require('./routes/public');
const lessonsRoutes = require('./routes/lessons');
const goalsRoutes = require('./routes/goals');
const publicDecksRoutes = require('./routes/publicDecks');
const deckSharingRoutes = require('./routes/deckSharing');
const mockExamsRoutes = require('./routes/mockExams');
const leaderboardsRoutes = require('./routes/leaderboards');
const achievementsRoutes = require('./routes/achievements');
const recommendationsRoutes = require('./routes/recommendations');
const coursesRoutes = require('./routes/courses');
const certificatesRoutes = require('./routes/certificates');
const adminRoutes = require('./routes/admin');
const supportRoutes = require('./routes/support');
const contentSourcesRoutes = require('./routes/contentSources');
const leadsRoutes = require('./routes/leads');

const { initializeDatabase } = require('./database');

// Sem JWT_SECRET não há autenticação segura: em produção falha fechado;
// fora de produção usa segredo efêmero por processo (nunca um valor fixo no código).
if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET não configurado em produção');
  }
  process.env.JWT_SECRET = require('crypto').randomBytes(32).toString('hex');
  console.warn('[AVISO] JWT_SECRET não configurado — usando segredo efêmero de desenvolvimento');
}

const app = express();

// Webhook do gateway de pagamento precisa receber o body raw (antes do express.json())
app.use('/api/payment/webhook', express.raw({ type: 'application/json' }));

app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
}));
app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: true }));

// Compatibilidade com clientes que enviam endpoint malformado, ex.: /api/auth/login/api
app.use((req, _res, next) => {
  const originalUrl = String(req.url || '');
  const normalizedUrl = originalUrl.replace(/^(\/api\/.+)\/api(\?.*)?$/, '$1$2');
  if (normalizedUrl !== originalUrl) {
    req.url = normalizedUrl;
  }
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/planner', plannerRoutes);
app.use('/api/flashcards', flashcardsRoutes);
app.use('/api/flashcard-decks', flashcardDecksRoutes);
app.use('/api/schedule', scheduleRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/jarvis', jarvisRoutes);
app.use('/api/mindmap', mindmapRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reminder-session', reminderSessionRoutes);
app.use('/api/question-bank', questionBankRoutes);
app.use('/api/study-tools', studyToolsRoutes);
app.use('/api/pdf-library', pdfRoutes);
app.use('/api/public', publicRoutes);

// Rotas de aulas/vídeos
app.use('/api/lessons', lessonsRoutes);
app.use('/api/goals', goalsRoutes);
app.use('/api/public-decks', publicDecksRoutes);
app.use('/api/deck-sharing', deckSharingRoutes);
app.use('/api/mock-exams', mockExamsRoutes);
app.use('/api/leaderboards', leaderboardsRoutes);
app.use('/api/achievements', achievementsRoutes);
app.use('/api/recommendations', recommendationsRoutes);

// Rotas de cursos estruturados (Fase 1)
app.use('/api/courses', coursesRoutes);
app.use('/api/certificates', certificatesRoutes);

// Rotas de admin (gerenciar planos e configurações)
app.use('/api/admin', adminRoutes);

// Suporte e sugestões dos usuários
app.use('/api/support', supportRoutes);

// Fontes reais de conteúdo por módulo de curso (grounding da IA)
app.use('/api/content-sources', contentSourcesRoutes);

// Leads opt-in da /gratis (isca Plano de 7 Dias + sequência de e-mails)
app.use('/api/leads', leadsRoutes);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use((_req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Erro interno do servidor' });
});

// Em ambiente local/dedicado, conecta ao MongoDB e sobe o servidor HTTP.
// Em serverless (Vercel), a conexão é garantida por request no `api/index.js`.
if (process.env.NODE_ENV !== 'production' || process.env.LOCAL_DEV) {
  initializeDatabase().then(() => {
    const PORT = process.env.PORT || 3001;
    app.listen(PORT, () => {
      console.log(`Servidor rodando na porta ${PORT}`);
    });
  }).catch(err => {
    console.error('Falha ao conectar ao banco de dados:', err.message);
  });
}

module.exports = app;
