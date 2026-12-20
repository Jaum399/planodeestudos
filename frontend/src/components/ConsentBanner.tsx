import { useState } from 'react';
import { getAnalyticsConsent, setAnalyticsConsent } from '../utils/analytics';

// Banner simples de consentimento (LGPD) para cookies de medição (Google Analytics).
export default function ConsentBanner() {
  const [visible, setVisible] = useState(() => getAnalyticsConsent() === null);

  if (!visible) return null;

  const choose = (consent: 'granted' | 'denied') => {
    setAnalyticsConsent(consent);
    setVisible(false);
  };

  return (
    <div
      role="region"
      aria-label="Consentimento de cookies"
      className="fixed bottom-0 inset-x-0 z-50 p-3 sm:p-4"
    >
      <div className="mx-auto max-w-3xl rounded-xl border border-white/10 bg-gray-900/95 backdrop-blur px-4 py-3 shadow-2xl flex flex-col sm:flex-row sm:items-center gap-3">
        <p className="text-sm text-gray-300 flex-1">
          Usamos cookies de medição (Google Analytics) para entender como o Ordex é usado e
          melhorar a plataforma. Você pode aceitar ou recusar.
        </p>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => choose('denied')}
            className="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 border border-white/15 hover:bg-white/5"
          >
            Recusar
          </button>
          <button
            type="button"
            onClick={() => choose('granted')}
            className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-primary-600 hover:bg-primary-500"
          >
            Aceitar
          </button>
        </div>
      </div>
    </div>
  );
}
