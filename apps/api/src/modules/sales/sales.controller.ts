import { Hono } from 'hono'
import type { Bindings } from '../../types/env'
import { createDb } from '../../db/config'
import { salesService } from './sales.service'

export const salesController = new Hono<{ Bindings: Bindings }>()

salesController.get('/payment-methods', async (c) => {
  const db = createDb(c.env.DB)
  return c.json(await salesService.getPaymentMethods(db))
})

salesController.post('/', async (c) => {
  const db = createDb(c.env.DB)
  const result = await salesService.processSale(db, await c.req.json())
  if (!result.success) return c.json(result, 500)
  return c.json(result)
})
