const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('crypto');
const crypto = require('crypto');
const { getDatabase } = require('../database');
const { authenticate, getAccessStatus, withUserPrivileges, isPrivilegedUser } = require('../middleware/auth');
const { sendWelcomeEmail, sendPasswordResetEmail } = require('../utils/email');
const { normalizeWhatsapp } = require('../utils/whatsapp');

const router = express.Router();

function resolveFrontendUrlFromRequest(req) {
  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.get('host') || '';
  const origin = host ? `${protocol}://${host}` : '';
  return origin || undefined;
}

function sanitizeUser(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const { password: _p, __v, ...safe } = obj;
  const privilegedUser = withUserPrivileges(safe);
  return {
    ...privilegedUser,
    id: privilegedUser._id,
    access: getAccessStatus(privilegedUser),
  };
}

function normalizeCpf(value) {
  return String(value || '').replace(/\D/g, '');
}

function isValidCpf(cpf) {
  const value = normalizeCpf(cpf);
  if (!value || value.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(value)) return false;

  const calcDigit = (base, factor) => {
    let total = 0;
    for (let i = 0; i < base.length; i += 1) total += Number(base[i]) * (factor - i);
    const mod = (total * 10) % 11;
    return mod === 10 ? 0 : mod;
  };

  const d1 = calcDigit(value.slice(0, 9), 10);
  const d2 = calcDigit(value.slice(0, 10), 11);
  return d1 === Number(value[9]) && d2 === Number(value[10]);
}

function isValidCnpj(value) {
  const cnpj = String(value || '').replace(/\D/g, '');
  if (cnpj.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(cnpj)) return false;

  const calc = (base, factors) => {
    let total = 0;
    for (let i = 0; i < factors.length; i += 1) {
      total += Number(base[i]) * factors[i];
    }
    const remainder = total % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };

  const d1 = calc(cnpj.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calc(cnpj.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d1 === Number(cnpj[12]) && d2 === Number(cnpj[13]);
}

function isValidBillingDocument(value) {
  const normalized = String(value || '').replace(/\D/g, '');
  if (normalized.length === 11) return isValidCpf(normalized);
  if (normalized.length === 14) return isValidCnpj(normalized);
  return false;
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, area, whatsapp, billingDocument } = req.body || {};

    if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string' || !name.trim() || !email.trim() || !password) {
      return res.status(400).json({ error: 'Nome, email e senha são obrigatórios' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres' });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Email inválido' });
    }
    const normalizedWhatsapp = normalizeWhatsapp(whatsapp);
    if (whatsapp && !normalizedWhatsapp) {
      return res.status(400).json({ error: 'WhatsApp inválido. Use formato internacional com código do país (ex: +34641296849).' });
    }
    // CPF é opcional no cadastro; só é pedido depois, se necessário para pagamento.
    const normalizedCpf = billingDocument ? normalizeCpf(billingDocument) : '';
    if (normalizedCpf && !isValidCpf(normalizedCpf)) {
      return res.status(400).json({ error: 'CPF inválido' });
    }

    const { users } = getDatabase();
    const existing = await users.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ error: 'Este e-mail já está cadastrado.' });
    }
    if (normalizedCpf) {
      const existingCpf = await users.findOne({ billingDocument: normalizedCpf });
      if (existingCpf) {
        return res.status(409).json({ error: 'Este CPF já está cadastrado.' });
      }
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const now = new Date().toISOString();
    const normalizedEmail = email.toLowerCase().trim();
    const privilegedSeed = isPrivilegedUser({ email: normalizedEmail });
    const newUser = new users({
      _id: randomUUID(),
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      whatsapp: normalizedWhatsapp,
      billingDocument: normalizedCpf,
      plan: privilegedSeed ? 'premium' : 'free',
      area: area || '',
      goal: '',
      weekly_goal_hours: 20,
      subscriptionStatus: privilegedSeed ? 'active' : null,
      created_at: now,
      updated_at: now,
    });
    await newUser.save();

    const token = jwt.sign(
      { userId: newUser._id },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
    // Envio de email de boas-vindas (fire-and-forget — não bloqueia o registro)
    sendWelcomeEmail(newUser).catch(err => console.warn('[Email] Boas-vindas falhou:', err.message));
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Erro ao criar conta' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      return res.status(400).json({ error: 'Email e senha são obrigatórios' });
    }

    const { users } = getDatabase();
    const user = await users.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ error: 'Email ou senha incorretos' });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Email ou senha incorretos' });
    }

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Erro ao fazer login' });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  const access = getAccessStatus(req.user);
  res.json({ user: { ...req.user, access } });
});

// POST /api/auth/trial/start — ativa teste grátis de 7 dias (uma vez por conta)
router.post('/trial/start', authenticate, async (req, res) => {
  try {
    const { users } = getDatabase();
    const current = await users.findOne({ _id: req.user.id });
    if (!current) return res.status(404).json({ error: 'Usuário não encontrado' });
    const doc = current.toObject ? current.toObject() : { ...current };

    const isPremiumActive =
      isPrivilegedUser(doc) ||
      ((doc.plan === 'mensal' || doc.plan === 'premium' || doc.plan === 'premium_medhub') &&
        doc.subscriptionStatus === 'active');
    if (isPremiumActive) {
      return res.status(409).json({ error: 'Você já tem acesso premium ativo.', code: 'already_premium' });
    }
    if (doc.trial_started_at || doc.trial_ends_at) {
      return res.status(409).json({ error: 'O teste grátis de 7 dias já foi usado nesta conta.', code: 'trial_already_used' });
    }

    const now = new Date();
    const ends = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    // Claim atômico: só grava se o teste ainda não foi iniciado.
    const updated = await users.findOneAndUpdate(
      { _id: req.user.id, $or: [{ trial_started_at: null }, { trial_started_at: { $exists: false } }] },
      { $set: { trial_started_at: now.toISOString(), trial_ends_at: ends.toISOString(), updated_at: now.toISOString() } },
      { new: true }
    );
    if (!updated) {
      return res.status(409).json({ error: 'O teste grátis de 7 dias já foi usado nesta conta.', code: 'trial_already_used' });
    }
    return res.json({ user: sanitizeUser(updated), message: 'Teste grátis de 7 dias ativado.' });
  } catch (err) {
    console.error('Start trial error:', err);
    return res.status(500).json({ error: 'Erro ao ativar teste grátis' });
  }
});

// PUT /api/auth/me
router.put('/me', authenticate, async (req, res) => {
  try {
    const { name, area, goal, weekly_goal_hours, billingDocument, whatsapp, whatsapp_reminders_opt_in, sms_reminders_opt_in, email_reminders_opt_in } = req.body;
    const normalizedWhatsapp = normalizeWhatsapp(whatsapp);
    const normalizedBillingDocument = billingDocument !== undefined ? String(billingDocument).replace(/\D/g, '') : undefined;
    if (whatsapp !== undefined && whatsapp !== '' && !normalizedWhatsapp) {
      return res.status(400).json({ error: 'WhatsApp inválido. Use formato internacional com código do país (ex: +34641296849).' });
    }
    const effectiveWhatsapp = whatsapp !== undefined ? normalizedWhatsapp : req.user.whatsapp;
    if (whatsapp_reminders_opt_in === true && !effectiveWhatsapp) {
      return res.status(400).json({ error: 'Informe um WhatsApp válido para ativar os lembretes.' });
    }
    if (sms_reminders_opt_in === true && !effectiveWhatsapp) {
      return res.status(400).json({ error: 'Informe um celular válido para ativar os lembretes por SMS.' });
    }
    if (billingDocument !== undefined && normalizedBillingDocument && !isValidBillingDocument(normalizedBillingDocument)) {
      return res.status(400).json({ error: 'CPF/CNPJ inválido. Confira os dígitos informados.' });
    }
    const { users } = getDatabase();
    const updated = await users.findOneAndUpdate(
      { _id: req.user.id },
      { $set: {
        name: name || req.user.name,
        area: area !== undefined ? area : req.user.area,
        goal: goal !== undefined ? goal : req.user.goal,
        weekly_goal_hours: weekly_goal_hours || req.user.weekly_goal_hours,
        billingDocument: billingDocument !== undefined ? normalizedBillingDocument : req.user.billingDocument,
        whatsapp: effectiveWhatsapp,
        whatsapp_reminders_opt_in: whatsapp_reminders_opt_in !== undefined ? whatsapp_reminders_opt_in === true : req.user.whatsapp_reminders_opt_in === true,
        whatsapp_opt_in_at: whatsapp_reminders_opt_in === true ? new Date().toISOString() : (whatsapp_reminders_opt_in === false ? null : req.user.whatsapp_opt_in_at || null),
        sms_reminders_opt_in: sms_reminders_opt_in !== undefined ? sms_reminders_opt_in === true : req.user.sms_reminders_opt_in === true,
        sms_opt_in_at: sms_reminders_opt_in === true ? new Date().toISOString() : (sms_reminders_opt_in === false ? null : req.user.sms_opt_in_at || null),
        email_reminders_opt_in: email_reminders_opt_in !== undefined ? email_reminders_opt_in === true : req.user.email_reminders_opt_in !== false,
        updated_at: new Date().toISOString(),
      }},
      { new: true }
    );
    res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ error: 'Erro ao atualizar perfil' });
  }
});

// PUT /api/auth/password
router.put('/password', authenticate, async (req, res) => {
  try {
    const { current_password, new_password } = req.body;
    if (!current_password || !new_password) {
      return res.status(400).json({ error: 'Senha atual e nova senha são obrigatórias' });
    }
    if (new_password.length < 6) {
      return res.status(400).json({ error: 'A nova senha deve ter pelo menos 6 caracteres' });
    }

    const { users } = getDatabase();
    const user = await users.findOne({ _id: req.user.id });
    const isValid = await bcrypt.compare(current_password, user.password);
    if (!isValid) {
      return res.status(401).json({ error: 'Senha atual incorreta' });
    }

    const hashedPassword = await bcrypt.hash(new_password, 12);
    await users.findOneAndUpdate(
      { _id: req.user.id },
      { $set: { password: hashedPassword, updated_at: new Date().toISOString() } }
    );
    res.json({ message: 'Senha alterada com sucesso' });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Erro ao alterar senha' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body || {};
    if (typeof email !== 'string' || !email) return res.status(400).json({ error: 'Email é obrigatório' });

    const { users } = getDatabase();
    const user = await users.findOne({ email: email.toLowerCase().trim() });

    // Sempre retorna sucesso para não revelar se email existe (prevenção de enumeração)
    if (!user) return res.json({ message: 'Se este email estiver cadastrado, você receberá um link de recuperação em breve.' });

    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hora

    await users.findOneAndUpdate(
      { _id: user._id },
      { $set: { reset_token: tokenHash, reset_token_expires: expires, updated_at: new Date().toISOString() } }
    );

    const frontendUrl = resolveFrontendUrlFromRequest(req);
    try {
      await sendPasswordResetEmail(user, token, { frontendUrl });
    } catch (emailError) {
      console.warn('[Email] Reset falhou:', emailError?.message || emailError);
    }

    res.json({ message: 'Se este email estiver cadastrado, você receberá um link de recuperação em breve.' });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Erro ao processar solicitação' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  try {
    const { token, new_password } = req.body || {};
    if (typeof token !== 'string' || typeof new_password !== 'string' || !token || !new_password) {
      return res.status(400).json({ error: 'Token e nova senha são obrigatórios' });
    }
    if (new_password.length < 6) {
      return res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres' });
    }
    if (!/^[a-f0-9]{64}$/.test(token)) {
      return res.status(400).json({ error: 'Token inválido' });
    }

    const { users } = getDatabase();
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await users.findOne({ reset_token: tokenHash });

    if (!user || !user.reset_token_expires || new Date() > new Date(user.reset_token_expires)) {
      return res.status(400).json({ error: 'Token inválido ou expirado. Solicite um novo link.' });
    }

    const hashedPassword = await bcrypt.hash(new_password, 12);
    await users.findOneAndUpdate(
      { _id: user._id },
      { $set: { password: hashedPassword, reset_token: null, reset_token_expires: null, updated_at: new Date().toISOString() } }
    );

    res.json({ message: 'Senha alterada com sucesso! Faça login com a nova senha.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Erro ao redefinir senha' });
  }
});

module.exports = router;
