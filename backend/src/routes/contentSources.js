/**
 * Fontes reais de conteúdo por módulo de curso.
 * GET /api/content-sources/modules            -> módulos e suas fontes
 * GET /api/content-sources/search?q=&subject= -> trechos reais do módulo
 *                                                do aluno logado (ou ?area=)
 */
const express = require('express');
const { authenticate, requireAccess } = require('../middleware/auth');
const { fetchGrounding, listModuleSources } = require('../services/contentSources');

const router = express.Router();
router.use(authenticate, requireAccess);

router.get('/modules', (_req, res) => {
  res.json({ modules: listModuleSources() });
});

router.get('/search', async (req, res) => {
  try {
    const query = String(req.query.q || '').trim().slice(0, 220);
    if (query.length < 3) {
      return res.status(400).json({ error: 'Informe q com pelo menos 3 caracteres' });
    }
    const grounding = await fetchGrounding({
      area: String(req.query.area || req.user.area || ''),
      goal: req.user.goal,
      subject: String(req.query.subject || '').trim().slice(0, 80),
      query,
    });
    return res.json(grounding);
  } catch (error) {
    console.error('Content sources search error:', error);
    return res.status(500).json({ error: 'Erro ao buscar fontes do módulo' });
  }
});

module.exports = router;
