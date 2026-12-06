import { apiFetch, errorMessage, getAuthHeaders as getHeaders } from '../../../lib/auth';
const API_URL = '/api/sales';


export const salesService = {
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
