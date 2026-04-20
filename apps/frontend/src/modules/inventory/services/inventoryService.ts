const API_URL = 'http://localhost:3000/inventory';

export const inventoryService = {
  getInventory: async () => {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error('Error fetching inventory');
    return response.json();
  },

  getOrigins: async () => {
    const response = await fetch(`${API_URL}/origins`);
    if (!response.ok) throw new Error('Error fetching origins');
    return response.json();
  },

  createProduct: async (data: any) => {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Error creating product');
    return response.json();
  },

  adjustStock: async (data: { variantId: number; quantityChange: number; reason: string }) => {
    const response = await fetch(`${API_URL}/adjust-stock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Error adjusting stock');
    return response.json();
  }
};

