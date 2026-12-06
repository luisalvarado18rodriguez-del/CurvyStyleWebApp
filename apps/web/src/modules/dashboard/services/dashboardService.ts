import { apiFetch, errorMessage, getAuthHeaders as getHeaders } from '../../../lib/auth';

// Money fields only come for admins: a seller gets counts (blind cash count).
export interface DashboardSummary {
  today: {
    orders: number;
    total?: number;
    units: number;
    byMethod?: { cash: number; yape: number; card: number; other: number };
  };
  recent: {
    id: number;
    createdAt: string;
    total?: number;
    sellerName: string | null;
    units: number;
    methods: string[];
  }[];
  lowStock: { variantId: number; productName: string; size: string; stock: number }[];
  cashSession: { id: number; expectedBalance?: number; openedAt: string } | null;
}

export const dashboardService = {
  // Admins get the whole store; sellers only their own sales.
  getSummary: async (): Promise<DashboardSummary> => {
    const response = await apiFetch('/api/sales/summary', { headers: getHeaders() });
    if (!response.ok) throw new Error(await errorMessage(response, 'Error al cargar el resumen'));
    return response.json();
  },
};
