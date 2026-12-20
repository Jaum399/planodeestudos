const test = require('node:test');
const assert = require('node:assert');
const Module = require('module');

// Stub de dependências pesadas: só testamos a regra de acesso.
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'jsonwebtoken') return { verify: () => ({}) };
  if (request.endsWith('/database') || request === '../database') return { getDatabase: () => ({}) };
  return originalLoad.apply(this, arguments);
};
const { getAccessStatus } = require('../src/middleware/auth');
Module._load = originalLoad;

const day = 24 * 60 * 60 * 1000;
const iso = (offsetDays) => new Date(Date.now() + offsetDays * day).toISOString();

test('usuário novo sem teste é elegível e bloqueado', () => {
  const a = getAccessStatus({ email: 'a@a.com', plan: 'free' });
  assert.equal(a.blocked, true);
  assert.equal(a.trialEligible, true);
  assert.equal(a.reason, 'payment_required');
});

test('teste ativo libera acesso premium completo', () => {
  const a = getAccessStatus({ email: 'a@a.com', plan: 'free', trial_started_at: iso(-1), trial_ends_at: iso(6) });
  assert.equal(a.blocked, false);
  assert.equal(a.type, 'trial');
  assert.equal(a.daysLeft, 6);
});

test('teste expirado bloqueia automaticamente sem cobrança', () => {
  const a = getAccessStatus({ email: 'a@a.com', plan: 'free', trial_started_at: iso(-8), trial_ends_at: iso(-1) });
  assert.equal(a.blocked, true);
  assert.equal(a.reason, 'trial_expired');
  assert.equal(a.trialEligible, false);
});

test('premium pagante não é afetado pelo teste', () => {
  const a = getAccessStatus({ email: 'a@a.com', plan: 'premium', subscriptionStatus: 'active', trial_started_at: iso(-8), trial_ends_at: iso(-1) });
  assert.equal(a.blocked, false);
  assert.equal(a.type, 'premium');
});
