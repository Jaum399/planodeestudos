const PRIVILEGED_EMAILS = new Set([
  'jmsfagundes@gmail.com',
  'ttavaresmed@gmail.com',
]);

function parseList(value) {
  return String(value || '').split(',').map((item) => item.trim().toLowerCase()).filter(Boolean);
}

function isPrivilegedUser(user) {
  return PRIVILEGED_EMAILS.has(String(user?.email || '').trim().toLowerCase());
}

// Admin do dono: e-mail configurável (ADMIN_EMAILS), IDs legados
// (ADMIN_USER_IDS) ou e-mails privilegiados já existentes.
function isAdminUser(user, env = process.env) {
  if (!user) return false;
  const email = String(user.email || '').trim().toLowerCase();
  if (email && parseList(env.ADMIN_EMAILS).includes(email)) return true;
  const id = String(user._id || user.id || '');
  if (id && parseList(env.ADMIN_USER_IDS).includes(id.toLowerCase())) return true;
  return isPrivilegedUser(user);
}

module.exports = { isPrivilegedUser, isAdminUser };
