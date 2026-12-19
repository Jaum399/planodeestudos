# Lembretes automáticos no WhatsApp — configuração

## Como funciona
- Só recebe quem ativar **Configurações → "Quero receber lembretes de estudo no WhatsApp"** e tiver número válido salvo.
- Máximo de 2 lembretes/dia por aluno (`WHATSAPP_MAX_PER_DAY`), nunca entre 22h e 7h
  (`WHATSAPP_QUIET_START_HOUR`/`WHATSAPP_QUIET_END_HOUR`, fuso `WHATSAPP_TIMEZONE`, padrão America/Sao_Paulo).
- Fila com retry, registro de tentativas e sem duplicar o mesmo lembrete. E-mail continua como canal paralelo/fallback.
- Cron Vercel: digest diário 12h UTC (9h São Paulo / 8h Cuiabá) e processamento 13h UTC.
  Para lembretes ao longo do dia, o workflow do GitHub Actions chama `/api/notifications/auto-alerts/process`.
- Verificar configuração (sem expor segredos): `GET /api/notifications/whatsapp-status`
  com header `x-cron-secret` = valor de `NOTIFICATION_CRON_SECRET`. Retorna só booleanos e `ready`.

## Opção A — Infobip (já prevista no código)
Na Vercel (Production), preencher somente os nomes abaixo com os valores da sua conta Infobip:
- `WHATSAPP_PUBLIC_ENABLED=true`
- `WHATSAPP_PUBLIC_PROVIDER=infobip`
- `WHATSAPP_PUBLIC_API_URL` (subdomínio da sua conta)
- `WHATSAPP_PUBLIC_API_KEY`
- `WHATSAPP_SENDER_NUMBER` (número remetente aprovado, só dígitos com código do país)
Requisitos do provedor: número WhatsApp Business aprovado e, para iniciar conversa fora da janela de 24h,
template de mensagem aprovado. Sem template aprovado, a Meta/provedor pode rejeitar lembretes.

## Opção B — API oficial da Meta (WhatsApp Cloud API)
Criar app no Meta for Developers, número WhatsApp Business e template aprovado. Na Vercel:
- `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_API_VERSION` (ex.: v20.0)

## Opção C — Baileys (não oficial, risco de banimento)
Microserviço em `whatsapp-service/` rodando fora da Vercel (Railway/Render/VPS), conectado por QR code.
Na Vercel: `WHATSAPP_BAILEYS_URL` (URL pública do serviço) e `WHATSAPP_BAILEYS_SECRET` (mesmo segredo do serviço).
Atenção: Baileys não é a API oficial; o número pode ser banido. Use número dedicado, nunca o pessoal/principal.

## Testar sem enviar para alunos
- `WHATSAPP_DRY_RUN=true` na Vercel: nada é enviado; a fila marca o canal como ignorado (dry_run).
- Desligar tudo: `WHATSAPP_PUBLIC_ENABLED=false`, remover `WHATSAPP_BAILEYS_URL` e tokens Meta.
  O sistema continua funcionando e usa e-mail.

## Lembretes por SMS e e-mail
- **Configurações do aluno** (mesma tela do WhatsApp): três caixas independentes —
  WhatsApp (opt-in), SMS (opt-in, usa o celular salvo) e e-mail (ativado por padrão,
  pode desativar). Todos respeitam máximo de 2/dia por canal e horário silencioso 22h–7h.
- **SMS via Infobip** (mesma conta do WhatsApp): reutiliza `WHATSAPP_PUBLIC_API_URL`/
  `WHATSAPP_PUBLIC_API_KEY` (ou `SMS_API_URL`/`SMS_API_KEY`). Variáveis não-secretas:
  `SMS_ENABLED=true`, `SMS_FROM=Ordex` (remetente configurável) e `SMS_DRY_RUN=true`.
  O SMS só envia de verdade com `SMS_DRY_RUN=false` explícito **e saldo na Infobip**.
- **E-mail**: canal próprio via Resend (`RESEND_API_KEY`/`RESEND_FROM`) ou SMTP
  (`EMAIL_USER`/`EMAIL_PASS`), assunto "Seu lembrete de estudo — Ordex Estudos",
  com link para a plataforma e instrução para desativar em Configurações.
  `EMAIL_DRY_RUN=true` coloca o e-mail em modo teste (nada é enviado).
- Status dos três canais (só booleanos): `GET /api/notifications/whatsapp-status`
  com `x-cron-secret` — inclui `sms` e `email`.
