import { apiFetch, getAuthHeaders as getHeaders } from '../../../lib/auth';
const API_URL = '/api/users';


export const userService = {
    getUsers: async () => {
        const response = await apiFetch(API_URL, {
            headers: getHeaders()
        });
        if (!response.ok) throw new Error('Error fetching users');
        return response.json();
    },

    createUser: async (data: any) => {
        const response = await apiFetch(API_URL, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify(data),
        });
        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.message || 'Error creating user');
        }
        return response.json();
    },

    updateUser: async (id: number, data: any) => {
        const response = await apiFetch(`${API_URL}/${id}`, {
            method: 'PUT',
            headers: getHeaders(),
            body: JSON.stringify(data),
        });
        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.message || 'Error updating user');
        }
        return response.json();
    },

    deleteUser: async (id: number) => {
        const response = await apiFetch(`${API_URL}/${id}`, {
            method: 'DELETE',
            headers: getHeaders(),
        });
        if (!response.ok) throw new Error('Error deleting user');
        return response.json();
    },

    generatePassword: async () => {
        const response = await apiFetch('/api/auth/generate-password', { headers: getHeaders() });
        if (!response.ok) throw new Error('Error generating password');
        const data = await response.json();
        return data.password;
    }
};
