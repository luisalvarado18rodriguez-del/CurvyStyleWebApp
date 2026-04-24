const API_URL = '/api/history';

const getHeaders = () => {
  const token = localStorage.getItem('curvystyle_token');
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };
};

export const historyService = {
  getMovements: async () => {
    const response = await fetch(`${API_URL}/movements`, {
      headers: getHeaders()
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error('SERVER ERROR DETAILS:', errorData);
      throw new Error(errorData.error || 'Error al obtener historial');
    }
    return response.json();
  }
};
