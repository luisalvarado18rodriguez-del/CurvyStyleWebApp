import { Elysia, t } from 'elysia'
import { coreService } from './core.service'
import { hashPassword } from '../../core/jwt' // I'll check where hashPassword is or just use Bun.password

export const userController = new Elysia({ prefix: '/users' })
    .get('/', async () => {
        return await coreService.getUsers();
    })
    
    .post('/', async ({ body, set }) => {
        try {
            const { password, ...userData } = body as any;
            const passwordHash = await Bun.password.hash(password);
            
            return await coreService.createUser({
                ...userData,
                passwordHash
            });
        } catch (error: any) {
            set.status = 400;
            return { message: error.message };
        }
    }, {
        body: t.Object({
            email: t.String(),
            password: t.String(),
            fullName: t.String(),
            role: t.Optional(t.String()),
            enable: t.Optional(t.Boolean())
        })
    })
    
    .put('/:id', async ({ params: { id }, body, set }) => {
        try {
            const { password, ...userData } = body as any;
            const updateData: any = { id: parseInt(id), ...userData };
            
            if (password) {
                updateData.passwordHash = await Bun.password.hash(password);
            }
            
            return await coreService.updateUser(updateData);
        } catch (error: any) {
            set.status = 400;
            return { message: error.message };
        }
    }, {
        body: t.Object({
            email: t.Optional(t.String()),
            password: t.Optional(t.String()),
            fullName: t.Optional(t.String()),
            role: t.Optional(t.String()),
            enable: t.Optional(t.Boolean())
        })
    })
    
    .delete('/:id', async ({ params: { id } }) => {
        return await coreService.deleteUser(parseInt(id));
    });
