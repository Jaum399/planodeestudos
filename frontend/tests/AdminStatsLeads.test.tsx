import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../src/services/api';
import AdminStats from '../src/pages/app/AdminStats';

vi.mock('../src/services/api', () => ({ default: { get: vi.fn() } }));

const mockedGet = vi.mocked(api.get);

const userStats = {
  total: 0, premiumActive: 0, trialActive: 0, trialExpired: 0,
  signups7d: 0, signups30d: 0, byArea: [], generatedAt: '2026-12-24T13:00:00.000Z',
};

function mockApi(leads: unknown) {
  mockedGet.mockImplementation((url: string) => {
    if (url === '/leads/admin/metrics') return Promise.resolve({ data: leads });
    if (url === '/admin/users') {
      return Promise.resolve({ data: { users: [], total: 0, page: 1, limit: 20, totalPages: 0 } });
    }
    return Promise.resolve({ data: userStats });
  });
}

describe('AdminStats — leads /gratis', () => {
  beforeEach(() => mockedGet.mockReset());

  it('mostra contagens, objetivo, origem e sequência sem expor e-mails', async () => {
    mockApi({
      total: 3, active: 2, unsubscribed: 1, last7d: 2, last30d: 3,
      sequence_sent: { email1: 3, email2: 1, email3: 0 },
      by_objetivo: { enem: 2, concurso: 0, oab: 1, residencia: 0, faculdade: 0, outro: 0 },
      by_utm_source_recent1000: { instagram: 2, '(direto)': 1 },
      generated_at: '2026-12-24T13:00:00.000Z',
    });
    const { container } = render(<AdminStats />);

    expect(await screen.findByText('Leads — página /gratis')).toBeTruthy();
    expect(screen.getByText('Leads capturados')).toBeTruthy();
    expect(screen.getByText('Leads ativos')).toBeTruthy();
    expect(screen.getByText('Descadastrados')).toBeTruthy();
    expect(screen.getByText(/E-mail 2 \(dia 2\): 1/)).toBeTruthy();
    expect(screen.getByText('ENEM')).toBeTruthy();
    expect(screen.getByText('instagram')).toBeTruthy();
    expect(mockedGet).toHaveBeenCalledWith('/leads/admin/metrics');
    expect(container.textContent).not.toContain('@');
  });

  it('zero leads mostra o estado vazio em vez de esconder a seção', async () => {
    mockApi({
      total: 0, active: 0, unsubscribed: 0, last7d: 0, last30d: 0,
      sequence_sent: { email1: 0, email2: 0, email3: 0 },
      by_objetivo: { enem: 0, concurso: 0, oab: 0, residencia: 0, faculdade: 0, outro: 0 },
      by_utm_source_recent1000: {},
      generated_at: '2026-12-24T13:00:00.000Z',
    });
    render(<AdminStats />);
    expect(await screen.findByText(/Nenhum lead capturado ainda/)).toBeTruthy();
  });

  it('erro nos leads não derruba as estatísticas de usuários', async () => {
    mockedGet.mockImplementation((url: string) => {
      if (url === '/leads/admin/metrics') return Promise.reject(new Error('boom'));
      if (url === '/admin/users') {
        return Promise.resolve({ data: { users: [], total: 0, page: 1, limit: 20, totalPages: 0 } });
      }
      return Promise.resolve({ data: userStats });
    });
    render(<AdminStats />);
    expect(await screen.findByText(/Não foi possível carregar os leads/)).toBeTruthy();
    expect((await screen.findAllByText('Usuários cadastrados')).length).toBeGreaterThan(0);
  });
});
