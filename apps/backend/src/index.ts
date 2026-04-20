import { Elysia } from 'elysia'
import { cors } from '@elysiajs/cors'
import { swagger } from '@elysiajs/swagger'
import { inventoryController } from './modules/inventory/inventory.controller'
import { authController } from './modules/core/auth.controller'
import { userController } from './modules/core/user.controller'

const app = new Elysia()
    .use(cors())
    .use(swagger())
    .use(authController)
    .use(userController)
    .use(inventoryController)
    .get('/', () => 'Curvystyle API - Online')
    .listen(3000)

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
);
