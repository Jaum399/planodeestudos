import { useCallback, useEffect, useState } from 'react';
import { Users, Crown, Sparkles, Clock, UserPlus, RefreshCw } from 'lucide-react';
import api from '../../services/api';

interface UserStats {
  total: number;
  premiumActive: number;
  trialActive: number;
  trialExpired: number;
  signups7d: number;
  signups30d: number;
  byArea: { area: string; count: number }[];
  generatedAt: string;
}

export default function AdminStats() {
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/user-stats');
      setStats(res.data);
    } catch (err: any) {
      setError(
        err?.response?.status === 403
          ? 'Acesso restrito ao administrador.'
          : 'Não foi possível carregar as estatísticas. Tente atualizar.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const cards = stats ? [
    { label: 'Usuários cadastrados', value: stats.total, icon: Users, hint: 'Total de contas no app' },
    { label: 'Premium pagantes ativos', value: stats.premiumActive, icon: Crown, hint: 'Assinatura ativa de R$ 19,90/mês' },
    { label: 'Em teste grátis', value: stats.trialActive, icon: Sparkles, hint: 'Dentro dos 7 dias grátis' },
    { label: 'Teste expirado', value: stats.trialExpired, icon: Clock, hint: 'Teste acabou e não assinou ainda' },
    { label: 'Cadastros em 7 dias', value: stats.signups7d, icon: UserPlus, hint: 'Contas novas na última semana' },
    { label: 'Cadastros em 30 dias', value: stats.signups30d, icon: UserPlus, hint: 'Contas novas no último mês' },
  ] : [];

  return (
    <main className="mx-auto w-full max-w-5xl p-4 sm:p-6">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Estatísticas de usuários</h1>
          <p className="text-sm opacity-70">Somente números agregados, sem dados pessoais.</p>
        </div>
        <button onClick={load} disabled={loading} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm disabled:opacity-50">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Atualizar
        </button>
      </div>

      {loading && !stats && <p role="status">Carregando…</p>}
      {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-700">{error}</p>}

      {stats && (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Resumo de usuários">
            {cards.map(({ label, value, icon: Icon, hint }) => (
              <article key={label} className="rounded-2xl border p-5 shadow-sm">
                <Icon size={22} aria-hidden />
                <p className="mt-3 text-3xl font-bold">{value.toLocaleString('pt-BR')}</p>
                <h2 className="font-medium">{label}</h2>
                <p className="text-sm opacity-70">{hint}</p>
              </article>
            ))}
          </section>

          <section className="mt-8 rounded-2xl border p-5" aria-label="Usuários por área ou curso">
            <h2 className="mb-4 text-lg font-semibold">Por área / curso</h2>
            {stats.byArea.length === 0 ? <p>Nenhum usuário ainda.</p> : (
              <ul className="space-y-2">
                {stats.byArea.map(({ area, count }) => (
                  <li key={area} className="flex items-center justify-between gap-3">
                    <span>{area}</span>
                    <strong>{count.toLocaleString('pt-BR')}</strong>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p className="mt-4 text-xs opacity-60">
            Atualizado em {new Date(stats.generatedAt).toLocaleString('pt-BR')}
          </p>
        </>
      )}
    </main>
  );
}
