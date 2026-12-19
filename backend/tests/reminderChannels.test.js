const test = require('node:test');
const assert = require('node:assert');

// SMS em dry-run por padrão: nada é enviado sem SMS_DRY_RUN=false explícito.
process.env.SMS_ENABLED = 'true';
delete process.env.SMS_DRY_RUN;
const sms = require('../src/utils/sms');

test('SMS dry-run por padrão não envia', async () => {
  const r = await sms.sendSmsReminder({ to: '+55 66 99999-0000', userName: 'Ana Maria', reminderText: 'Revisar biologia' });
  assert.equal(r.sent, false);
  assert.equal(r.reason, 'dry_run');
});

test('SMS texto curto com link', () => {
  const t = sms.buildSmsText({ userName: 'Ana Maria', reminderText: 'Revisar biologia', dueAt: null });
  assert.match(t, /Ordex Estudos/);
  assert.match(t, /ordexestudos\.com/);
  assert.ok(t.length <= 320);
});

test('normalizePhone adiciona 55', () => {
  assert.equal(sms.normalizePhone('66 99999-0000'), '5566999990000');
});

// E-mail em dry-run quando EMAIL_DRY_RUN=true.
process.env.EMAIL_DRY_RUN = 'true';
delete require.cache[require.resolve('../src/utils/email')];
const email = require('../src/utils/email');

test('E-mail dry-run não envia', async () => {
  const r = await email.sendReminderEmail({ name: 'Ana', email: 'ana@exemplo.com' }, { text: 'Revisar', due_at: null });
  assert.equal(r.sent, false);
  assert.equal(r.reason, 'dry_run');
});
