import { apiFetch, getAuthHeaders as getHeaders } from '../../../lib/auth';
const API_URL = '/api/history';


export const historyService = {
  getMovements: async () => {
    const response = await apiFetch(`${API_URL}/movements`, {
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
