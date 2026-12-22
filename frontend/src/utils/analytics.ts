// Google Analytics 4 (gtag.js) — ID público de medição, sem segredo.
// Pode ser sobrescrito pela variável pública VITE_GA_MEASUREMENT_ID na Vercel.
const GA_MEASUREMENT_ID =
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_GA_MEASUREMENT_ID || 'G-YEH2THZDGG';

const CONSENT_KEY = 'ordex.analytics.consent';
const PURCHASE_SENT_KEY = 'ordex.ga.purchase_sent';

type Consent = 'granted' | 'denied' | null;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let initialized = false;

export function getAnalyticsConsent(): Consent {
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

export function setAnalyticsConsent(consent: 'granted' | 'denied') {
  try {
    localStorage.setItem(CONSENT_KEY, consent);
  } catch {
    // armazenamento indisponível: segue sem persistir
  }
  if (consent === 'granted') {
    initAnalytics();
    trackPageView(window.location.pathname + window.location.search);
  }
}

// Só carrega o gtag.js depois do consentimento (LGPD).
export function initAnalytics() {
  if (initialized || typeof window === 'undefined') return;
  if (getAnalyticsConsent() !== 'granted') return;
  initialized = true;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer!.push(args);
  };
  window.gtag('js', new Date());
  // page_view é enviado manualmente a cada navegação da SPA
  window.gtag('config', GA_MEASUREMENT_ID, { send_page_view: false });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  document.head.appendChild(script);
}

function sendEvent(name: string, params: Record<string, unknown> = {}) {
  if (getAnalyticsConsent() !== 'granted') return;
  initAnalytics();
  window.gtag?.('event', name, params);
}

export function trackPageView(path: string) {
  sendEvent('page_view', {
    page_path: path,
    page_location: window.location.origin + path,
    page_title: document.title,
  });
}

export interface LeadCaptureParams {
  objetivo: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
}

export function trackLeadCapture(params: LeadCaptureParams) {
  // Sem dados pessoais (nada de nome/e-mail): só objetivo e origem da captura,
  // para medir visita → lead → trial. Respeita o consentimento via sendEvent.
  const { objetivo, ...utm } = params;
  sendEvent('lead_capture', {
    method: 'gratis_form',
    objetivo,
    ...Object.fromEntries(Object.entries(utm).filter(([, value]) => Boolean(value))),
  });
}

export function trackSignUp() {
  // Sem dados pessoais: só o método de cadastro.
  sendEvent('sign_up', { method: 'email' });
}

export function trackPurchase() {
  // Evita duplicar a conversão ao recarregar a tela de sucesso na mesma sessão.
  try {
    if (sessionStorage.getItem(PURCHASE_SENT_KEY)) return;
    sessionStorage.setItem(PURCHASE_SENT_KEY, '1');
  } catch {
    // segue e envia mesmo assim
  }
  sendEvent('purchase', {
    currency: 'BRL',
    value: 19.9,
    items: [{ item_id: 'ordex_premium_mensal', item_name: 'Ordex Premium Mensal', price: 19.9, quantity: 1 }],
  });
}
