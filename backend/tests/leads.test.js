'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Module = require('module');

const {
  validateLeadInput,
  buildLeadDocument,
  hashToken,
  generateUnsubscribeToken,
  tokenMatches,
  buildLeadEmail,
  isLeadEmailDryRun,
  sendLeadEmail,
  processLeadSequence,
  leadMetrics,
  CONSENT_TEXT,
} = require('../src/services/leads');
const { buildPlanoPdf } = require('../src/services/plano7dias');

const DAY = 24 * 60 * 60 * 1000;

// ── Coleção em memória com a mesma interface usada (Mongoose/file DB) ───────
function matches(doc, query) {
  return Object.entries(query).every(([key, cond]) => {
    const value = key.split('.').reduce((acc, part) => (acc == null ? acc : acc[part]), doc);
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if ('$lte' in cond) return value <= cond.$lte;
      if ('$gte' in cond) return value >= cond.$gte;
      if ('$ne' in cond) return value !== cond.$ne;
      return false;
    }
    return value === cond;
  });
}
function applySet(doc, set) {
  for (const [key, value] of Object.entries(set)) {
    const parts = key.split('.');
    let target = doc;
    for (const part of parts.slice(0, -1)) target = target[part] = target[part] || {};
    target[parts[parts.length - 1]] = value;
  }
}
function memoryLeads(docs = []) {
  const store = docs.map((d) => JSON.parse(JSON.stringify(d)));
  return {
    _store: store,
    async create(doc) {
      if (store.some((d) => d.email === doc.email)) {
        const err = new Error('duplicate key'); err.code = 11000; throw err;
      }
      store.push(JSON.parse(JSON.stringify(doc)));
      return doc;
    },
    async findOne(query) {
      const found = store.find((d) => matches(d, query));
      return found ? JSON.parse(JSON.stringify(found)) : null;
    },
    find(query = {}) {
      let result = store.filter((d) => matches(d, query));
      const chain = {
        sort(spec) {
          const [[field, dir]] = Object.entries(spec);
          result = [...result].sort((a, b) => (a[field] < b[field] ? -1 : 1) * dir);
          return chain;
        },
        limit(n) { result = result.slice(0, n); return chain; },
        lean() { return Promise.resolve(JSON.parse(JSON.stringify(result))); },
        then(resolve, reject) { return Promise.resolve(JSON.parse(JSON.stringify(result))).then(resolve, reject); },
      };
      return chain;
    },
    async findOneAndUpdate(query, update) {
      const doc = store.find((d) => matches(d, query));
      if (!doc) return null;
      applySet(doc, update.$set || {});
      return JSON.parse(JSON.stringify(doc));
    },
    async updateOne(query, update) {
      const doc = store.find((d) => matches(d, query));
      if (doc) applySet(doc, update.$set || {});
      return { matchedCount: doc ? 1 : 0, modifiedCount: doc ? 1 : 0 };
    },
    async countDocuments(query = {}) {
      return store.filter((d) => matches(d, query)).length;
    },
  };
}

function makeLead(overrides = {}, daysAgo = 0) {
  const token = generateUnsubscribeToken();
  const doc = buildLeadDocument(
    { name: 'Ana Teste', email: 'ana@example.com', objetivo: 'enem', utm_source: 'instagram', source: 'gratis' },
    { token, now: new Date(Date.now() - daysAgo * DAY) }
  );
  return { doc: { ...doc, ...overrides }, token };
}

// ── Validação / LGPD ─────────────────────────────────────────────────────────
test('validateLeadInput exige nome, e-mail válido, objetivo e consentimento', () => {
  assert.equal(validateLeadInput({}).ok, false);
  assert.equal(validateLeadInput({ name: 'Ana', email: 'ana@example.com', objetivo: 'enem' }).ok, false, 'sem consentimento');
  assert.equal(validateLeadInput({ name: 'Ana', email: 'invalido', objetivo: 'enem', consent: true }).ok, false);
  assert.equal(validateLeadInput({ name: 'Ana', email: 'ana@example.com', objetivo: 'xyz', consent: true }).ok, false);
  const ok = validateLeadInput({
    name: ' Ana ', email: 'ANA@Example.com', objetivo: 'ENEM', consent: true,
    utm_source: 'instagram', utm_campaign: 'plano',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.email, 'ana@example.com');
  assert.equal(ok.value.objetivo, 'enem');
  assert.equal(ok.value.utm_source, 'instagram');
});

test('documento do lead guarda prova de consentimento e só o hash do token', () => {
  const { doc, token } = makeLead();
  assert.equal(doc.consent_given, true);
  assert.equal(doc.consent_text, CONSENT_TEXT);
  assert.ok(doc.consent_at);
  assert.equal(doc.unsubscribe_token_hash, hashToken(token));
  assert.ok(!JSON.stringify(doc).includes(token), 'token em claro nunca é salvo');
  assert.equal(tokenMatches(token, doc.unsubscribe_token_hash), true);
  assert.equal(tokenMatches('token-errado', doc.unsubscribe_token_hash), false);
  assert.equal(doc.status, 'active');
  assert.equal(doc.sequence.email1_sent_at, null);
});

// ── E-mails ──────────────────────────────────────────────────────────────────
test('templates 1/2/3 têm assunto do kit, PDF/trial e link de descadastro', () => {
  const { doc, token } = makeLead();
  const e1 = buildLeadEmail(1, doc, { baseUrl: 'https://www.ordexestudos.com', token });
  assert.match(e1.subject, /Plano de 7 Dias chegou/);
  assert.match(e1.html, /\/api\/leads\/plano-7-dias\.pdf/);
  assert.match(e1.html, /plano-7-dias\.html/);
  assert.match(e1.html, new RegExp(`/api/leads/unsubscribe\\?token=${token}`));
  assert.match(buildLeadEmail(2, doc, { token }).subject, /esquecer tudo/);
  assert.match(buildLeadEmail(3, doc, { token }).subject, /próxima semana/);
  const xss = buildLeadEmail(1, { ...doc, name: '<script>alert(1)</script>' }, { token });
  assert.ok(!xss.html.includes('<script>alert(1)</script>'), 'nome escapado');
});

test('sendLeadEmail respeita dry-run, descadastro e provedor indisponível', async () => {
  const { doc, token } = makeLead();
  let calls = 0;
  const sendEmail = async () => { calls += 1; return { provider: 'resend', id: 'x' }; };
  process.env.LEAD_EMAIL_DRY_RUN = 'true';
  assert.deepEqual(await sendLeadEmail(1, doc, { sendEmail, token }), { sent: false, reason: 'dry_run' });
  process.env.LEAD_EMAIL_DRY_RUN = 'false';
  process.env.EMAIL_DRY_RUN = 'true';
  assert.equal(isLeadEmailDryRun(), false, 'EMAIL_DRY_RUN dos lembretes não bloqueia leads');
  delete process.env.LEAD_EMAIL_DRY_RUN;
  delete process.env.EMAIL_DRY_RUN;
  assert.equal(calls, 0, 'dry-run não chama o provedor');
  assert.equal((await sendLeadEmail(1, { ...doc, status: 'unsubscribed' }, { sendEmail, token })).reason, 'unsubscribed');
  assert.equal((await sendLeadEmail(1, doc, { sendEmail: async () => ({ skipped: true }), token })).reason, 'not_configured');
  assert.equal((await sendLeadEmail(1, doc, { sendEmail, token })).sent, true);
});

// ── Sequência (cron) ─────────────────────────────────────────────────────────
test('cron envia e-mail 2 no dia 2 e e-mail 3 no dia 4, um por execução', async () => {
  const { doc } = makeLead({}, 5); // 5 dias: 2 e 3 vencidos
  doc.sequence.email1_sent_at = doc.created_at;
  doc.sequence.email1_status = 'sent';
  const leads = memoryLeads([doc]);
  const sent = [];
  const sendEmail = async (to, subject) => { sent.push(subject); return { provider: 'resend' }; };

  let summary = await processLeadSequence({ leads, sendEmail });
  assert.equal(summary.email2_sent, 1);
  assert.equal(summary.email3_sent, 0, 'não dispara 2 e 3 no mesmo dia');
  summary = await processLeadSequence({ leads, sendEmail });
  assert.equal(summary.email3_sent, 1);
  summary = await processLeadSequence({ leads, sendEmail });
  assert.equal(summary.email2_sent + summary.email3_sent, 0, 'não repete');
  assert.equal(sent.length, 2);
  assert.ok(leads._store[0].sequence.email2_sent_at);
  assert.ok(leads._store[0].sequence.email3_sent_at);
});

test('cron não envia antes do prazo nem para descadastrado; falha desfaz claim', async () => {
  const novo = makeLead({ email: 'novo@example.com' }, 1).doc;
  const fora = makeLead({ email: 'fora@example.com', status: 'unsubscribed' }, 10).doc;
  const falha = makeLead({ email: 'falha@example.com' }, 3).doc;
  const leads = memoryLeads([novo, fora, falha]);
  const sendEmail = async () => { throw new Error('resend fora do ar'); };
  const summary = await processLeadSequence({ leads, sendEmail });
  assert.equal(summary.email2_sent, 0);
  assert.equal(summary.errors, 1);
  const stored = leads._store.find((d) => d.email === 'falha@example.com');
  assert.equal(stored.sequence.email2_sent_at, null, 'claim desfeito p/ retry');
  assert.equal(stored.sequence.email2_status, 'error');
  assert.match(stored.last_email_error, /resend fora do ar/);
});

test('métricas contam total/ativos/objetivo/sequência sem expor e-mails', async () => {
  const a = makeLead({ email: 'a@example.com' }, 1).doc;
  a.sequence.email1_sent_at = a.created_at;
  const b = makeLead({ email: 'b@example.com', objetivo: 'oab', status: 'unsubscribed', utm_source: '' }, 40).doc;
  const metrics = await leadMetrics({ leads: memoryLeads([a, b]) });
  assert.equal(metrics.total, 2);
  assert.equal(metrics.active, 1);
  assert.equal(metrics.unsubscribed, 1);
  assert.equal(metrics.last7d, 1);
  assert.equal(metrics.by_objetivo.enem, 1);
  assert.equal(metrics.by_objetivo.oab, 1);
  assert.equal(metrics.sequence_sent.email1, 1);
  assert.ok(!JSON.stringify(metrics).includes('@example.com'));
});

// ── PDF da isca ──────────────────────────────────────────────────────────────
test('PDF gerado é válido (header, xref, título e conteúdo)', () => {
  const pdf = buildPlanoPdf();
  const text = pdf.toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  assert.match(text, /Plano de Estudos de 7 Dias/);
  assert.match(text, /Passo 3/);
  assert.match(text, /ordexestudos\.com/);
  assert.ok(pdf.length > 2000);
});

// ── Rota (stubs: express/database/auth/email — nenhum e-mail real) ──────────
test('rota POST / captura, deduplica, honeypot e unsubscribe funcionam', async () => {
  const handlers = { get: {}, post: {} };
  const fakeRouter = {
    get: (path, ...fns) => { handlers.get[path] = fns; },
    post: (path, ...fns) => { handlers.post[path] = fns; },
  };
  const leads = memoryLeads([]);
  const sentEmails = [];
  const originalLoad = Module._load;
  Module._load = function (request, parent, isMain) {
    if (request === 'express') return { Router: () => fakeRouter };
    if (request.endsWith('/database')) return { getDatabase: () => ({ leads }) };
    if (request.endsWith('/middleware/auth')) {
      return { authenticate: (req, res, next) => next(), isAdminUser: () => true };
    }
    if (request.endsWith('/utils/email')) {
      return { sendEmail: async (to, subject, html) => { sentEmails.push({ to, subject, html }); return { provider: 'resend', id: 'stub' }; } };
    }
    return originalLoad.apply(this, arguments);
  };
  delete require.cache[require.resolve('../src/routes/leads')];
  require('../src/routes/leads');
  Module._load = originalLoad;

  const run = async (method, path, req) => {
    const fns = handlers[method][path];
    const res = {
      statusCode: 200, body: null,
      status(code) { this.statusCode = code; return this; },
      json(payload) { this.body = payload; return this; },
      send(payload) { this.body = payload; return this; },
      setHeader() {},
    };
    let index = 0;
    const next = async () => { const fn = fns[index++]; if (fn) await fn(req, res, next); };
    await next();
    return res;
  };
  const baseReq = (body) => ({ body, query: {}, headers: { 'x-forwarded-for': `10.0.0.${Math.floor(Math.random() * 200) + 1}` }, ip: '10.0.0.1', method: 'POST' });

  // Sem consentimento -> 400, nada salvo, nenhum e-mail
  let res = await run('post', '/', baseReq({ name: 'Ana', email: 'ana@example.com', objetivo: 'enem' }));
  assert.equal(res.statusCode, 400);
  assert.equal(leads._store.length, 0);
  assert.equal(sentEmails.length, 0);

  // Honeypot -> sucesso falso, nada salvo
  res = await run('post', '/', baseReq({ name: 'Bot', email: 'bot@example.com', objetivo: 'enem', consent: true, website: 'http://spam' }));
  assert.equal(res.statusCode, 201);
  assert.equal(leads._store.length, 0);

  // Captura válida -> 201, lead salvo, e-mail 1 "enviado" (stub)
  res = await run('post', '/', baseReq({ name: 'Ana', email: 'ana@example.com', objetivo: 'enem', consent: true, utm_source: 'instagram' }));
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.email_status, 'sent');
  assert.equal(leads._store.length, 1);
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to, 'ana@example.com');
  assert.ok(leads._store[0].sequence.email1_sent_at);

  // Duplicado ativo -> 200 already_subscribed, sem novo e-mail
  res = await run('post', '/', baseReq({ name: 'Ana', email: 'ana@example.com', objetivo: 'enem', consent: true }));
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.already_subscribed, true);
  assert.equal(leads._store.length, 1);
  assert.equal(sentEmails.length, 1);

  // Unsubscribe com token do e-mail -> status unsubscribed
  const token = sentEmails[0].html.match(/unsubscribe\?token=([a-f0-9]+)/)[1];
  res = await run('get', '/unsubscribe', { query: { token }, headers: {}, method: 'GET' });
  assert.equal(res.statusCode, 200);
  assert.equal(leads._store[0].status, 'unsubscribed');

  // Token inválido -> 404
  res = await run('get', '/unsubscribe', { query: { token: 'f'.repeat(64) }, headers: { accept: 'application/json' }, method: 'GET' });
  assert.equal(res.statusCode, 404);

  // Cron sem segredo em produção -> 401
  process.env.NODE_ENV = 'production';
  process.env.CRON_SECRET = 'segredo-de-teste';
  res = await run('post', '/cron/sequence', { body: {}, query: {}, headers: {}, method: 'POST' });
  assert.equal(res.statusCode, 401);
  res = await run('post', '/cron/sequence', { body: {}, query: {}, headers: { authorization: 'Bearer segredo-de-teste' }, method: 'POST' });
  assert.equal(res.statusCode, 200);
  delete process.env.CRON_SECRET;
  delete process.env.NODE_ENV;
});
