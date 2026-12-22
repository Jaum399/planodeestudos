import { useMemo, useState, FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BrainCircuit, Check, MailCheck } from 'lucide-react';
import api from '../services/api';
import PublicPreferenceControls from '../components/PublicPreferenceControls';
import { normalizeEmail } from '../utils/formAutomation';
import { trackLeadCapture } from '../utils/analytics';

// Página pública de captura (/gratis) — isca "Plano de Estudos de 7 Dias".
// Copy conforme kit de captação autorizada (21/12/2026): sem prova inventada,
// consentimento LGPD obrigatório e sem promessa de aprovação.

const OBJETIVOS = [
  { value: 'enem', label: 'ENEM / vestibular' },
  { value: 'concurso', label: 'Concurso público' },
  { value: 'oab', label: 'OAB' },
  { value: 'residencia', label: 'Residência médica' },
  { value: 'faculdade', label: 'Faculdade' },
] as const;

type Objetivo = (typeof OBJETIVOS)[number]['value'];

const CONSENT_TEXT =
  'Autorizo o Ordex Estudos a enviar o plano gratuito e e-mails sobre estudos e o teste de 7 dias. Posso cancelar a qualquer momento pelo link no rodapé.';

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;

type UtmParams = Partial<Record<(typeof UTM_KEYS)[number], string>>;

function readUtmParams(searchParams: URLSearchParams): UtmParams {
  const utm: UtmParams = {};
  for (const key of UTM_KEYS) {
    const value = searchParams.get(key)?.trim();
    // Limita o tamanho para não repassar lixo de URL ao backend/analytics.
    if (value) utm[key] = value.slice(0, 120);
  }
  return utm;
}

interface FieldErrors {
  name?: string;
  email?: string;
  objetivo?: string;
  consent?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Gratis() {
  const [searchParams] = useSearchParams();
  // UTMs lidas uma única vez na chegada (a URL pode mudar durante a sessão).
  const utm = useMemo(() => readUtmParams(searchParams), []); // eslint-disable-line react-hooks/exhaustive-deps

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [objetivo, setObjetivo] = useState<Objetivo | ''>('');
  const [consent, setConsent] = useState(false);
  // Honeypot: campo invisível para humanos; bots costumam preenchê-lo.
  // Mesmo nome usado no formulário de suporte (SupportMessageInput.website).
  const [website, setWebsite] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // CTA do obrigado leva ao cadastro (trial de 7 dias) preservando as UTMs,
  // para o page_view/sign_up no GA4 manter a origem da captura.
  const registerUrl = useMemo(() => {
    const params = new URLSearchParams(utm as Record<string, string>);
    const query = params.toString();
    return query ? `/register?${query}` : '/register';
  }, [utm]);

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (name.trim().length < 2) next.name = 'Informe seu nome.';
    if (!EMAIL_RE.test(normalizeEmail(email))) next.email = 'Informe um e-mail válido.';
    if (!objetivo) next.objetivo = 'Selecione seu objetivo.';
    if (!consent) next.consent = 'É preciso autorizar o envio para receber o plano.';
    return next;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const fieldErrors = validate();
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    // Honeypot preenchido = provável bot: finge sucesso sem gravar lead
    // nem disparar evento, para não poluir a lista nem a métrica.
    if (website.trim()) {
      setSubmitted(true);
      return;
    }

    setIsLoading(true);
    try {
      // baseURL do api é "/api" na web → POST /api/leads.
      await api.post('/leads', {
        name: name.trim(),
        email: normalizeEmail(email),
        objetivo,
        consent: true,
        consent_text: CONSENT_TEXT,
        website,
        ...utm,
        referrer: document.referrer ? document.referrer.slice(0, 300) : undefined,
        landing_page: '/gratis',
      });
      // Sem dados pessoais no evento: só objetivo + origem (UTM).
      trackLeadCapture({ objetivo, ...utm });
      setSubmitted(true);
    } catch (err: unknown) {
      const raw = (err as { response?: { data?: { error?: unknown } } })?.response?.data?.error;
      const msg = typeof raw === 'string' ? raw : undefined;
      setSubmitError(msg || 'Não foi possível enviar agora. Confira os dados e tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-app-bg px-4 py-10 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-primary-700/10 rounded-full blur-[100px]" />
      </div>

      <PublicPreferenceControls className="absolute top-4 right-4 z-10" />

      <div className="mx-auto w-full max-w-5xl relative">
        <Link to="/" className="inline-flex items-center gap-2 text-gray-500 hover:text-gray-300 text-sm mb-8 transition-colors">
          <ArrowLeft size={16} /> Voltar ao início
        </Link>

        <div className="flex items-center gap-2.5 mb-10">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-600 to-primary-800 flex items-center justify-center">
            <BrainCircuit size={18} className="text-white" />
          </div>
          <span className="text-white font-bold text-xl public-brand">Ordex Estudos</span>
        </div>

        {submitted ? (
          <div className="card-glass rounded-2xl p-8 card-glow max-w-2xl" role="status">
            <div className="w-12 h-12 rounded-2xl bg-primary-600/20 border border-primary-500/30 flex items-center justify-center mb-5">
              <MailCheck size={24} className="text-primary-400" />
            </div>
            <h1 className="text-3xl font-bold text-white public-heading mb-3">
              Plano a caminho do seu e-mail ✅
            </h1>
            <p className="text-gray-400 leading-relaxed mb-7">
              Enquanto isso: quer o plano montado automaticamente pro seu objetivo, com revisão
              agendada e flashcards por IA?
            </p>
            <Link to={registerUrl} className="btn-primary text-base px-8 py-4">
              Ativar 7 dias grátis, sem cartão <ArrowRight size={18} />
            </Link>
            <p className="text-gray-500 text-xs mt-5">
              Grátis por 7 dias, sem cartão. Depois, R$ 19,90/mês — só se você quiser continuar.
              Se o plano não chegar em alguns minutos, confira a caixa de spam/promoções.
            </p>
          </div>
        ) : (
          <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
            <div>
              <h1 className="text-4xl md:text-5xl font-extrabold text-white public-heading leading-tight mb-4">
                Estudando sem saber o que revisar hoje?
              </h1>
              <p className="text-gray-400 text-lg leading-relaxed mb-7">
                Baixe grátis o <strong className="text-gray-200">Plano de Estudos de 7 Dias</strong> e
                monte sua semana em 15 minutos — mesmo com só 2h/dia.
              </p>
              <ul className="space-y-3 text-gray-300">
                {[
                  'Grade pronta de 7 dias (1h, 2h ou 4h/dia)',
                  'Revisão em 24h/7d/30d para não esquecer',
                  'Checklist diário de 1 página',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-0.5 w-5 h-5 rounded-full bg-primary-600/20 border border-primary-500/30 flex items-center justify-center shrink-0">
                      <Check size={12} className="text-primary-400" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="text-gray-500 text-sm mt-8">
                Criado pela equipe do Ordex Estudos.{' '}
                <Link to={registerUrl} className="text-primary-400 hover:underline">
                  Ou teste a plataforma por 7 dias grátis
                </Link>
                .
              </p>
            </div>

            <div className="card-glass rounded-2xl p-8 card-glow">
              <h2 className="text-2xl font-bold text-white public-heading mb-1">Receba o plano grátis</h2>
              <p className="text-gray-400 text-sm public-subheading mb-7">
                Preencha e enviamos o Plano de Estudos de 7 Dias para o seu e-mail.
              </p>

              {submitError && (
                <div role="alert" aria-live="assertive" className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-red-400 text-sm mb-5">
                  {submitError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate aria-busy={isLoading}>
                <div>
                  <label htmlFor="gratis-name" className="block text-gray-400 text-xs font-medium mb-1.5">Nome</label>
                  <input
                    id="gratis-name"
                    name="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Seu nome"
                    className="input-field"
                    required
                    aria-invalid={!!errors.name}
                    aria-describedby={errors.name ? 'gratis-name-error' : undefined}
                    autoComplete="name"
                  />
                  {errors.name && <p id="gratis-name-error" className="text-red-400 text-xs mt-1.5">{errors.name}</p>}
                </div>

                <div>
                  <label htmlFor="gratis-email" className="block text-gray-400 text-xs font-medium mb-1.5">E-mail</label>
                  <input
                    id="gratis-email"
                    name="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={(e) => setEmail(normalizeEmail(e.target.value))}
                    placeholder="seu@email.com"
                    className="input-field"
                    required
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? 'gratis-email-error' : undefined}
                    autoComplete="email"
                  />
                  {errors.email && <p id="gratis-email-error" className="text-red-400 text-xs mt-1.5">{errors.email}</p>}
                </div>

                <div>
                  <label htmlFor="gratis-objetivo" className="block text-gray-400 text-xs font-medium mb-1.5">Seu objetivo</label>
                  <select
                    id="gratis-objetivo"
                    name="objetivo"
                    value={objetivo}
                    onChange={(e) => setObjetivo(e.target.value as Objetivo | '')}
                    className="input-field"
                    required
                    aria-invalid={!!errors.objetivo}
                    aria-describedby={errors.objetivo ? 'gratis-objetivo-error' : undefined}
                  >
                    <option value="" className="bg-app-card">Selecione seu objetivo...</option>
                    {OBJETIVOS.map((o) => (
                      <option key={o.value} value={o.value} className="bg-app-card">{o.label}</option>
                    ))}
                  </select>
                  {errors.objetivo && <p id="gratis-objetivo-error" className="text-red-400 text-xs mt-1.5">{errors.objetivo}</p>}
                </div>

                {/* Honeypot anti-bot: fora da tela, fora da ordem de tabulação e
                    escondido de leitores de tela. Humanos nunca preenchem. */}
                <div aria-hidden="true" className="absolute -left-[9999px] top-auto w-px h-px overflow-hidden">
                  <label htmlFor="gratis-website">Não preencha este campo</label>
                  <input
                    id="gratis-website"
                    name="website"
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </div>

                <div>
                  <label htmlFor="gratis-consent" className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      id="gratis-consent"
                      name="consent"
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      required
                      aria-invalid={!!errors.consent}
                      aria-describedby={errors.consent ? 'gratis-consent-error' : undefined}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-app-border bg-app-card accent-primary-600"
                    />
                    <span className="text-gray-400 text-xs leading-relaxed">{CONSENT_TEXT}</span>
                  </label>
                  {errors.consent && <p id="gratis-consent-error" className="text-red-400 text-xs mt-1.5">{errors.consent}</p>}
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-primary w-full justify-center py-3.5 text-sm mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      Enviando...
                    </>
                  ) : (
                    'Quero o plano grátis'
                  )}
                </button>
                <p className="text-center text-gray-500 text-xs">
                  Grátis. Sem cartão. Você recebe o plano no e-mail e pode sair da lista quando quiser.
                </p>
              </form>

              <p className="text-center text-gray-500 text-xs mt-5">
                Veja nossa{' '}
                <Link to="/privacidade" className="text-primary-400 hover:underline">Política de Privacidade</Link>
                {' '}e os{' '}
                <Link to="/termos" className="text-primary-400 hover:underline">Termos de Uso</Link>.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
