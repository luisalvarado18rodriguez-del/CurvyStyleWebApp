const API_URL = 'http://localhost:3000/users';

const getHeaders = () => {
    const token = localStorage.getItem('curvystyle_token');
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
};

export const userService = {
    getUsers: async () => {
        const response = await fetch(API_URL, {
            headers: getHeaders()
        });
        if (!response.ok) throw new Error('Error fetching users');
        return response.json();
    },

    createUser: async (data: any) => {
        const response = await fetch(API_URL, {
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
        const response = await fetch(`${API_URL}/${id}`, {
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
        const response = await fetch(`${API_URL}/${id}`, {
            method: 'DELETE',
            headers: getHeaders(),
        });
        if (!response.ok) throw new Error('Error deleting user');
        return response.json();
    },

    generatePassword: async () => {
        const response = await fetch('http://localhost:3000/auth/generate-password');
        if (!response.ok) throw new Error('Error generating password');
        const data = await response.json();
        return data.password;
    }
};
