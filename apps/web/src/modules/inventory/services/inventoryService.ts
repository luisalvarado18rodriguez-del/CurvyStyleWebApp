import { apiFetch, errorMessage, getAuthHeaders as getHeaders } from '../../../lib/auth';
const API_URL = '/api/inventory';

export type ReportStatus = 'pending' | 'approved' | 'rejected';
export interface StockReport {
  id: number;
  variantId: number;
  productName: string;
  size: string;
  currentStock: number;
  systemStock: number;
  countedStock: number;
  reason: string;
  note: string | null;
  status: ReportStatus;
  reportedByName: string;
  reviewedByName: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
}

const send = async (url: string, method: string, data: unknown, fallback: string) => {
  const response = await apiFetch(url, {
    method,
    headers: getHeaders(),
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error(await errorMessage(response, fallback));
  return response.json();
};

export const inventoryService = {
  getInventory: async () => {
    const response = await apiFetch(API_URL, { headers: getHeaders() });
    if (!response.ok) throw new Error('Error fetching inventory');
    return response.json();
  },

  getOrigins: async () => {
    const response = await apiFetch(`${API_URL}/origins`, { headers: getHeaders() });
    if (!response.ok) throw new Error('Error fetching origins');
    return response.json();
  },

  createProduct: (data: unknown) => send(API_URL, 'POST', data, 'Error al crear el producto'),

  updateProduct: (id: number, data: unknown) =>
    send(`${API_URL}/${id}`, 'PUT', data, 'Error al actualizar el producto'),

  adjustStock: (data: { variantId: number; quantityChange: number; reason: string }) =>
    send(`${API_URL}/adjust-stock`, 'POST', data, 'Error al ajustar el stock'),

  deleteProduct: async (id: number) => {
    const response = await apiFetch(`${API_URL}/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error(await errorMessage(response, 'Error al eliminar el producto'));
    return response.json();
  },

  // Multipart: let the browser set Content-Type with the boundary.
  uploadImage: async (file: File): Promise<string> => {
    const form = new FormData();
    form.set('file', file);
    const response = await apiFetch(`${API_URL}/upload-image`, { method: 'POST', body: form });
    if (!response.ok) throw new Error(await errorMessage(response, 'No se pudo subir la imagen'));
    return ((await response.json()) as { imageUrl: string }).imageUrl;
  },

  getReports: async (status?: ReportStatus): Promise<StockReport[]> => {
    const query = status ? `?status=${status}` : '';
    const response = await apiFetch(`${API_URL}/reports${query}`, { headers: getHeaders() });
    if (!response.ok) throw new Error(await errorMessage(response, 'Error al cargar reportes'));
    return response.json();
  },

  createReport: (data: { variantId: number; countedStock: number; reason: string; note?: string }) =>
    send(`${API_URL}/reports`, 'POST', data, 'Error al enviar el reporte'),

  reviewReport: (id: number, action: 'approve' | 'reject', note?: string) =>
    send(`${API_URL}/reports/${id}`, 'PATCH', { action, note }, 'Error al revisar el reporte'),
};
