const API_URL = '/api/sales';

const getHeaders = () => {
  const token = localStorage.getItem('curvystyle_token');
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };
};

export const salesService = {
  getPaymentMethods: async () => {
    const response = await fetch(`${API_URL}/payment-methods`, { headers: getHeaders() });
    if (!response.ok) throw new Error('Error fetching payment methods');
    return response.json();
  },

  processSale: async (data: any) => {
    const response = await fetch(API_URL, {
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
