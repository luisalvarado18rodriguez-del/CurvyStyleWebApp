import { apiFetch, errorMessage, getAuthHeaders as getHeaders } from '../../../lib/auth';
const API_URL = '/api/sales';


// Amounts (total, unitPrice, amount) come only for admins.
export interface SaleOrder {
  id: number;
  createdAt: string;
  total?: number;
  userId: number | null;
  sellerName: string | null;
  items: { productName: string; size: string; quantity: number; unitPrice?: number }[];
  payments: { method: string; kind: string; amount?: number; reference: string | null }[];
}

export const salesService = {
  // Sellers only ever get their own sales; admins may filter by seller.
  listOrders: async (filter: { from: string; to: string; userId?: number }): Promise<SaleOrder[]> => {
    const params = new URLSearchParams({ from: filter.from, to: filter.to });
    if (filter.userId) params.set('userId', String(filter.userId));
    const response = await apiFetch(`${API_URL}/orders?${params}`, { headers: getHeaders() });
    if (!response.ok) throw new Error(await errorMessage(response, 'No se pudieron cargar las ventas'));
    return response.json();
  },

  getPaymentMethods: async () => {
    const response = await apiFetch(`${API_URL}/payment-methods`, { headers: getHeaders() });
    if (!response.ok) throw new Error('Error fetching payment methods');
    return response.json();
  },

  // Only ids, quantities and payments: the API prices the sale.
  processSale: async (data: {
    items: { variantId: number; quantity: number }[];
    payments: { methodId: number; amount: number; reference?: string }[];
  }): Promise<{ orderId: number; total: number }> => {
    const response = await apiFetch(API_URL, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error(await errorMessage(response, 'Error al procesar la venta'));
    return response.json();
  }
};
