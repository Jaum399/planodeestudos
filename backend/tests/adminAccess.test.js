const test = require('node:test');
const assert = require('node:assert');
const { isAdminUser } = require('../src/services/adminAccess');

test('admin por ADMIN_EMAILS, sem diferenciar maiúsculas', () => {
  assert.equal(isAdminUser({ email: 'JMSFagundes@gmail.com' }, { ADMIN_EMAILS: 'jmsfagundes@gmail.com' }), true);
});
test('usuário comum é negado', () => {
  assert.equal(isAdminUser({ email: 'aluno@example.com', _id: '123' }, { ADMIN_EMAILS: 'jmsfagundes@gmail.com', ADMIN_USER_IDS: '999' }), false);
});
test('sem usuário é negado', () => {
  assert.equal(isAdminUser(null, { ADMIN_EMAILS: 'jmsfagundes@gmail.com' }), false);
});
