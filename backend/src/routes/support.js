const express = require('express');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('crypto');
const { getDatabase } = require('../database');
const { authenticate, isPrivilegedUser } = require('../middleware/auth');

const router = express.Router();

const TIPOS = ['sugestao', 'problema', 'duvida', 'elogio'];
const STATUS = ['novo', 'em_analise', 'planejado', 'concluido', 'recusado'];

// Rate limit simples em memória: 5 envios por IP a cada hora.
// Em serverless cada instância tem sua própria memória, então é uma
// proteção básica contra spam, não uma garantia absoluta.
const JANELA_MS = 60 * 60 * 1000;
const MAX_POR_JANELA = 5;
const enviosPorIp = new Map();

function rateLimit(req, res, next) {
  const ip = String(req.headers['x-forwarded-for'] || req.ip || 'desconhecido')
    .split(',')[0]
    .trim();
  const agora = Date.now();
  const recentes = (enviosPorIp.get(ip) || []).filter((t) => agora - t < JANELA_MS);
  if (recentes.length >= MAX_POR_JANELA) {
    return res.status(429).json({
      error: 'Muitas mensagens enviadas. Aguarde um pouco e tente novamente.',
    });
  }
  recentes.push(agora);
  enviosPorIp.set(ip, recentes);
  if (enviosPorIp.size > 5000) enviosPorIp.clear();
  next();
}

// Se houver token válido, identifica o usuário; sem token, segue anônimo.
async function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const decoded = jwt.verify(authHeader.substring(7), process.env.JWT_SECRET);
      const { users } = getDatabase();
      const user = await users.findOne({ _id: decoded.userId });
      if (user) {
        const obj = user.toObject ? user.toObject() : { ...user };
        req.supportUser = {
          id: String(obj._id),
          name: obj.name || '',
          email: obj.email || '',
          area: obj.area || '',
        };
      }
    } catch (_err) {
      // Token inválido/expirado: trata como visitante, sem bloquear o suporte.
    }
  }
  next();
}

function texto(valor, max) {
  return String(valor == null ? '' : valor).trim().slice(0, max);
}

function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function requireAdmin(req, res, next) {
  const adminIds = (process.env.ADMIN_USER_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  const userId = String(req.user?._id || req.user?.id || '');
  if (adminIds.includes(userId) || isPrivilegedUser(req.user)) {
    return next();
  }
  return res.status(403).json({ error: 'Acesso negado - requer permissão admin' });
}

// POST /api/support - Enviar sugestão/problema/dúvida/elogio (logado ou visitante)
router.post('/', rateLimit, optionalAuth, async (req, res) => {
  try {
    const body = req.body || {};

    // Honeypot anti-spam: campo invisível que só robôs preenchem.
    if (texto(body.website, 200)) {
      return res.status(201).json({ ok: true, message: 'Mensagem recebida. Obrigado!' });
    }

    const type = texto(body.type, 20).toLowerCase();
    const title = texto(body.title, 120);
    const description = texto(body.description, 4000);
    const courseArea = texto(body.course_area || body.courseArea, 80);
    const email = texto(body.email, 254).toLowerCase();

    if (!TIPOS.includes(type)) {
      return res.status(400).json({ error: 'Escolha o tipo: sugestão, problema, dúvida ou elogio.' });
    }
    if (title.length < 3) {
      return res.status(400).json({ error: 'Dê um título curto para a sua mensagem (mínimo 3 caracteres).' });
    }
    if (description.length < 10) {
      return res.status(400).json({ error: 'Descreva com um pouco mais de detalhe (mínimo 10 caracteres).' });
    }
    if (email && !emailValido(email)) {
      return res.status(400).json({ error: 'E-mail inválido. Confira ou deixe o campo vazio.' });
    }

    const agora = new Date().toISOString();
    const ticket = {
      _id: randomUUID(),
      type,
      title,
      description,
      course_area: courseArea || req.supportUser?.area || '',
      status: 'novo',
      user_id: req.supportUser?.id || null,
      user_name: req.supportUser?.name || texto(body.name, 80),
      user_email: req.supportUser?.email || email,
      source: 'web',
      user_agent: texto(req.headers['user-agent'], 200),
      admin_note: '',
      created_at: agora,
      updated_at: agora,
    };

    const { supportTickets } = getDatabase();
    await supportTickets.create(ticket);

    return res.status(201).json({
      ok: true,
      id: ticket._id,
      message: 'Mensagem recebida. Obrigado por ajudar a melhorar o Ordex!',
    });
  } catch (error) {
    console.error('Support create error:', error);
    return res.status(500).json({ error: 'Erro ao enviar. Tente novamente em instantes.' });
  }
});

// GET /api/support/mine - Mensagens do próprio usuário logado
router.get('/mine', authenticate, async (req, res) => {
  try {
    const { supportTickets } = getDatabase();
    const tickets = await supportTickets
      .find({ user_id: String(req.user._id || req.user.id) })
      .sort({ created_at: -1 })
      .limit(50);
    return res.json({ tickets });
  } catch (error) {
    console.error('Support mine error:', error);
    return res.status(500).json({ error: 'Erro ao listar suas mensagens' });
  }
});

// GET /api/support/admin - Listagem para revisão (somente admin)
router.get('/admin', authenticate, requireAdmin, async (req, res) => {
  try {
    const filtro = {};
    const status = texto(req.query.status, 20).toLowerCase();
    const type = texto(req.query.type, 20).toLowerCase();
    if (STATUS.includes(status)) filtro.status = status;
    if (TIPOS.includes(type)) filtro.type = type;
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));

    const { supportTickets } = getDatabase();
    const tickets = await supportTickets.find(filtro).sort({ created_at: -1 }).limit(limit);
    return res.json({ tickets });
  } catch (error) {
    console.error('Support admin list error:', error);
    return res.status(500).json({ error: 'Erro ao listar sugestões' });
  }
});

// PATCH /api/support/admin/:id - Atualizar status/nota na revisão (somente admin)
router.patch('/admin/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    const update = { updated_at: new Date().toISOString() };
    if (body.status !== undefined) {
      const status = texto(body.status, 20).toLowerCase();
      if (!STATUS.includes(status)) {
        return res.status(400).json({ error: 'Status inválido.' });
      }
      update.status = status;
    }
    if (body.admin_note !== undefined) {
      update.admin_note = texto(body.admin_note, 1000);
    }

    const { supportTickets } = getDatabase();
    const ticket = await supportTickets.findOneAndUpdate(
      { _id: req.params.id },
      { $set: update },
      { new: true }
    );
    if (!ticket) {
      return res.status(404).json({ error: 'Mensagem não encontrada' });
    }
    return res.json({ ok: true, ticket });
  } catch (error) {
    console.error('Support admin update error:', error);
    return res.status(500).json({ error: 'Erro ao atualizar a mensagem' });
  }
});

module.exports = router;
