'use strict';
/**
 * Leads opt-in da página /gratis (isca "Plano de Estudos de 7 Dias").
 *
 * LGPD: só entra na coleção quem marca o consentimento explícito; guardamos
 * texto + versão + data do consentimento como prova. O token de descadastro
 * nunca é salvo em claro — só o hash SHA-256. Nenhum e-mail é enviado para
 * lead com status 'unsubscribed'.
 *
 * Envio usa o serviço existente (backend/src/utils/email.js -> sendEmail,
 * Resend preferencial). O dry-run dos leads é independente: somente
 * LEAD_EMAIL_DRY_RUN (ou o alias legado LEADS_EMAIL_DRY_RUN) controla esta
 * sequência. EMAIL_DRY_RUN continua valendo apenas para lembretes de alunos
 * e não bloqueia e-mails de leads opt-in da página /gratis.
 */
const crypto = require('crypto');

const CONSENT_VERSION = '2026-12-21-v1';
const CONSENT_TEXT =
  'Autorizo o Ordex Estudos a enviar o plano gratuito e e-mails sobre estudos e o teste de 7 dias. Posso cancelar a qualquer momento pelo link no rodapé.';

const OBJETIVOS = ['enem', 'concurso', 'oab', 'residencia', 'faculdade', 'outro'];
const OBJETIVO_LABEL = {
  enem: 'ENEM',
  concurso: 'concurso',
  oab: 'OAB',
  residencia: 'residência',
  faculdade: 'faculdade',
  outro: 'seu objetivo',
};

const DAY_MS = 24 * 60 * 60 * 1000;
const EMAIL2_AFTER_MS = 2 * DAY_MS; // dia 2
const EMAIL3_AFTER_MS = 4 * DAY_MS; // dia 4

function texto(valor, max) {
  return String(valor == null ? '' : valor).trim().slice(0, max);
}

function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getBaseUrl() {
  const raw =
    process.env.PUBLIC_BASE_URL ||
    process.env.FRONTEND_URL ||
    'https://www.ordexestudos.com';
  return String(raw).trim().replace(/\/+$/, '');
}

function isLeadEmailDryRun() {
  const raw =
    process.env.LEAD_EMAIL_DRY_RUN !== undefined
      ? process.env.LEAD_EMAIL_DRY_RUN
      : process.env.LEADS_EMAIL_DRY_RUN;
  if (raw === undefined || String(raw).trim() === '') return false;
  return ['true', '1', 'yes', 'on'].includes(String(raw).trim().toLowerCase());
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function generateUnsubscribeToken() {
  return crypto.randomBytes(32).toString('hex');
}

function tokenMatches(token, storedHash) {
  if (!token || !storedHash) return false;
  const a = Buffer.from(hashToken(token));
  const b = Buffer.from(String(storedHash));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function consentGiven(value) {
  return value === true || value === 'true' || value === 'on' || value === 1;
}

/** Valida o corpo do POST /api/leads. Retorna { ok, errors, value }. */
function validateLeadInput(body = {}) {
  const errors = [];
  const name = texto(body.name || body.nome, 80);
  const email = texto(body.email, 254).toLowerCase();
  const objetivoRaw = texto(body.objetivo || body.goal, 30).toLowerCase();
  const objetivo = OBJETIVOS.includes(objetivoRaw) ? objetivoRaw : '';

  if (name.length < 2) errors.push('Informe seu nome.');
  if (!emailValido(email)) errors.push('E-mail inválido. Confira e tente de novo.');
  if (!objetivo) errors.push('Escolha seu objetivo (ENEM, concurso, OAB, residência ou faculdade).');
  if (!consentGiven(body.consent != null ? body.consent : body.consentimento)) {
    errors.push('É preciso autorizar o envio do plano e dos e-mails para continuar.');
  }

  const utmIn = body.utm && typeof body.utm === 'object' ? body.utm : body;
  const value = {
    name,
    email,
    objetivo,
    utm_source: texto(utmIn.utm_source, 80),
    utm_medium: texto(utmIn.utm_medium, 80),
    utm_campaign: texto(utmIn.utm_campaign, 80),
    utm_content: texto(utmIn.utm_content, 80),
    utm_term: texto(utmIn.utm_term, 80),
    source: texto(body.source, 40) || 'gratis',
  };
  return { ok: errors.length === 0, errors, value };
}

function emptySequence() {
  return {
    email1_sent_at: null,
    email1_status: 'pending', // pending | sent | error
    email2_sent_at: null,
    email2_status: 'pending',
    email3_sent_at: null,
    email3_status: 'pending',
  };
}

/** Monta o documento do lead (sem token em claro). */
function buildLeadDocument(value, { now = new Date(), token, userAgent = '' } = {}) {
  const iso = now.toISOString();
  return {
    _id: crypto.randomUUID(),
    name: value.name,
    email: value.email,
    objetivo: value.objetivo,
    utm_source: value.utm_source || '',
    utm_medium: value.utm_medium || '',
    utm_campaign: value.utm_campaign || '',
    utm_content: value.utm_content || '',
    utm_term: value.utm_term || '',
    source: value.source || 'gratis',
    consent_given: true,
    consent_text: CONSENT_TEXT,
    consent_version: CONSENT_VERSION,
    consent_at: iso,
    status: 'active', // active | unsubscribed
    unsubscribe_token_hash: hashToken(token),
    unsubscribe_at: null,
    sequence: emptySequence(),
    last_email_error: '',
    user_agent: texto(userAgent, 200),
    created_at: iso,
    updated_at: iso,
  };
}

function unsubscribeUrl(baseUrl, token) {
  return `${baseUrl}/api/leads/unsubscribe?token=${encodeURIComponent(token)}`;
}

function trialUrl(baseUrl, step) {
  return `${baseUrl}/?utm_source=email&utm_medium=lead_sequence&utm_campaign=plano7dias&utm_content=email${step}`;
}

function emailShell({ title, bodyHtml, baseUrl, token }) {
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8" /><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#09090b;font-family:'Segoe UI',Roboto,sans-serif;color:#e4e4e7;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#09090b;padding:40px 20px;"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#18181b;border-radius:16px;border:1px solid #27272a;overflow:hidden;">
<tr><td style="background:linear-gradient(135deg,#7c3aed,#4f46e5);padding:28px 36px;text-align:center;">
<span style="font-size:26px;font-weight:800;color:#fff;">Ordex Estudos</span></td></tr>
<tr><td style="padding:32px 36px;">${bodyHtml}</td></tr>
<tr><td style="background:#09090b;padding:20px 36px;border-top:1px solid #27272a;text-align:center;">
<p style="margin:0;font-size:12px;color:#71717a;line-height:1.6;">
Você recebe este e-mail porque pediu o Plano de Estudos de 7 Dias em
<a href="${baseUrl}/gratis" style="color:#a78bfa;">ordexestudos.com/gratis</a>.<br/>
<a href="${unsubscribeUrl(baseUrl, token)}" style="color:#a78bfa;">Descadastrar e não receber mais e-mails</a>
</p></td></tr>
</table></td></tr></table></body></html>`;
}

function btn(text, url) {
  return `<a href="${url}" style="display:inline-block;margin-top:20px;padding:14px 28px;background:linear-gradient(135deg,#7c3aed,#4f46e5);color:#fff;font-weight:700;font-size:15px;text-decoration:none;border-radius:12px;">${text}</a>`;
}

const P = 'margin:0 0 14px;font-size:15px;color:#d4d4d8;line-height:1.65;';
const H = 'margin:0 0 12px;font-size:22px;color:#fff;';

/** Templates da sequência (kit isca-captura, seção 3). step: 1|2|3 */
function buildLeadEmail(step, lead, { baseUrl = getBaseUrl(), token } = {}) {
  const firstName = escapeHtml(String(lead.name || 'Estudante').split(' ')[0]);
  const objetivo = OBJETIVO_LABEL[lead.objetivo] || 'seu objetivo';
  let subject;
  let bodyHtml;

  if (step === 1) {
    subject = 'Seu Plano de 7 Dias chegou 📚';
    bodyHtml = `
      <h2 style="${H}">Olá, ${firstName}! Seu plano chegou 📚</h2>
      <p style="${P}">Aqui está o <strong>Plano de Estudos de 7 Dias</strong> para ${objetivo}:
      em 15 minutos você monta sua primeira semana — o que estudar cada dia, quando revisar e como não esquecer.</p>
      ${btn('Baixar o plano em PDF', `${baseUrl}/api/leads/plano-7-dias.pdf`)}
      <p style="margin:14px 0 0;font-size:14px;color:#a1a1aa;line-height:1.6;">
        Prefere ler na tela? <a href="${baseUrl}/plano-7-dias.html" style="color:#a78bfa;">Abrir a versão em página (dá para imprimir)</a>.</p>
      <p style="${P}margin-top:18px;"><strong>Hoje, faça só o Passo 1 e o Passo 2 (5 min):</strong>
      defina o alvo (prova + data + horas reais/dia) e escolha só 3 matérias da semana. Amanhã você começa a grade.</p>
      <p style="${P}">Quer isso montado automaticamente pro seu curso, com revisão agendada e flashcards por IA?
      <a href="${trialUrl(baseUrl, 1)}" style="color:#a78bfa;">Teste o Ordex 7 dias grátis, sem cartão</a> — depois R$ 19,90/mês, e o bloqueio ao fim do teste é automático, sem cobrança.</p>`;
  } else if (step === 2) {
    subject = 'O erro que faz você esquecer tudo';
    bodyHtml = `
      <h2 style="${H}">${firstName}, o erro que faz você esquecer tudo</h2>
      <p style="${P}">Estudar uma vez e nunca revisar: em poucos dias, a maior parte some.
      A correção é simples — <strong>revisão espaçada</strong>: revise em <strong>24h, 7 dias e 30 dias</strong>.</p>
      <p style="${P}">Exemplo de flashcard (5 por sessão já bastam):<br/>
      <em>Frente:</em> "Qual é a fórmula da área do círculo?"<br/>
      <em>Verso:</em> "A = π·r²"</p>
      <p style="${P}">No Ordex, a revisão é agendada sozinha, no dia certo, pro seu objetivo (${objetivo}).</p>
      ${btn('Testar 7 dias grátis, sem cartão', trialUrl(baseUrl, 2))}`;
  } else {
    subject = 'Quer que eu monte sua próxima semana?';
    bodyHtml = `
      <h2 style="${H}">${firstName}, quer a próxima semana montada?</h2>
      <p style="${P}"><strong>Na mão:</strong> você monta a grade, lembra das revisões e cria os flashcards um a um.</p>
      <p style="${P}"><strong>Com o Ordex:</strong> o plano vem montado pro seu curso (${objetivo}), a revisão cai no dia certo
      e os flashcards são gerados por IA a partir do conteúdo.</p>
      ${btn('Ativar 7 dias grátis, sem cartão', trialUrl(baseUrl, 3))}
      <p style="margin:18px 0 0;font-size:14px;color:#a1a1aa;line-height:1.6;">
      Depois do teste, R$ 19,90/mês. Se não for pra você, sem problema — o plano de 7 dias continua seu.</p>`;
  }

  return { subject, html: emailShell({ title: subject, bodyHtml, baseUrl, token }) };
}

/**
 * Envia um e-mail da sequência respeitando dry-run e o retorno {skipped}
 * do sendEmail existente. Retorna { sent, reason?, provider? }.
 * Nunca lança por falha de provedor: o chamador decide o que gravar.
 */
async function sendLeadEmail(step, lead, { sendEmail, baseUrl = getBaseUrl(), token } = {}) {
  if (lead.status !== 'active') return { sent: false, reason: 'unsubscribed' };
  if (isLeadEmailDryRun()) return { sent: false, reason: 'dry_run' };
  if (typeof sendEmail !== 'function') return { sent: false, reason: 'not_configured' };
  const { subject, html } = buildLeadEmail(step, lead, { baseUrl, token });
  try {
    const result = await sendEmail(lead.email, subject, html);
    if (!result || result.skipped) return { sent: false, reason: 'not_configured' };
    return { sent: true, provider: result.provider || 'unknown' };
  } catch (err) {
    return { sent: false, reason: 'provider_error', error: String(err && err.message || err).slice(0, 300) };
  }
}

function plain(doc) {
  if (!doc) return null;
  return doc.toObject ? doc.toObject() : { ...doc };
}

async function maybeLean(query) {
  if (query && typeof query.lean === 'function') return query.lean();
  return query;
}

/**
 * Cron da sequência: e-mail 2 a partir do dia 2, e-mail 3 a partir do dia 4.
 * - Só leads 'active' (descadastrado nunca recebe).
 * - Um e-mail por lead por execução (se 2 e 3 estiverem vencidos, vai o 2;
 *   o 3 sai na próxima execução) para não disparar dois no mesmo dia.
 * - Claim atômico (findOneAndUpdate com flag null) antes de enviar, para
 *   duas execuções simultâneas não duplicarem; em falha, desfaz o claim.
 * - O token de descadastro em claro não existe no banco: para os e-mails
 *   2/3 geramos um token NOVO e rotacionamos o hash somente se o envio
 *   der certo (o link antigo continua válido até lá; após o envio, vale o
 *   link do e-mail mais recente).
 */
async function processLeadSequence({ leads, sendEmail, now = new Date(), baseUrl = getBaseUrl(), limit = 100 } = {}) {
  const summary = { checked: 0, email2_sent: 0, email3_sent: 0, skipped: 0, errors: 0, dry_run: isLeadEmailDryRun() };
  const cutoff3 = new Date(now.getTime() - EMAIL2_AFTER_MS).toISOString();
  const candidates = await maybeLean(
    leads.find({ status: 'active', created_at: { $lte: cutoff3 } }).sort({ created_at: 1 }).limit(limit)
  );

  for (const raw of candidates || []) {
    const lead = plain(raw);
    summary.checked += 1;
    const seq = lead.sequence || {};
    const ageMs = now.getTime() - new Date(lead.created_at).getTime();
    let step = null;
    if (!seq.email2_sent_at && ageMs >= EMAIL2_AFTER_MS) step = 2;
    else if (!seq.email3_sent_at && seq.email2_sent_at && ageMs >= EMAIL3_AFTER_MS) step = 3;
    if (!step) { summary.skipped += 1; continue; }
    if (summary.dry_run) { summary.skipped += 1; continue; }

    const sentField = `sequence.email${step}_sent_at`;
    const statusField = `sequence.email${step}_status`;
    const claimIso = now.toISOString();
    const claimed = await leads.findOneAndUpdate(
      { _id: lead._id, status: 'active', [sentField]: null },
      { $set: { [sentField]: claimIso, [statusField]: 'sending', updated_at: claimIso } },
      { new: true }
    );
    if (!claimed) { summary.skipped += 1; continue; } // outra execução pegou / descadastrou

    const token = generateUnsubscribeToken();
    const result = await sendLeadEmail(step, lead, { sendEmail, baseUrl, token });

    if (result.sent) {
      await leads.updateOne(
        { _id: lead._id },
        { $set: {
          [statusField]: 'sent',
          unsubscribe_token_hash: hashToken(token),
          last_email_error: '',
          updated_at: new Date().toISOString(),
        } }
      );
      summary[step === 2 ? 'email2_sent' : 'email3_sent'] += 1;
    } else {
      // Desfaz o claim para tentar de novo na próxima execução.
      await leads.updateOne(
        { _id: lead._id },
        { $set: {
          [sentField]: null,
          [statusField]: 'error',
          last_email_error: result.error || result.reason || 'send_failed',
          updated_at: new Date().toISOString(),
        } }
      );
      summary.errors += 1;
    }
  }
  return summary;
}

/** Contagens para o painel admin (sem expor e-mails/tokens). */
async function leadMetrics({ leads, now = new Date() } = {}) {
  const count = (q) => leads.countDocuments(q);
  const since = (days) => new Date(now.getTime() - days * DAY_MS).toISOString();
  const [total, active, unsubscribed, last7d, last30d, email1, email2, email3] = await Promise.all([
    count({}),
    count({ status: 'active' }),
    count({ status: 'unsubscribed' }),
    count({ created_at: { $gte: since(7) } }),
    count({ created_at: { $gte: since(30) } }),
    count({ 'sequence.email1_sent_at': { $ne: null } }),
    count({ 'sequence.email2_sent_at': { $ne: null } }),
    count({ 'sequence.email3_sent_at': { $ne: null } }),
  ]);
  const byObjetivo = {};
  for (const objetivo of OBJETIVOS) byObjetivo[objetivo] = await count({ objetivo });
  const byUtmSource = {};
  const recent = await maybeLean(leads.find({}).sort({ created_at: -1 }).limit(1000));
  for (const raw of recent || []) {
    const lead = plain(raw);
    const key = lead.utm_source || '(direto)';
    byUtmSource[key] = (byUtmSource[key] || 0) + 1;
  }
  return {
    total, active, unsubscribed, last7d, last30d,
    sequence_sent: { email1, email2, email3 },
    by_objetivo: byObjetivo,
    by_utm_source_recent1000: byUtmSource,
    generated_at: now.toISOString(),
  };
}

module.exports = {
  CONSENT_VERSION,
  CONSENT_TEXT,
  OBJETIVOS,
  EMAIL2_AFTER_MS,
  EMAIL3_AFTER_MS,
  validateLeadInput,
  buildLeadDocument,
  emptySequence,
  hashToken,
  generateUnsubscribeToken,
  tokenMatches,
  escapeHtml,
  getBaseUrl,
  isLeadEmailDryRun,
  buildLeadEmail,
  sendLeadEmail,
  processLeadSequence,
  leadMetrics,
  unsubscribeUrl,
};
