const API_URL = '/api/inventory';

const getHeaders = () => {
  const token = localStorage.getItem('curvystyle_token');
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };
};

export const inventoryService = {
  getInventory: async () => {
    const response = await fetch(API_URL, { headers: getHeaders() });
    if (!response.ok) throw new Error('Error fetching inventory');
    return response.json();
  },

  getOrigins: async () => {
    const response = await fetch(`${API_URL}/origins`, { headers: getHeaders() });
    if (!response.ok) throw new Error('Error fetching origins');
    return response.json();
  },

  createProduct: async (data: any) => {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || err.message || 'Error creating product');
    }
    return response.json();
  },

  updateProduct: async (id: number, data: any) => {
    const response = await fetch(`${API_URL}/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || err.message || 'Error updating product');
    }
    return response.json();
  },

  adjustStock: async (data: { variantId: number; quantityChange: number; reason: string }) => {
    const response = await fetch(`${API_URL}/adjust-stock`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || err.message || 'Error adjusting stock');
    }
    return response.json();
  },

  deleteProduct: async (id: number) => {
    const response = await fetch(`${API_URL}/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || err.message || 'Error deleting product');
    }
    return response.json();
  }
};
