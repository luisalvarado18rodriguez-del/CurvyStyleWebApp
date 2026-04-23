import sql from '../../db/config';

export const coreService = {
    // AUTH / INTERNAL
    getUserCredentials: async (email: string) => {
        const payload = { email };
        const [res] = await sql`SELECT core.get_user_credentials(${payload}::jsonb) as result`;
        return res.result;
    },

    getUserLoginData: async (id: number) => {
        const payload = { id };
        const [res] = await sql`SELECT core.get_user_login_data(${payload}::jsonb) as result`;
        return res.result;
    },

    // CRUD OPERATIONS
    getUsers: async () => {
        try {
            const [res] = await sql`SELECT core.get_users('{}'::jsonb) as result`;
            return res.result;
        } catch (error) {
            console.error('Error in getUsers service:', error);
            throw error;
        }
    },

    createUser: async (data: any) => {
        try {
            const [res] = await sql`SELECT core.create_user(${data}::jsonb) as result`;
            return res.result;
        } catch (error: any) {
            console.error('Error in createUser service:', {
                message: error.message,
                detail: error.detail,
                hint: error.hint,
                where: error.where
            });
            throw error;
        }
    },

    saveUser: async (data: any) => {
        try {
            // This is a wrapper for createUser or a direct insert if needed
            // Based on auth.controller.ts usage, it expects full_name, etc.
            const payload = {
                email: data.email,
                passwordHash: data.password_hash,
                fullName: data.full_name,
                role: data.role || 'seller'
            };
            const [res] = await sql`SELECT core.create_user(${payload}::jsonb) as result`;
            return res.result;
        } catch (error: any) {
            console.error('Error in saveUser service:', error);
            throw error;
        }
    },

    updateUser: async (data: any) => {
        try {
            const [res] = await sql`SELECT core.update_user(${data}::jsonb) as result`;
            return res.result;
        } catch (error: any) {
            console.error('Error in updateUser service:', {
                message: error.message,
                detail: error.detail,
                hint: error.hint
            });
            throw error;
        }
    },

    deleteUser: async (id: number) => {
        try {
            const payload = { id };
            const [res] = await sql`SELECT core.delete_user(${payload}::jsonb) as result`;
            return res.result;
        } catch (error: any) {
            console.error('Error in deleteUser service:', error);
            throw error;
        }
    }
};
