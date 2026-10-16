import { apiFetch, getAuthHeaders as getHeaders } from '../../../lib/auth';
const API_URL = '/api/sales';


export const salesService = {
  getPaymentMethods: async () => {
    const response = await apiFetch(`${API_URL}/payment-methods`, { headers: getHeaders() });
    if (!response.ok) throw new Error('Error fetching payment methods');
    return response.json();
  },

  processSale: async (data: any) => {
    const response = await apiFetch(API_URL, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || 'Error processing sale');
    }
    return result;
  }
};
