import { Elysia } from 'elysia'
import { cors } from '@elysiajs/cors'
import { inventoryController } from './modules/inventory/inventory.controller'

const app = new Elysia()
    .use(cors())
    .use(inventoryController)
    .get('/', () => 'Curvystyle API - Online')
    .listen(3000)

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
);
