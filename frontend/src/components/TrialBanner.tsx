import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Sparkles } from 'lucide-react';
import { authApi } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

/**
 * Banner do teste grátis de 7 dias:
 * - elegível: botão "Testar 7 dias grátis" (sem cartão, sem cobrança automática)
 * - em teste: dias restantes + CTA para assinar
 * - expirado/usado ou premium: não renderiza (a tela de bloqueio cuida disso)
 */
export default function TrialBanner() {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const access = user?.access;
  if (!user || !access) return null;
  const inTrial = access.type === 'trial' && !access.blocked;
  const eligible = Boolean(access.trialEligible);
  if (!inTrial && !eligible) return null;

  async function handleStartTrial() {
    setLoading(true);
    setError('');
    try {
      const res = await authApi.startTrial();
      if (res.data?.user) updateUser(res.data.user);
      navigate('/app/dashboard');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Erro ao ativar o teste grátis. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 text-left">
      <div className="flex items-start gap-3">
        <Sparkles size={22} className="text-emerald-400 shrink-0 mt-0.5" />
        <div className="flex-1">
          {inTrial ? (
            <>
              <p className="text-white font-bold">
                Teste grátis ativo — {access.daysLeft} {access.daysLeft === 1 ? 'dia restante' : 'dias restantes'}
              </p>
              <p className="text-gray-300 text-sm mt-1">
                Ao final dos 7 dias o acesso é bloqueado automaticamente, sem cobrança.
                Assine por R$19,90/mês para continuar sem interrupção.
              </p>
              <button
                onClick={() => navigate('/app/upgrade')}
                className="mt-3 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors"
              >
                Assinar — R$19,90/mês
              </button>
            </>
          ) : (
            <>
              <p className="text-white font-bold">Testar 7 dias grátis</p>
              <p className="text-gray-300 text-sm mt-1">
                Acesso premium completo por 7 dias, sem cartão e sem cobrança automática.
                Ao final, o acesso é bloqueado até você assinar por R$19,90/mês.
              </p>
              <button
                onClick={handleStartTrial}
                disabled={loading}
                className="mt-3 flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors disabled:opacity-50"
              >
                {loading && <Loader2 size={16} className="animate-spin" />}
                Testar 7 dias grátis
              </button>
              {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
