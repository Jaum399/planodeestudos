// SMS de lembretes via Infobip (mesma conta do WhatsApp), com Twilio como fallback legado.
// Variáveis (só nomes): SMS_ENABLED, SMS_DRY_RUN, SMS_FROM (remetente),
// SMS_API_URL/SMS_API_KEY ou reutiliza WHATSAPP_PUBLIC_API_URL/WHATSAPP_PUBLIC_API_KEY.
const DEFAULT_SMS_SENDER = 'Ordex';

function envValue(name, fallback = '') {
  return String(process.env[name] || fallback).trim();
}

function normalizePhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if (digits.length >= 8 && digits.length <= 15) return digits;
  return '';
}

function isSmsEnabled() {
  return envValue('SMS_ENABLED', 'true') !== 'false';
}

// Dry-run por padrão: só envia de verdade com SMS_DRY_RUN=false explícito.
function isSmsDryRun() {
  return envValue('SMS_DRY_RUN') !== 'false';
}

function infobipConfig() {
  const baseUrl = (envValue('SMS_API_URL') || envValue('WHATSAPP_PUBLIC_API_URL')).replace(/\/+$/, '');
  const apiKey = envValue('SMS_API_KEY') || envValue('WHATSAPP_PUBLIC_API_KEY');
  return { baseUrl, apiKey, configured: Boolean(baseUrl && apiKey) };
}

function twilioConfigured() {
  return Boolean(envValue('TWILIO_ACCOUNT_SID') && envValue('TWILIO_AUTH_TOKEN'));
}

function isSmsConfigured() {
  if (!isSmsEnabled()) return false;
  return isSmsDryRun() || infobipConfig().configured || twilioConfigured();
}

function getSmsConfigStatus() {
  return {
    enabled: isSmsEnabled(),
    dryRun: isSmsDryRun(),
    provider: infobipConfig().configured ? 'infobip' : (twilioConfigured() ? 'twilio' : 'infobip'),
    infobipConfigured: infobipConfig().configured,
    twilioConfigured: twilioConfigured(),
    senderConfigured: Boolean(envValue('SMS_FROM') || envValue('SMS_SENDER_ID')),
  };
}

function buildSmsText({ userName, reminderText, dueAt }) {
  const firstName = String(userName || 'Estudante').split(' ')[0];
  const due = dueAt ? new Date(dueAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
  const text = `Ordex Estudos: ola, ${firstName}! Lembrete: ${reminderText || 'seu plano de estudos de hoje esta pronto.'}${due ? ` Prazo: ${due}.` : ''} Acesse ordexestudos.com`;
  return text.slice(0, 320);
}

async function sendViaInfobip(recipient, body) {
  const { baseUrl, apiKey } = infobipConfig();
  const from = envValue('SMS_FROM') || envValue('SMS_SENDER_ID') || DEFAULT_SMS_SENDER;
  const response = await fetch(`${baseUrl}/sms/2/text/advanced`, {
    method: 'POST',
    headers: { Authorization: `App ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ messages: [{ from, destinations: [{ to: recipient }], text: body }] }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return { sent: false, reason: 'provider_error', provider: 'infobip', status: response.status };
  const message = data?.messages?.[0] || {};
  return { sent: true, provider: 'infobip', id: message.messageId || null, status: message.status?.name || null };
}

async function sendViaTwilio(recipient, body) {
  const auth = Buffer.from(`${envValue('TWILIO_ACCOUNT_SID')}:${envValue('TWILIO_AUTH_TOKEN')}`).toString('base64');
  const fromRaw = envValue('SMS_FROM_NUMBER');
  const params = new URLSearchParams({ To: `+${recipient}`, From: fromRaw.startsWith('+') ? fromRaw : `+${normalizePhone(fromRaw)}`, Body: body });
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(envValue('TWILIO_ACCOUNT_SID'))}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return { sent: false, reason: 'provider_error', provider: 'twilio', status: response.status };
  return { sent: true, provider: 'twilio', id: data.sid || null };
}

async function sendSmsReminder({ to, userName, reminderText, dueAt }) {
  const recipient = normalizePhone(to);
  if (!isSmsEnabled()) return { sent: false, reason: 'disabled', provider: 'sms' };
  if (!recipient) return { sent: false, reason: 'invalid_recipient', provider: 'sms' };
  if (isSmsDryRun()) return { sent: false, reason: 'dry_run', provider: 'dry_run' };
  const body = buildSmsText({ userName, reminderText, dueAt });
  if (infobipConfig().configured) return sendViaInfobip(recipient, body);
  if (twilioConfigured()) return sendViaTwilio(recipient, body);
  return { sent: false, reason: 'not_configured', provider: 'infobip' };
}

module.exports = { isSmsConfigured, isSmsDryRun, getSmsConfigStatus, sendSmsReminder, normalizePhone, buildSmsText };
