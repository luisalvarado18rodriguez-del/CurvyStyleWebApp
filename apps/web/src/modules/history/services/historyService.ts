import { apiFetch, errorMessage, getAuthHeaders as getHeaders } from '../../../lib/auth';
const API_URL = '/api/history';


export const historyService = {
  // Without a range: the latest 500 movements. With one: every movement of
  // those days (up to 3 months), filtered by the API.
  getMovements: async (range?: { from: string; to: string }) => {
    const query = range ? `?${new URLSearchParams(range)}` : '';
    const response = await apiFetch(`${API_URL}/movements${query}`, { headers: getHeaders() });
    if (!response.ok) throw new Error(await errorMessage(response, 'Error al obtener historial'));
    return response.json();
  },
};
