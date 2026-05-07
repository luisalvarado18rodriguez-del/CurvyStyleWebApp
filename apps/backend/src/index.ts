import { Elysia } from 'elysia'
import { cors } from '@elysiajs/cors'
import { swagger } from '@elysiajs/swagger'
import { inventoryController } from './modules/inventory/inventory.controller'
import { authController } from './modules/core/auth.controller'
import { userController } from './modules/core/user.controller'
import { salesController } from './modules/sales/sales.controller'
import { historyController } from './modules/history/history.controller'
import { financeController } from './modules/finance/finance.controller'

const app = new Elysia()
    .use(cors())
    .use(swagger())
    // Global error handler — exposes Postgres detail/hint for debugging (standards.md §6)
    .onError(({ error, set }) => {
        const pg = error as any;
        const message = pg?.message ?? String(error);
        const detail  = pg?.detail  ?? undefined;
        const hint    = pg?.hint    ?? undefined;
        console.error('[API Error]', { message, detail, hint });
        set.status = 500;
        return { error: message, detail, hint };
    })
    .use(authController)
    .use(userController)
    .use(inventoryController)
    .use(salesController)
    .use(historyController)
    .use(financeController)
    .get('/', () => 'Curvystyle API - Online')
    .listen(3000)

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
);
