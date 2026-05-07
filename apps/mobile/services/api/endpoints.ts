import { api } from './client';

// ─── Auth ─────────────────────────────────────────────────────────────────

export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ user: any; token: string }>('/auth/login', { email, password }),

  verifyToken: () =>
    api.post<{ user: any; token: string }>('/auth/verify-token'),
};

// ─── Inventory ────────────────────────────────────────────────────────────

export const inventoryApi = {
  getAll: () => api.get('/inventory'),
  getOrigins: () => api.get('/inventory/origins'),
  create: (data: any) => api.post('/inventory', data),
  update: (id: number, data: any) => api.put(`/inventory/${id}`, data),
  delete: (id: number) => api.delete(`/inventory/${id}`),
  adjustStock: (data: { variantId: number; userId?: number; quantityChange: number; reason: string }) =>
    api.post('/inventory/adjust-stock', data),
};

// ─── Sales ────────────────────────────────────────────────────────────────

export interface SalePayload {
  userId: number;
  subtotal: number;
  discount?: number;
  total: number;
  notes?: string;
  items: { variantId: number; quantity: number; unitPrice: number; totalPrice: number }[];
  payments: { methodId: number; amount: number; reference?: string }[];
}

export const salesApi = {
  getPaymentMethods: () => api.get('/sales/payment-methods'),
  processSale: (data: SalePayload) => api.post('/sales', data),
};

// ─── Finance ──────────────────────────────────────────────────────────────

export const financeApi = {
  getSessions: () => api.get('/finance/sessions'),
  openSession: (data: { userId: number; openingBalance: number }) =>
    api.post('/finance/sessions', data),
  getActiveSession: (userId: number) =>
    api.get(`/finance/sessions/active?userId=${userId}`),
  closeSession: (sessionId: number, data: { actualBalance: number; notes?: string }) =>
    api.patch(`/finance/sessions/${sessionId}/close`, data),
  addTransaction: (sessionId: number, data: { type: 'ingreso' | 'egreso'; amount: number; reason: string }) =>
    api.post(`/finance/sessions/${sessionId}/transactions`, data),
  createReconciliation: (data: {
    sessionId: number;
    countedCash: number;
    countedYape: number;
    countedCard: number;
    observation?: string;
  }) => api.post('/finance/reconciliations', data),
};

// ─── History ─────────────────────────────────────────────────────────────

export const historyApi = {
  getMovements: () => api.get('/history'),
};
