import { Hono } from 'hono'
import { cors } from 'hono/cors'
import type { Bindings } from './types/env'
import { requireAuth, requireAdmin } from './core/auth-middleware'
import { authController } from './modules/core/auth.controller'
import { userController } from './modules/core/user.controller'
import { inventoryController } from './modules/inventory/inventory.controller'
import { salesController } from './modules/sales/sales.controller'
import { financeController } from './modules/finance/finance.controller'
import { historyController } from './modules/history/history.controller'

const app = new Hono<{ Bindings: Bindings }>()

app.use('*', cors())

app.get('/', (c) => c.text('Curvystyle API - Online'))

app.get('/files/*', async (c) => {
  const key = c.req.param('*')
  const object = await c.env.R2.get(key)
  if (!object) return c.text('Not found', 404)
  return new Response(object.body as BodyInit, {
    headers: {
      'Content-Type': object.httpMetadata?.contentType ?? 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000',
    },
  })
})

app.use('/auth/register', requireAdmin)
app.use('/auth/generate-password', requireAdmin)
app.use('/users/*', requireAdmin)
app.use('/inventory/*', requireAuth)
app.use('/sales/*', requireAuth)
app.use('/finance/*', requireAuth)
app.use('/history/*', requireAuth)

app.route('/auth', authController)
app.route('/users', userController)
app.route('/inventory', inventoryController)
app.route('/sales', salesController)
app.route('/finance', financeController)
app.route('/history', historyController)

app.onError((err, c) => {
  console.error('[API Error]', err.message)
  return c.json({ error: err.message }, 500)
})

export default app
