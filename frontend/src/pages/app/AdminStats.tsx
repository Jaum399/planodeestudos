import { useCallback, useEffect, useState } from 'react';
import { Users, Crown, Sparkles, Clock, UserPlus, RefreshCw } from 'lucide-react';
import api from '../../services/api';

interface AdminUser { name: string; email: string; area: string; status: string; createdAt: string | null; }
interface UsersPage { users: AdminUser[]; total: number; page: number; limit: number; totalPages: number; }
const STATUS_LABEL: Record<string,string> = { premium:'Premium', trial_active:'Teste grátis ativo', trial_expired:'Teste expirado', free:'Grátis' };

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
  const [usersPage, setUsersPage] = useState<UsersPage | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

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

  const loadUsers = useCallback(async () => {
    try {
      const res = await api.get('/admin/users', { params: { q: search, page, limit: 20 } });
      setUsersPage(res.data);
    } catch { /* erro principal já exibido pelos cartões */ }
  }, [search, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setTimeout(loadUsers, 300); return () => clearTimeout(t); }, [loadUsers]);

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
          <p className="text-sm opacity-70">Resumo e lista de usuários cadastrados. Acesso somente do administrador.</p>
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
          <section className="mt-8 rounded-2xl border p-5" aria-label="Usuários cadastrados">
            <h2 className="mb-4 text-lg font-semibold">Usuários cadastrados{usersPage ? ` (${usersPage.total.toLocaleString('pt-BR')})` : ''}</h2>
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Buscar por nome ou e-mail" aria-label="Buscar por nome ou e-mail" className="mb-4 w-full rounded-lg border px-3 py-2 text-sm" />
            {!usersPage || usersPage.users.length === 0 ? <p>Nenhum usuário encontrado.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead><tr className="border-b"><th className="py-2 pr-3">Nome</th><th className="py-2 pr-3">E-mail</th><th className="py-2 pr-3">Área / curso</th><th className="py-2 pr-3">Status</th><th className="py-2">Cadastro</th></tr></thead>
                  <tbody>
                    {usersPage.users.map((u) => (
                      <tr key={u.email} className="border-b last:border-0">
                        <td className="py-2 pr-3 font-medium">{u.name}</td>
                        <td className="py-2 pr-3 break-all">{u.email}</td>
                        <td className="py-2 pr-3">{u.area}</td>
                        <td className="py-2 pr-3">{STATUS_LABEL[u.status] || u.status}</td>
                        <td className="py-2">{u.createdAt ? new Date(u.createdAt).toLocaleDateString('pt-BR') : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {usersPage && usersPage.totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between text-sm">
                <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border px-3 py-2 disabled:opacity-50">Anterior</button>
                <span>Página {usersPage.page} de {usersPage.totalPages}</span>
                <button disabled={page >= usersPage.totalPages} onClick={() => setPage(page + 1)} className="rounded-lg border px-3 py-2 disabled:opacity-50">Próxima</button>
              </div>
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
