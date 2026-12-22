'use strict';
/**
 * Leads opt-in da página /gratis — montado em /api/leads (backend/src/index.js).
 *
 *   POST /api/leads                  captura (nome, e-mail, objetivo, consentimento, UTM)
 *   GET  /api/leads/unsubscribe      descadastro por token (link do rodapé dos e-mails)
 *   POST /api/leads/unsubscribe      idem (one-click / formulário)
 *   GET|POST /api/leads/cron/sequence  cron protegido: e-mail 2 (dia 2) e 3 (dia 4)
 *   GET  /api/leads/admin/metrics    contagens (somente admin logado)
 *   GET  /api/leads/plano-7-dias.pdf PDF da isca gerado no backend (download)
 */
const express = require('express');
const crypto = require('crypto');
const { getDatabase } = require('../database');
const { authenticate, isAdminUser } = require('../middleware/auth');
const { sendEmail } = require('../utils/email');
const {
  validateLeadInput,
  buildLeadDocument,
  emptySequence,
  hashToken,
  generateUnsubscribeToken,
  tokenMatches,
  getBaseUrl,
  sendLeadEmail,
  processLeadSequence,
  leadMetrics,
  CONSENT_TEXT,
  CONSENT_VERSION,
} = require('../services/leads');
const { buildPlanoPdf } = require('../services/plano7dias');

const router = express.Router();

// Rate limit simples em memória: 5 capturas por IP a cada hora (mesmo padrão
// de routes/support.js). Em serverless cada instância tem sua memória, então
// é proteção básica contra spam, não garantia absoluta.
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
      error: 'Muitas tentativas. Aguarde um pouco e tente novamente.',
    });
  }
  recentes.push(agora);
  enviosPorIp.set(ip, recentes);
  if (enviosPorIp.size > 5000) enviosPorIp.clear();
  return next();
}

function isHoneypot(body) {
  // Campo invisível que só robôs preenchem + envio rápido demais (<1,5s),
  // quando o frontend informa elapsed_ms.
  if (String(body.website || body.company || '').trim()) return true;
  const elapsed = Number(body.elapsed_ms);
  if (Number.isFinite(elapsed) && elapsed > 0 && elapsed < 1500) return true;
  return false;
}

function plain(doc) {
  if (!doc) return null;
  return doc.toObject ? doc.toObject() : { ...doc };
}

/** Envia o e-mail 1 e grava o resultado na sequência (sem derrubar a captura). */
async function deliverEmail1(leads, lead, token) {
  const result = await sendLeadEmail(1, lead, { sendEmail, baseUrl: getBaseUrl(), token });
  const nowIso = new Date().toISOString();
  if (result.sent) {
    await leads.updateOne(
      { _id: lead._id },
      { $set: {
        'sequence.email1_sent_at': nowIso,
        'sequence.email1_status': 'sent',
        last_email_error: '',
        updated_at: nowIso,
      } }
    );
    return 'sent';
  }
  await leads.updateOne(
    { _id: lead._id },
    { $set: {
      'sequence.email1_status': result.reason === 'dry_run' ? 'pending' : 'error',
      last_email_error: result.error || result.reason || 'send_failed',
      updated_at: nowIso,
    } }
  );
  return result.reason || 'error';
}

// POST /api/leads — captura opt-in da /gratis
router.post('/', rateLimit, async (req, res) => {
  try {
    const body = req.body || {};
    if (isHoneypot(body)) {
      // Resposta de sucesso falsa: robô não aprende nada.
      return res.status(201).json({ ok: true, message: 'Plano a caminho do seu e-mail.' });
    }

    const { ok, errors, value } = validateLeadInput(body);
    if (!ok) return res.status(400).json({ error: errors[0], errors });

    const { leads } = getDatabase();
    const existing = plain(await leads.findOne({ email: value.email }));

    if (existing && existing.status === 'active') {
      // Já é lead ativo: não duplica nem reenvia sequência. Se o e-mail 1
      // nunca saiu (provedor fora do ar etc.), tenta de novo com token novo.
      let emailStatus = 'already_subscribed';
      if (!existing.sequence || !existing.sequence.email1_sent_at) {
        const token = generateUnsubscribeToken();
        await leads.updateOne(
          { _id: existing._id },
          { $set: { unsubscribe_token_hash: hashToken(token), updated_at: new Date().toISOString() } }
        );
        emailStatus = await deliverEmail1(leads, existing, token);
        if (emailStatus !== 'sent') {
          // Envio falhou: o hash novo fica, mas ninguém recebeu o link.
          // Sem problema: o próximo envio (e-mail 2/3) rotaciona de novo.
        }
      }
      return res.status(200).json({
        ok: true,
        already_subscribed: true,
        email_status: emailStatus,
        message: 'Você já está na lista — confira seu e-mail (e a caixa de spam).',
      });
    }

    const token = generateUnsubscribeToken();
    let lead;
    if (existing && existing.status === 'unsubscribed') {
      // Re-opt-in explícito: reativa, novo consentimento, sequência do zero.
      const nowIso = new Date().toISOString();
      const updated = await leads.findOneAndUpdate(
        { _id: existing._id },
        { $set: {
          name: value.name,
          objetivo: value.objetivo,
          utm_source: value.utm_source,
          utm_medium: value.utm_medium,
          utm_campaign: value.utm_campaign,
          utm_content: value.utm_content,
          utm_term: value.utm_term,
          source: value.source,
          consent_given: true,
          consent_text: CONSENT_TEXT,
          consent_version: CONSENT_VERSION,
          consent_at: nowIso,
          status: 'active',
          unsubscribe_token_hash: hashToken(token),
          unsubscribe_at: null,
          sequence: emptySequence(),
          last_email_error: '',
          created_at: nowIso, // relógio da sequência recomeça no re-opt-in
          updated_at: nowIso,
        } },
        { new: true }
      );
      lead = plain(updated);
    } else {
      lead = buildLeadDocument(value, { token, userAgent: req.headers['user-agent'] });
      try {
        await leads.create(lead);
      } catch (err) {
        // Corrida entre duas capturas do mesmo e-mail (índice único).
        if (err && (err.code === 11000 || /duplicate/i.test(String(err.message)))) {
          return res.status(200).json({
            ok: true,
            already_subscribed: true,
            message: 'Você já está na lista — confira seu e-mail (e a caixa de spam).',
          });
        }
        throw err;
      }
    }

    const emailStatus = await deliverEmail1(leads, lead, token);
    return res.status(201).json({
      ok: true,
      email_status: emailStatus,
      message: 'Plano a caminho do seu e-mail. Confira também a caixa de spam.',
    });
  } catch (error) {
    console.error('Lead capture error:', error);
    return res.status(500).json({ error: 'Erro ao registrar. Tente novamente em instantes.' });
  }
});

// GET|POST /api/leads/unsubscribe?token=... — descadastro (LGPD)
async function handleUnsubscribe(req, res) {
  const token = String((req.query && req.query.token) || (req.body && req.body.token) || '').trim();
  const wantsJson = String(req.headers.accept || '').includes('application/json') || req.method === 'POST';
  const page = (title, message) =>
    `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${title} — Ordex Estudos</title></head>` +
    `<body style="font-family:sans-serif;background:#09090b;color:#e4e4e7;text-align:center;padding:64px 20px;">` +
    `<h1 style="font-size:24px;">${title}</h1><p style="color:#a1a1aa;line-height:1.6;">${message}</p>` +
    `<p><a href="${getBaseUrl()}/" style="color:#a78bfa;">Voltar ao Ordex Estudos</a></p></body></html>`;

  if (!token) {
    if (wantsJson) return res.status(400).json({ error: 'Token de descadastro ausente.' });
    return res.status(400).send(page('Link inválido', 'Este link de descadastro está incompleto.'));
  }
  try {
    const { leads } = getDatabase();
    const lead = plain(await leads.findOne({ unsubscribe_token_hash: hashToken(token) }));
    if (!lead || !tokenMatches(token, lead.unsubscribe_token_hash)) {
      if (wantsJson) return res.status(404).json({ error: 'Link de descadastro inválido ou expirado.' });
      return res.status(404).send(page('Link inválido', 'Este link de descadastro não é válido ou já foi substituído por um e-mail mais recente. Use o link do último e-mail recebido.'));
    }
    if (lead.status !== 'unsubscribed') {
      const nowIso = new Date().toISOString();
      await leads.updateOne(
        { _id: lead._id },
        { $set: { status: 'unsubscribed', unsubscribe_at: nowIso, updated_at: nowIso } }
      );
    }
    if (wantsJson) return res.json({ ok: true, unsubscribed: true });
    return res.send(page('Descadastro feito ✅', 'Você não receberá mais e-mails do Plano de 7 Dias. O plano continua seu.'));
  } catch (error) {
    console.error('Lead unsubscribe error:', error);
    if (wantsJson) return res.status(500).json({ error: 'Erro ao descadastrar. Tente novamente.' });
    return res.status(500).send(page('Algo deu errado', 'Tente novamente em instantes.'));
  }
}
router.get('/unsubscribe', handleUnsubscribe);
router.post('/unsubscribe', handleUnsubscribe);

// Cron protegido (mesmo segredo do cron de notificações; Vercel Cron envia
// Authorization: Bearer <CRON_SECRET> quando CRON_SECRET está definido).
function isCronAuthorized(req) {
  const secret = String(process.env.LEADS_CRON_SECRET || process.env.NOTIFICATION_CRON_SECRET || process.env.CRON_SECRET || '')
    .replace(/\\r\\n/g, '')
    .replace(/[\r\n]+/g, '')
    .trim();
  if (!secret) return process.env.NODE_ENV !== 'production';
  const provided = String(req.headers['x-cron-secret'] || '').trim() ||
    String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function handleCronSequence(req, res) {
  if (!isCronAuthorized(req)) return res.status(401).json({ error: 'Não autorizado' });
  try {
    const { leads } = getDatabase();
    const limitRaw = Number((req.query && req.query.limit) || (req.body && req.body.limit) || 100);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 500) : 100;
    const summary = await processLeadSequence({ leads, sendEmail, baseUrl: getBaseUrl(), limit });
    return res.json({ ok: true, summary });
  } catch (error) {
    console.error('Lead sequence cron error:', error);
    return res.status(500).json({ error: 'Erro ao processar a sequência de e-mails' });
  }
}
router.get('/cron/sequence', handleCronSequence);
router.post('/cron/sequence', handleCronSequence);

// GET /api/leads/admin/metrics — contagens (somente admin)
function requireAdmin(req, res, next) {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ error: 'Acesso negado - requer permissão admin' });
  }
  return next();
}

router.get('/admin/metrics', authenticate, requireAdmin, async (req, res) => {
  try {
    const { leads } = getDatabase();
    return res.json(await leadMetrics({ leads }));
  } catch (error) {
    console.error('Lead metrics error:', error);
    return res.status(500).json({ error: 'Erro ao calcular métricas de leads' });
  }
});

// GET /api/leads/plano-7-dias.pdf — isca em PDF gerada no backend
let cachedPdf = null;
router.get('/plano-7-dias.pdf', (req, res) => {
  if (!cachedPdf) cachedPdf = buildPlanoPdf();
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="plano-7-dias.pdf"');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.send(cachedPdf);
});

module.exports = router;
// Exportado só para testes.
module.exports._test = { isCronAuthorized, isHoneypot, rateLimit };
