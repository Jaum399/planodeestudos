import { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageSquare, RefreshCw } from 'lucide-react';
import api from '../../services/api';

interface Ticket {
  _id: string;
  type: string;
  title: string;
  description: string;
  course_area?: string;
  status: string;
  user_name?: string;
  user_email?: string;
  admin_note?: string;
  created_at?: string;
}

const TYPE_LABEL: Record<string, string> = {
  sugestao: 'Sugestão', problema: 'Problema', duvida: 'Dúvida', elogio: 'Elogio',
};
const STATUS_LABEL: Record<string, string> = {
  novo: 'Novo', em_analise: 'Em análise', planejado: 'Planejado',
  concluido: 'Concluído', recusado: 'Recusado',
};

export default function AdminSuggestions() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [saving, setSaving] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const params: Record<string, string | number> = { limit: 100 };
      if (status) params.status = status;
      if (type) params.type = type;
      const res = await api.get('/support/admin', { params });
      setTickets(Array.isArray(res.data?.tickets) ? res.data.tickets : []);
    } catch (err: any) {
      setError(err?.response?.status === 403
        ? 'Acesso restrito ao administrador.'
        : 'Não foi possível carregar as sugestões. Tente atualizar.');
    } finally { setLoading(false); }
  }, [status, type]);

  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    tickets.forEach((t) => { c[t.status] = (c[t.status] || 0) + 1; });
    return c;
  }, [tickets]);

  async function changeStatus(ticket: Ticket, next: string) {
    setSaving(ticket._id);
    try {
      await api.patch(`/support/admin/${ticket._id}`, { status: next });
      setTickets((prev) => prev.map((t) => (t._id === ticket._id ? { ...t, status: next } : t)));
    } catch { setError('Não foi possível atualizar o status.'); }
    finally { setSaving(''); }
  }

  return (
    <main className="mx-auto w-full max-w-5xl p-4 sm:p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold"><MessageSquare /> Sugestões e suporte</h1>
          <p className="text-sm opacity-70">Mensagens dos usuários. Acesso somente do administrador.</p>
        </div>
        <button onClick={load} disabled={loading} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm disabled:opacity-50">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Atualizar
        </button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2" aria-label="Resumo por status">
        {Object.entries(STATUS_LABEL).map(([key, label]) => (
          <span key={key} className="rounded-full border px-3 py-1 text-sm">{label}: {counts[key] || 0}</span>
        ))}
      </div>

      <div className="mb-6 flex flex-wrap gap-3">
        <label className="text-sm">Status{' '}
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border px-2 py-2">
            <option value="">Todos</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="text-sm">Tipo{' '}
          <select value={type} onChange={(e) => setType(e.target.value)} className="rounded-lg border px-2 py-2">
            <option value="">Todos</option>
            {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>

      {loading && <p role="status">Carregando…</p>}
      {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-700">{error}</p>}
      {!loading && !error && tickets.length === 0 && (
        <p className="rounded-lg border p-4">Nenhuma mensagem encontrada com esses filtros.</p>
      )}

      <ul className="space-y-4">
        {tickets.map((t) => (
          <li key={t._id} className="rounded-xl border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">{t.title}</h2>
                <p className="text-sm opacity-70">
                  {TYPE_LABEL[t.type] || t.type}
                  {t.course_area ? ` · ${t.course_area}` : ''}
                  {t.created_at ? ` · ${new Date(t.created_at).toLocaleString('pt-BR')}` : ''}
                </p>
                {(t.user_name || t.user_email) && (
                  <p className="text-sm opacity-70">{t.user_name}{t.user_email ? ` · ${t.user_email}` : ''}</p>
                )}
              </div>
              <label className="text-sm">Status{' '}
                <select
                  value={t.status}
                  disabled={saving === t._id}
                  onChange={(e) => changeStatus(t, e.target.value)}
                  className="rounded-lg border px-2 py-2"
                  aria-label={`Status de ${t.title}`}
                >
                  {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm">{t.description}</p>
            {t.admin_note && <p className="mt-2 text-sm opacity-70">Nota interna: {t.admin_note}</p>}
          </li>
        ))}
      </ul>
    </main>
  );
}
