import { apiFetch, errorMessage, getAuthHeaders as getHeaders } from '../../../lib/auth';
const API_URL = '/api/finance';

export interface CashSession {
  id: number;
  userId: number;
  userName?: string | null;
  openedAt: string;
  closedAt: string | null;
  openingBalance: number;
  // Only admins receive these (the seller's cash count is blind).
  expectedBalance?: number;
  actualBalance?: number | null;
  difference?: number | null;
  status: 'open' | 'closed';
  notes: string | null;
}
export interface CashTransaction {
  id: number;
  type: 'ingreso' | 'egreso';
  amount: number;
  reason: string;
  createdAt: string;
}
export interface MethodTotals {
  cash: number;
  yape: number;
  card: number;
  other: number;
}
export interface SessionDetail {
  session: CashSession;
  transactions: CashTransaction[];
  sales: { count: number; total?: number };
  totals?: MethodTotals;
  lastCount: {
    countedCash: number;
    countedYape: number;
    countedCard: number;
    systemCash: number;
    systemYape: number;
    systemCard: number;
    createdAt: string;
  } | null;
}
export interface CountResult {
  // system and difference come only for admins.
  counted?: { cash: number; yape: number; card: number };
  system?: { cash: number; yape: number; card: number };
  difference?: { cash: number; yape: number; card: number };
}

const send = async <T,>(url: string, method: string, data: unknown, fallback: string): Promise<T> => {
  const response = await apiFetch(url, {
    method,
    headers: getHeaders(),
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error(await errorMessage(response, fallback));
  return response.json();
};

export const cashService = {
  // null when the user has no open session.
  getActiveSession: async (): Promise<CashSession | null> => {
    const response = await apiFetch(`${API_URL}/sessions/active`, { headers: getHeaders() });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(await errorMessage(response, 'Error al cargar la caja'));
    return ((await response.json()) as { session: CashSession }).session;
  },

  getSessionDetail: async (id: number): Promise<SessionDetail> => {
    const response = await apiFetch(`${API_URL}/sessions/${id}`, { headers: getHeaders() });
    if (!response.ok) throw new Error(await errorMessage(response, 'Error al cargar la caja'));
    return response.json();
  },

  getSessions: async (filter: { from?: string; to?: string; userId?: number } = {}): Promise<CashSession[]> => {
    const params = new URLSearchParams();
    if (filter.from) params.set('from', filter.from);
    if (filter.to) params.set('to', filter.to);
    if (filter.userId) params.set('userId', String(filter.userId));
    const response = await apiFetch(`${API_URL}/sessions${params.size ? `?${params}` : ''}`, { headers: getHeaders() });
    if (!response.ok) throw new Error(await errorMessage(response, 'Error al cargar el historial'));
    return response.json();
  },

  openSession: (openingBalance: number) =>
    send(`${API_URL}/sessions`, 'POST', { openingBalance }, 'No se pudo abrir la caja'),

  addTransaction: (id: number, data: { type: 'ingreso' | 'egreso'; amount: number; reason: string }) =>
    send(`${API_URL}/sessions/${id}/transactions`, 'POST', data, 'No se pudo registrar el movimiento'),

  count: (data: { sessionId: number; countedCash: number; countedYape: number; countedCard: number; observation?: string }) =>
    send<CountResult>(`${API_URL}/reconciliations`, 'POST', data, 'No se pudo registrar el arqueo'),

  closeSession: (id: number, actualBalance: number, notes?: string) =>
    send<CashSession>(`${API_URL}/sessions/${id}/close`, 'PATCH', { actualBalance, notes }, 'No se pudo cerrar la caja'),
};
